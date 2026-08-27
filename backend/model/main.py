import asyncio
import logging
import os
import pickle
import glob
from typing import List, Dict, Any

import lightgbm as lgb
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException, BackgroundTasks
from pydantic import BaseModel
from contextlib import asynccontextmanager
from sqlalchemy import text

from database import SessionLocal
from src.pipeline import run_weekly_pipeline

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Model State Manager
# ---------------------------------------------------------------------------

class ModelManager:
    """
    Thread-safe container for the three active LightGBM quantile boosters
    (P10, P50, P90) and their shared feature list.

    Encapsulates all hot-swap logic so that global mutation of bare module-level
    variables is avoided.  All three boosters and feature_cols are replaced
    atomically on each successful reload.
    """

    def __init__(self) -> None:
        self.booster_p10: lgb.Booster | None = None
        self.booster_p50: lgb.Booster | None = None
        self.booster_p90: lgb.Booster | None = None
        self.feature_cols: list[str] | None = None

    @property
    def is_loaded(self) -> bool:
        return (
            self.booster_p10 is not None
            and self.booster_p50 is not None
            and self.booster_p90 is not None
            and self.feature_cols is not None
        )

    def load_latest(self) -> None:
        """
        Query PostgreSQL for the active Champion model_version and load the
        three quantile boosters and feature list directly from models/<model_version>/.
        """
        sql = text("""
            SELECT model_version
            FROM pipeline_runs
            WHERE model_role = 'champion' AND status = 'success'
            ORDER BY id DESC
            LIMIT 1
        """)

        model_version: str | None = None
        try:
            with SessionLocal() as session:
                row = session.execute(sql).mappings().first()
                if row:
                    model_version = row["model_version"]
        except Exception:
            logger.exception("Failed to query active Champion from pipeline_runs.")
            return

        if not model_version:
            logger.warning("No active Champion found in database — skipping hot-swap.")
            return

        model_dir = os.path.join(os.path.dirname(__file__), "models", model_version)
        p10_path = os.path.join(model_dir, "model_p10.txt")
        p50_path = os.path.join(model_dir, "model_p50.txt")
        p90_path = os.path.join(model_dir, "model_p90.txt")
        feature_path = os.path.join(model_dir, "feature_cols.pkl")

        if not (os.path.exists(p10_path) and os.path.exists(p50_path) and os.path.exists(p90_path) and os.path.exists(feature_path)):
            logger.warning("One or more quantile model artifacts missing in %s — skipping hot-swap.", model_dir)
            return

        def _load_booster(path: str) -> lgb.Booster:
            with open(path, "r", encoding="utf-8") as f:
                model_str = f.read().replace("\r\n", "\n")
            return lgb.Booster(model_str=model_str)

        try:
            new_p10 = _load_booster(p10_path)
            new_p50 = _load_booster(p50_path)
            new_p90 = _load_booster(p90_path)

            with open(feature_path, "rb") as f:
                new_feature_cols = pickle.load(f)

            # Atomic replacement — all four attributes update together
            self.booster_p10 = new_p10
            self.booster_p50 = new_p50
            self.booster_p90 = new_p90
            self.feature_cols = new_feature_cols
            logger.info(
                "Hot-swapped quantile models from Champion %s: P10, P50, P90",
                model_version,
            )
        except Exception:
            logger.exception("Error during quantile model hot-swap from %s.", model_dir)


_model_manager = ModelManager()

is_pipeline_running = False
pipeline_lock = asyncio.Lock()


# ---------------------------------------------------------------------------
# Background pipeline runner
# ---------------------------------------------------------------------------

async def run_pipeline_in_background() -> None:
    """Executes the weekly ETL + training pipeline and hot-swaps the model afterward."""
    global is_pipeline_running
    try:
        run_weekly_pipeline()
        await asyncio.to_thread(_model_manager.load_latest)
        logger.info("Background pipeline completed successfully.")
    except Exception:
        logger.exception("Background pipeline execution failed.")
    finally:
        async with pipeline_lock:
            is_pipeline_running = False


# ---------------------------------------------------------------------------
# FastAPI application
# ---------------------------------------------------------------------------

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Load the latest model artifact on service startup
    await asyncio.to_thread(_model_manager.load_latest)
    yield


app = FastAPI(lifespan=lifespan)


# ---------------------------------------------------------------------------
# Prediction endpoint (called by the AdonisJS API)
# ---------------------------------------------------------------------------

class PredictRequest(BaseModel):
    features: List[Dict[str, Any]]


@app.post("/predict")
async def predict(request: PredictRequest):
    if not _model_manager.is_loaded:
        raise HTTPException(status_code=503, detail="Model is not loaded.")

    try:
        df = pd.DataFrame(request.features)

        missing_cols = set(_model_manager.feature_cols) - set(df.columns)
        if missing_cols:
            raise HTTPException(status_code=400, detail=f"Missing feature columns: {missing_cols}")

        df = df[_model_manager.feature_cols]

        all_preds: list[dict] = []

        for step in range(4):
            raw_p10 = _model_manager.booster_p10.predict(df)
            raw_p50 = _model_manager.booster_p50.predict(df)
            raw_p90 = _model_manager.booster_p90.predict(df)

            # Enforce monotonicity: P10 ≤ P50 ≤ P90, all non-negative
            p10 = np.maximum(0.0, raw_p10)
            p50 = np.maximum(p10, raw_p50)
            p90 = np.maximum(p50, raw_p90)

            all_preds.append({
                "p10": p10.tolist(),
                "p50": p50.tolist(),
                "p90": p90.tolist(),
            })

            # Roll lags forward using P50 as the authoritative next-step demand
            df["demand_lag_4"] = df["demand_lag_3"]
            df["demand_lag_3"] = df["demand_lag_2"]
            df["demand_lag_2"] = df["demand_lag_1"]
            df["demand_lag_1"] = p50

            df["rolling_avg_4w"] = (
                df["demand_lag_1"] + df["demand_lag_2"]
                + df["demand_lag_3"] + df["demand_lag_4"]
            ) / 4
            df["demand_change_1w"] = df["demand_lag_1"] - df["demand_lag_2"]
            df["demand_pct_change_1w"] = df["demand_change_1w"] / df["demand_lag_2"].replace(0, 1)

            df["week_of_year"] = (df["week_of_year"] % 52) + 1

        return {"predictions": all_preds}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


# ---------------------------------------------------------------------------
# Pipeline management endpoints (triggered by AdonisJS scheduler task)
# ---------------------------------------------------------------------------

@app.post("/pipeline/run", status_code=202)
async def trigger_pipeline(background_tasks: BackgroundTasks):
    """
    Trigger the weekly ETL + training pipeline in the background.
    Returns 202 Accepted immediately, or 409 Conflict if already running.
    Called automatically by the AdonisJS RunModelPipelineTask cron job.
    """
    global is_pipeline_running
    async with pipeline_lock:
        if is_pipeline_running:
            raise HTTPException(
                status_code=409,
                detail="Pipeline execution is already in progress. Try again after the current run finishes."
            )
        is_pipeline_running = True

    background_tasks.add_task(run_pipeline_in_background)
    return {"status": "accepted", "message": "Pipeline triggered in background."}


@app.get("/pipeline/status")
def get_pipeline_status():
    """
    Return whether the pipeline is currently active, plus details of the
    latest execution record from the pipeline_runs database table.

    Defined as a synchronous route (no ``async``) so FastAPI runs it in a
    thread-pool worker, keeping the async event loop unblocked while the
    synchronous SQLAlchemy session executes.
    """
    query = text("""
        SELECT id, started_at, completed_at, status, error_message,
               validation_wmape, validation_coverage_rate,
               validation_pinball_loss,
               training_type, is_promoted, model_role, model_version
        FROM pipeline_runs
        WHERE model_role = 'champion' OR model_role IS NULL
        ORDER BY id DESC
        LIMIT 1
    """)
    with SessionLocal() as session:
        result = session.execute(query).mappings().first()

    return {
        "is_active": is_pipeline_running,
        "latest_run": dict(result) if result else None,
    }



# ---------------------------------------------------------------------------
# Health check
# ---------------------------------------------------------------------------

@app.get("/")
async def root():
    return {"message": "Hello World"}

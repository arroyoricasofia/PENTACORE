import asyncio
import logging
import os
import pickle
import glob
from pathlib import Path
from typing import List, Dict, Any, Optional

import lightgbm as lgb
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.responses import FileResponse
from pydantic import BaseModel
from contextlib import asynccontextmanager
from sqlalchemy import text

from database import SessionLocal
from src.pipeline import (
    run_weekly_pipeline,
    run_live_inference_pipeline,
    run_manual_training_pipeline,
)
from src.config import PROCESSED_DIR, ROLLING_DATASET_FILENAME, VERSIONED_DATASET_TEMPLATE

logger = logging.getLogger(__name__)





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






async def run_pipeline_in_background() -> None:
    """Executes the weekly live inference pipeline and hot-swaps the model afterward."""
    global is_pipeline_running
    try:
        run_live_inference_pipeline()
        await asyncio.to_thread(_model_manager.load_latest)
        logger.info("Background inference pipeline completed successfully.")
    except Exception:
        logger.exception("Background inference pipeline execution failed.")
    finally:
        async with pipeline_lock:
            is_pipeline_running = False


async def run_training_in_background() -> None:
    """Executes the manual retraining pipeline and hot-swaps the model if promoted."""
    global is_pipeline_running
    try:
        run_manual_training_pipeline()
        await asyncio.to_thread(_model_manager.load_latest)
        logger.info("Background training pipeline completed successfully.")
    except Exception:
        logger.exception("Background training pipeline execution failed.")
    finally:
        async with pipeline_lock:
            is_pipeline_running = False






@asynccontextmanager
async def lifespan(app: FastAPI):

    await asyncio.to_thread(_model_manager.load_latest)
    yield


app = FastAPI(lifespan=lifespan)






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


            p10 = np.maximum(0.0, raw_p10)
            p50 = np.maximum(p10, raw_p50)
            p90 = np.maximum(p50, raw_p90)

            all_preds.append({
                "p10": p10.tolist(),
                "p50": p50.tolist(),
                "p90": p90.tolist(),
            })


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






@app.post("/pipeline/run", status_code=202)
async def trigger_pipeline(background_tasks: BackgroundTasks):
    """
    Trigger the automated weekly live inference pipeline in the background.

    Extracts fresh data from the live database, refreshes
    ``latest_weekly_demand.csv``, generates 4-week forecasts from the
    current Champion model, and writes them to ``model_predictions``.
    Model weights are **not** modified.  Returns 202 Accepted immediately,
    or 409 Conflict if a run is already in progress.

    Called automatically by the AdonisJS RunModelPipelineTask cron job
    every Monday at 2:00 AM.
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
    return {"status": "accepted", "message": "Inference pipeline triggered in background."}


@app.post("/pipeline/train", status_code=202)
async def trigger_training(background_tasks: BackgroundTasks):
    """
    Trigger the manual model retraining pipeline in the background.

    Extracts fresh data from the live database, refits or trains LightGBM
    quantile boosters, and applies the 3-rule algorithmic promotion decision
    matrix to decide whether the Challenger replaces the current Champion.
    Predictions are **not** written during this run.  Returns 202 Accepted
    immediately, or 409 Conflict if a pipeline run is already in progress.

    This endpoint must be triggered deliberately by an administrator or
    data scientist — it is never called by the automated weekly cron.
    """
    global is_pipeline_running
    async with pipeline_lock:
        if is_pipeline_running:
            raise HTTPException(
                status_code=409,
                detail="Pipeline execution is already in progress. Try again after the current run finishes."
            )
        is_pipeline_running = True

    background_tasks.add_task(run_training_in_background)
    return {"status": "accepted", "message": "Manual training pipeline triggered in background."}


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







@app.get("/pipeline/dataset/download")
def download_dataset(run_id: Optional[int] = None):
    """
    Stream the preprocessed weekly demand CSV to the caller.

    Optional query param:
      ?run_id=<int>  — return the exact versioned snapshot for that pipeline run
                       (``latest_weekly_demand_run_{run_id}.csv``).

    If run_id is omitted, the current rolling dataset
    (``latest_weekly_demand.csv``) is returned.  Returns 404 when no
    dataset file exists yet.
    """
    if run_id is not None:
        csv_path = PROCESSED_DIR / VERSIONED_DATASET_TEMPLATE.format(run_id=run_id)
        filename = VERSIONED_DATASET_TEMPLATE.format(run_id=run_id)
    else:
        csv_path = PROCESSED_DIR / ROLLING_DATASET_FILENAME
        filename = ROLLING_DATASET_FILENAME

    if not csv_path.exists():
        raise HTTPException(
            status_code=404,
            detail=(
                f"Preprocessed dataset for run_id={run_id} not found. "
                "Run the pipeline at least once to generate the dataset."
                if run_id is not None
                else "No preprocessed dataset available yet. Run the pipeline first."
            ),
        )

    return FileResponse(
        path=str(csv_path),
        media_type="text/csv",
        filename=filename,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.get("/")
async def root():
    return {"message": "Hello World"}

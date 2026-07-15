import asyncio
import os
import pickle
import glob
from typing import List, Dict, Any

import lightgbm as lgb
import pandas as pd
from fastapi import FastAPI, HTTPException, BackgroundTasks
from pydantic import BaseModel
from contextlib import asynccontextmanager
from sqlalchemy import text

from database import SessionLocal
from src.pipeline import run_weekly_pipeline


model = None
feature_cols = None

is_pipeline_running = False
pipeline_lock = asyncio.Lock()


async def load_latest_model():
    """Scan the models/ directory and load the newest booster artifacts into memory."""
    global model, feature_cols
    model_dir = os.path.join(os.path.dirname(__file__), "models")
    model_files = sorted(glob.glob(os.path.join(model_dir, "*_model.txt")))
    feature_files = sorted(glob.glob(os.path.join(model_dir, "*_feature_cols.pkl")))
    if not model_files or not feature_files:
        print("Warning: No model artifacts found — skipping hot-swap.")
        return
    try:
        with open(model_files[-1], "r", encoding="utf-8") as f:
            model_str = f.read().replace("\r\n", "\n")
        model = lgb.Booster(model_str=model_str)
        with open(feature_files[-1], "rb") as f:
            feature_cols = pickle.load(f)
        print(f"Hot-swapped model: {os.path.basename(model_files[-1])}")
    except Exception as e:
        print(f"Error during model hot-swap: {e}")


async def run_pipeline_in_background():
    """Executes the weekly ETL + training pipeline and hot-swaps the model afterward."""
    global is_pipeline_running
    try:
        run_weekly_pipeline()
        await load_latest_model()
        print("Background pipeline completed successfully.")
    except Exception as e:
        print(f"Background pipeline execution failed: {e}")
    finally:
        async with pipeline_lock:
            is_pipeline_running = False


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Load the latest model artifact on service startup
    await load_latest_model()
    yield


app = FastAPI(lifespan=lifespan)


# ---------------------------------------------------------------------------
# Prediction endpoint (called by the AdonisJS API)
# ---------------------------------------------------------------------------

class PredictRequest(BaseModel):
    features: List[Dict[str, Any]]


@app.post("/predict")
async def predict(request: PredictRequest):
    global model, feature_cols
    if model is None or feature_cols is None:
        raise HTTPException(status_code=503, detail="Model is not loaded.")

    try:
        df = pd.DataFrame(request.features)

        missing_cols = set(feature_cols) - set(df.columns)
        if missing_cols:
            raise HTTPException(status_code=400, detail=f"Missing feature columns: {missing_cols}")

        df = df[feature_cols]

        all_preds = []

        for step in range(4):
            preds = model.predict(df)
            all_preds.append(preds.tolist())

            df['demand_lag_4'] = df['demand_lag_3']
            df['demand_lag_3'] = df['demand_lag_2']
            df['demand_lag_2'] = df['demand_lag_1']
            df['demand_lag_1'] = preds

            df['rolling_avg_4w'] = (df['demand_lag_1'] + df['demand_lag_2'] + df['demand_lag_3'] + df['demand_lag_4']) / 4
            df['demand_change_1w'] = df['demand_lag_1'] - df['demand_lag_2']
            df['demand_pct_change_1w'] = df['demand_change_1w'] / df['demand_lag_2'].replace(0, 1)

            df['week_of_year'] = (df['week_of_year'] % 52) + 1

        transposed_preds = list(map(list, zip(*all_preds)))

        return {"predictions": transposed_preds}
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
async def get_pipeline_status():
    """
    Return whether the pipeline is currently active, plus details of the
    latest execution record from the pipeline_runs database table.
    """
    global is_pipeline_running
    query = text("""
        SELECT id, started_at, completed_at, status, error_message, validation_rmse, validation_mape
        FROM pipeline_runs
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

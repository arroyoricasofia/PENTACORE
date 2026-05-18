import os
import pickle
import glob
from typing import List, Dict, Any
import lightgbm as lgb
import pandas as pd
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from contextlib import asynccontextmanager


scheduler = AsyncIOScheduler()
model = None
feature_cols = None

async def train():
    print("scheduled task -- weekly model training goes here")

@asynccontextmanager
async def lifespan(app: FastAPI):
    global model, feature_cols
    
    model_dir = os.path.join(os.path.dirname(__file__), "models")
    model_files = sorted(glob.glob(os.path.join(model_dir, "*_model.txt")))
    feature_files = sorted(glob.glob(os.path.join(model_dir, "*_feature_cols.pkl")))
    
    if not model_files or not feature_files:
        print("Warning: No model artifacts found in models directory.")
    else:
        latest_model_path = model_files[-1]
        latest_features_path = feature_files[-1]
        
        try:
            with open(latest_model_path, "r", encoding="utf-8") as f:
                model_str = f.read().replace("\r\n", "\n")
            model = lgb.Booster(model_str=model_str)
            with open(latest_features_path, "rb") as f:
                feature_cols = pickle.load(f)
            print(f"Loaded latest model: {os.path.basename(latest_model_path)}")
            print(f"Loaded latest feature columns: {os.path.basename(latest_features_path)}")
        except Exception as e:
            print(f"Error loading model artifacts: {e}")

    scheduler.add_job(train, "interval", weeks=1)
    scheduler.start()
    yield
    scheduler.shutdown()

app = FastAPI(lifespan=lifespan)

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

@app.get("/")
async def root():
    return {"message": "Hello World"}


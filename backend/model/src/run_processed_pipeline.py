import logging
import pandas as pd
from pathlib import Path
from src.config import PROCESSED_DIR, FEATURE_COLS, TARGET_COL
from src.pipeline import (
    refit_or_train_model,
    generate_predictions,
    upsert_predictions,
    log_run_start,
    log_run_success,
    log_run_failure,
    save_artifacts,
    save_run_id_meta,
)

logger = logging.getLogger(__name__)

def run_processed_pipeline(csv_filename: str = "synthetic_weekly_demand.csv") -> None:
    """
    Runs the model pipeline using a preprocessed CSV dataset from backend/model/data/processed/.
    Skips the raw DB extract and daily ETL steps, and directly trains, evaluates,
    predicts 4 weeks ahead, and writes prediction records back into PostgreSQL.
    """
    csv_path = PROCESSED_DIR / csv_filename
    if not csv_path.exists():
        raise FileNotFoundError(f"Processed dataset not found at {csv_path}")

    run_id = log_run_start()
    logger.info("========== Processed Dataset Pipeline Started (run_id=%d, dataset=%s) ==========", run_id, csv_filename)

    try:
        logger.info("Loading dataset from %s...", csv_path)
        df = pd.read_csv(csv_path)

        # Ensure week_start is parsed as datetime and sorted chronologically
        df["week_start"] = pd.to_datetime(df["week_start"])
        df = df.sort_values(["week_start", "sku_id", "store_id"]).reset_index(drop=True)

        X = df[FEATURE_COLS]
        y = df[TARGET_COL]

        if X.empty:
            logger.warning("Feature matrix is empty — aborting pipeline.")
            log_run_failure(run_id, "Feature matrix is empty.")
            return

        # --- TRAIN / REFIT ---
        logger.info("--- TRAIN / REFIT ---")
        (
            booster_p10, booster_p50, booster_p90,
            feature_cols, metrics,
            is_promoted, training_type, model_role,
            prev_champion_run_id,
            model_version,
        ) = refit_or_train_model(df, X, y)

        wmape = metrics["wmape"]
        coverage_rate = metrics["coverage_rate"]
        pinball_loss = metrics["pinball_loss"]

        if is_promoted:
            save_artifacts(booster_p10, booster_p50, booster_p90, feature_cols, model_version=model_version)
            save_run_id_meta(run_id)
        else:
            logger.info("Champion retained — skipping artifact write.")

        # --- PREDICT ---
        logger.info("--- PREDICT ---")
        predictions_df = generate_predictions(df, booster_p10, booster_p50, booster_p90, feature_cols)

        # --- WRITE-BACK (LOAD) ---
        logger.info("--- LOAD ---")
        upsert_predictions(predictions_df, run_id)

        log_run_success(
            run_id, wmape, coverage_rate, pinball_loss,
            training_type=training_type,
            is_promoted=is_promoted,
            model_role=model_role,
            prev_champion_run_id=prev_champion_run_id,
            model_version=model_version,
        )
        logger.info("========== Processed Dataset Pipeline Finished Successfully (run_id=%d) ==========", run_id)

    except Exception as exc:
        log_run_failure(run_id, str(exc))
        logger.exception("========== Processed Dataset Pipeline Failed (run_id=%d): %s ==========", run_id, exc)
        raise

if __name__ == "__main__":
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s — %(message)s",
    )
    run_processed_pipeline()

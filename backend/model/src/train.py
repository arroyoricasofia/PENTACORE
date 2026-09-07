"""
train.py
--------
CLI entrypoint for manually triggering a model retraining run.

Usage:
    python -m src.train

This script:
  1. Extracts fresh data from the live PostgreSQL database.
  2. Engineers the full 34-feature weekly matrix.
  3. Exports ``latest_weekly_demand.csv`` (rolling) and
     ``latest_weekly_demand_run_{run_id}.csv`` (versioned snapshot).
  4. Refits (or trains from scratch) three LightGBM quantile boosters
     (P10 / P50 / P90) on the full historical feature matrix.
  5. Evaluates the Challenger against the current Champion using the
     3-rule algorithmic decision matrix:
       - wMAPE must be ≤ Champion + 0.5 pp.
       - Mean Pinball Loss must not drift > 2% above Champion.
       - Band Coverage Rate must sit within [75%, 92%] OR be no further
         from the 85% ideal than Champion + 3 pp.
  6. Promotes the Challenger and saves new booster artifacts
     (``models/vYYYYMMDD_HHMMSS/``) only if ALL three rules pass.
     If any rule fails the existing Champion is retained automatically.

Predictions are NOT written to ``model_predictions`` by this script.
Fresh forecasts from the newly promoted Champion will be generated
automatically by the next weekly ``run_live_inference_pipeline()`` run
(Monday cron / ``POST /pipeline/run``), or immediately via
``python -m src.run_inference``.
"""

import logging
from src.pipeline import run_manual_training_pipeline


def main() -> None:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s — %(message)s",
    )
    run_manual_training_pipeline()


if __name__ == "__main__":
    main()

"""
run_inference.py
----------------
CLI entrypoint for manually triggering a live inference run.

Usage:
    python -m src.run_inference

This script:
  1. Extracts fresh data from the live PostgreSQL database.
  2. Engineers the full 34-feature weekly matrix.
  3. Exports ``latest_weekly_demand.csv`` (rolling) and
     ``latest_weekly_demand_run_{run_id}.csv`` (versioned snapshot).
  4. Loads the active Champion model from disk.
  5. Generates 4-week ahead multi-quantile forecasts (P10 / P50 / P90).
  6. Writes all predictions to the ``model_predictions`` table.

No model weights are modified during this run.  For model retraining,
use ``python -m src.train`` instead.
"""

import logging
from src.pipeline import run_live_inference_pipeline


def main() -> None:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s — %(message)s",
    )
    run_live_inference_pipeline()


if __name__ == "__main__":
    main()

"""
config.py
---------
Centralized configuration for the sales forecasting model service.

All feature definitions, directory paths, and model hyperparameters are
declared here so they can be imported consistently across pipeline.py,
main.py, and any future modules without repetition.
"""

from pathlib import Path

# ---------------------------------------------------------------------------
# Directory Paths
# ---------------------------------------------------------------------------

BASE_DIR: Path = Path(__file__).resolve().parent.parent   # backend/model/
RAW_DIR: Path = BASE_DIR / "data" / "raw"
PROCESSED_DIR: Path = BASE_DIR / "data" / "processed"
MODELS_DIR: Path = BASE_DIR / "models"

PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
MODELS_DIR.mkdir(parents=True, exist_ok=True)

# ---------------------------------------------------------------------------
# Forecasting Constants
# ---------------------------------------------------------------------------

FORECAST_HORIZON: int = 4   # number of weeks ahead to predict

# Quantile levels for the three-booster ensemble.
# P10 = conservative (low) estimate, P50 = median, P90 = safety-stock ceiling.
QUANTILES: list[float] = [0.10, 0.50, 0.90]

# ---------------------------------------------------------------------------
# Feature & Target Columns
# ---------------------------------------------------------------------------

FEATURE_COLS: list[str] = [
    "month", "quarter", "week_of_year", "is_holiday_week",
    "category_code", "store_code",
    "demand_lag_1", "demand_lag_2", "demand_lag_3", "demand_lag_4",
    "demand_lag_8", "demand_lag_12",
    "lag_1_stockout_rate", "lag_1_is_promo",
    "rolling_avg_4w", "rolling_std_4w", "rolling_avg_8w",
    "rolling_stockout_rate_4w", "promo_freq_4w",
    "demand_change_1w", "demand_change_4w", "demand_pct_change_1w",
    "is_uptrend_4w",
    "avg_unit_price", "avg_effective_price", "min_effective_price",
    "is_promo_week", "avg_discount_pct", "max_discount_pct",
]

TARGET_COL: str = "adjusted_demand"

# ---------------------------------------------------------------------------
# LightGBM Hyperparameters
# ---------------------------------------------------------------------------

# Base LightGBM params shared across all quantile models.
# `alpha` is intentionally absent — train_model() injects it per quantile.
LGBM_PARAMS: dict = {
    "objective": "quantile",
    "metric": "quantile",
    "verbosity": -1,
    "learning_rate": 0.05,
    "num_leaves": 31,
    "min_child_samples": 20,
    "bagging_fraction": 0.8,
    "bagging_freq": 1,
    "feature_fraction": 0.8,
    "max_depth": 6,
    "lambda_l1": 0.1,
    "lambda_l2": 0.1,
}

LGBM_NUM_BOOST_ROUND: int = 1000
LGBM_EARLY_STOPPING_ROUNDS: int = 50

# ---------------------------------------------------------------------------
# Champion-Challenger Model Promotion Thresholds
# ---------------------------------------------------------------------------

# Challenger is promoted if its wMAPE is lower than or within this margin of Champion's
SWAP_WMAPE_TOLERANCE_PCT: float = 0.5

# PICP coverage rate acceptable window (target: 80-90%, tolerance 75-92%)
TARGET_COVERAGE_MIN: float = 75.0
TARGET_COVERAGE_MAX: float = 92.0

# Max allowable pinball loss drift before rejecting Challenger (2%)
PINBALL_LOSS_MAX_DRIFT: float = 0.02


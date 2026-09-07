"""
pipeline.py
-----------
Weekly ETL → Feature Engineering → LightGBM Training → Forecast Write-back.

This module consolidates the four Jupyter notebooks into a single callable
function: run_weekly_pipeline().  It is invoked by the APScheduler job in
main.py every week and can also be run directly for development/testing:

    python -m src.pipeline
"""

from __future__ import annotations

import glob
import os
import pickle
import logging
from datetime import datetime, timedelta, timezone

import lightgbm as lgb
import numpy as np
import pandas as pd
from sklearn.preprocessing import LabelEncoder
from sqlalchemy import text

from database import engine, SessionLocal
from src.load_data import load_dataset
from src.compute_outliers import get_extreme
from src.clean_outliers import clean_sales_outliers
from src.adjust_demand import (
    correct_demand_extrapolation,
    correct_demand_reference,
    correct_demand_average,
)
from src.config import (
    RAW_DIR,
    PROCESSED_DIR,
    MODELS_DIR,
    FEATURE_COLS,
    TARGET_COL,
    QUANTILES,
    LGBM_PARAMS,
    LGBM_NUM_BOOST_ROUND,
    LGBM_EARLY_STOPPING_ROUNDS,
    FORECAST_HORIZON,
    SWAP_WMAPE_TOLERANCE_PCT,
    TARGET_COVERAGE_MIN,
    TARGET_COVERAGE_MAX,
    PINBALL_LOSS_MAX_DRIFT,
    ROLLING_DATASET_FILENAME,
    VERSIONED_DATASET_TEMPLATE,
)

logger = logging.getLogger(__name__)






def extract_sales(from_date: datetime | None = None) -> pd.DataFrame:
    """
    Pull daily transactional sales from customer_order_items / customer_orders.
    Returns a DataFrame with columns: date, sku_id, store_id, quantity_sold.

    Uses co.latest_status (indexed column added in migration
    1787900000000_add_latest_status_to_customer_orders) instead of the
    previous correlated subquery across order_status_histories, providing
    up to 10x query speedup via idx_customer_orders_latest_status.
    """
    cutoff = from_date or (datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(days=365 * 2))
    query = text("""
        SELECT
            DATE(co.created_at)          AS date,
            v.sku                        AS sku_id,
            co.warehouse_id              AS store_id,
            SUM(coi.quantity)::int       AS quantity_sold
        FROM customer_order_items  coi
        JOIN customer_orders       co  ON co.id  = coi.order_id
        JOIN variations            v   ON v.id   = coi.variation_id
        WHERE co.created_at >= :cutoff
          AND co.latest_status IN ('completed', 'delivered')
        GROUP BY DATE(co.created_at), v.sku, co.warehouse_id
        ORDER BY date, sku_id, store_id
    """)
    with engine.connect() as conn:
        df = pd.read_sql(query, conn, params={"cutoff": cutoff})
    df["date"] = pd.to_datetime(df["date"])
    logger.info("Extracted %d daily sales rows from DB.", len(df))
    return df


def extract_inventory(from_date: datetime | None = None) -> pd.DataFrame:
    """
    Derive daily stockout signals from inventory_snapshot_items.
    Returns: date, sku_id, store_id, stock_at_end_of_day, is_stockout, stock_received.
    """
    cutoff = from_date or (datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(days=365 * 2))
    query = text("""
        SELECT
            DATE(isn.snapshot_date)          AS date,
            v.sku                            AS sku_id,
            isn.warehouse_id                 AS store_id,
            isi.good                         AS stock_at_end_of_day,
            CASE WHEN isi.good = 0 THEN 1 ELSE 0 END AS is_stockout,
            0                                AS stock_received
        FROM inventory_snapshot_items isi
        JOIN inventory_snapshots       isn ON isn.id = isi.snapshot_id
        JOIN variations                v   ON v.id  = isi.variation_id
        WHERE isn.snapshot_date >= :cutoff
        ORDER BY date, sku_id, store_id
    """)
    with engine.connect() as conn:
        df = pd.read_sql(query, conn, params={"cutoff": cutoff})
    df["date"] = pd.to_datetime(df["date"])
    logger.info("Extracted %d daily inventory rows from DB.", len(df))
    return df


def extract_products() -> pd.DataFrame:
    """
    Pull product/variation master.
    Returns: sku_id, category, date_first_available.

    ABC/XYZ class columns are intentionally omitted here — they are computed
    dynamically as point-in-time rolling features inside feature_engineer()
    using 90-day COGS share (ABC) and 12-week CV (XYZ) at each historical week
    t, preventing data leakage from future classification states.
    """
    query = text("""
        SELECT
            v.sku                       AS sku_id,
            c.name                      AS category,
            p.created_at::date          AS date_first_available,
            NULL::date                  AS date_discontinued
        FROM variations v
        JOIN products p   ON p.id = v.product_id
        JOIN categories c ON c.id = p.category_id
        WHERE v.deleted_at IS NULL
          AND v.for_review  = FALSE
    """)
    with engine.connect() as conn:
        df = pd.read_sql(query, conn)
    df["date_first_available"] = pd.to_datetime(df["date_first_available"])
    logger.info("Extracted %d product rows from DB.", len(df))
    return df


def extract_promotions() -> pd.DataFrame:
    """
    Pull active promotions from the coupons tables.
    Returns: sku_id, store_id, start_date, end_date, discount_percentage, discount_price.

    Cross-joins each active coupon's products against ALL active warehouses
    (rather than only warehouses with a warehouse_stocks record) so that
    storewide promotions are not silently dropped when a warehouse has 0
    stock recorded for a variation.
    """
    query = text("""
        SELECT
            v.sku              AS sku_id,
            w.id::text         AS store_id,
            c.validity_start   AS start_date,
            c.validity_end     AS end_date,
            pc2.percentage     AS discount_percentage,
            vc.value           AS discount_price
        FROM coupons c
        LEFT JOIN product_coupons    pcp ON pcp.coupon_id = c.id
        LEFT JOIN products           p   ON p.id          = pcp.product_id
        LEFT JOIN variations         v   ON v.product_id  = p.id
        CROSS JOIN warehouses        w
        LEFT JOIN percentage_coupons pc2 ON pc2.coupon_id = c.id
        LEFT JOIN value_coupons      vc  ON vc.coupon_id  = c.id
        WHERE c.validity_end >= CURRENT_DATE
          AND v.sku IS NOT NULL
          AND w.deleted_at IS NULL
        ORDER BY v.sku, w.id, c.validity_start
    """)
    with engine.connect() as conn:
        df = pd.read_sql(query, conn)
    for col in ["start_date", "end_date"]:
        df[col] = pd.to_datetime(df[col])
    logger.info("Extracted %d promotion rows from DB.", len(df))
    return df


def extract_prices() -> pd.DataFrame:
    """
    Pull current variation prices.
    Returns: sku_id, unit_price, effective_date, end_date.
    """
    query = text("""
        SELECT
            v.sku           AS sku_id,
            v.srp           AS unit_price,
            p.created_at::date  AS effective_date,
            NULL::date          AS end_date
        FROM variations v
        JOIN products p ON p.id = v.product_id
        WHERE v.deleted_at IS NULL
    """)
    with engine.connect() as conn:
        df = pd.read_sql(query, conn)
    df["effective_date"] = pd.to_datetime(df["effective_date"])
    logger.info("Extracted %d price rows from DB.", len(df))
    return df


def extract_stores() -> pd.DataFrame:
    """
    Returns: store_id, store_name.

    Uses id::text (UUID) as store_id so that store identifiers are fully
    consistent with co.warehouse_id (UUID) in extract_sales(),
    isn.warehouse_id in extract_inventory(), and the store_id written to
    model_predictions during upsert_predictions().
    """
    query = text(
        "SELECT id::text AS store_id, name AS store_name "
        "FROM warehouses WHERE deleted_at IS NULL"
    )
    with engine.connect() as conn:
        df = pd.read_sql(query, conn)
    logger.info("Extracted %d store rows from DB.", len(df))
    return df



def load_calendar() -> pd.DataFrame:
    """
    Load the static calendar CSV (date, day_of_week, is_weekend, is_holiday).
    Uses the raw CSV file as decided during planning.
    """
    cal = load_dataset(str(RAW_DIR), "calendar", ["date"])
    cal["is_holiday"] = cal["is_holiday"].fillna(0).astype(int).astype(bool)
    cal["is_weekend"] = cal["is_weekend"].fillna(False).astype(bool)
    return cal






def _cap_sales_outliers(sales: pd.DataFrame) -> pd.DataFrame:
    """Attach IQR extreme fence per SKU and return with extreme_fence column."""
    sales = sales.copy()
    sales["extreme_fence"] = (
        sales.groupby("sku_id")["quantity_sold"]
        .transform(get_extreme)
    )
    return sales


def transform_daily(
    sales_raw: pd.DataFrame,
    inventory_raw: pd.DataFrame,
    product_df: pd.DataFrame,
    promotion_df: pd.DataFrame,
    price_df: pd.DataFrame,
    store_df: pd.DataFrame,
    calendar_df: pd.DataFrame,
) -> pd.DataFrame:
    """
    Mirror notebook 02: clean, merge all sources into one daily-grain DataFrame.
    Returns daily_merged with columns needed for weekly aggregation.
    """

    sales_with_fence = _cap_sales_outliers(sales_raw)

    outlier_ref = sales_with_fence[
        sales_with_fence["quantity_sold"] > sales_with_fence["extreme_fence"]
    ][["date", "sku_id", "store_id", "quantity_sold", "extreme_fence"]].copy()

    sales_clean = clean_sales_outliers(
        sales_df=sales_with_fence.drop(columns=["extreme_fence"]),
        outlier_df=outlier_ref,
        promo_df=promotion_df,
        calendar_df=calendar_df,
    )


    merged = sales_clean.merge(
        inventory_raw[["date", "sku_id", "store_id", "stock_at_end_of_day", "is_stockout"]],
        on=["date", "sku_id", "store_id"],
        how="outer",
    )


    merged = merged.merge(calendar_df[["date", "is_holiday", "is_weekend"]], on="date", how="left")


    merged = merged.merge(
        product_df[["sku_id", "category"]],
        on="sku_id",
        how="left",
    )


    price_latest = (
        price_df.sort_values("effective_date")
        .groupby("sku_id")
        .last()
        .reset_index()[["sku_id", "unit_price"]]
    )
    merged = merged.merge(price_latest, on="sku_id", how="left")


    merged["is_promo"] = False
    merged["discount_percentage"] = 0.0
    merged["discount_price"] = np.nan

    if not promotion_df.empty:
        merged["_idx"] = merged.index
        promo_join = merged[["_idx", "date", "sku_id", "store_id"]].merge(
            promotion_df, on=["sku_id", "store_id"], how="left"
        )
        active_promo = promo_join[
            promo_join["date"].between(promo_join["start_date"], promo_join["end_date"])
        ]
        promo_indices = active_promo["_idx"].unique()
        merged.loc[promo_indices, "is_promo"] = True


        agg = (
            active_promo.groupby("_idx")
            .agg(
                discount_percentage=("discount_percentage", "max"),
                discount_price=("discount_price", "first"),
            )
            .reset_index()
        )
        merged = merged.merge(agg, on="_idx", how="left", suffixes=("", "_promo"))
        merged["discount_percentage"] = merged["discount_percentage_promo"].fillna(
            merged["discount_percentage"]
        )
        merged["discount_price"] = merged["discount_price_promo"].fillna(
            merged["discount_price"]
        )
        merged.drop(
            columns=[c for c in merged.columns if c.endswith("_promo")] + ["_idx"],
            inplace=True,
        )

    merged["effective_price"] = np.select(
        [merged["discount_percentage"] > 0, merged["discount_price"].notna()],
        [
            merged["unit_price"] * (1 - merged["discount_percentage"] / 100),
            merged["discount_price"],
        ],
        default=merged["unit_price"],
    )
    merged["effective_pct"] = np.select(
        [merged["discount_percentage"] > 0, merged["discount_price"].notna()],
        [
            merged["discount_percentage"],
            (merged["unit_price"] - merged["discount_price"])
            / merged["unit_price"].replace(0, np.nan)
            * 100,
        ],
        default=0,
    )


    merged["quantity_sold"] = merged["quantity_sold"].fillna(0)
    merged["is_stockout"] = merged["is_stockout"].fillna(0).astype(int)

    logger.info("Daily merge complete — %d rows.", len(merged))
    return merged






def _aggregate_daily_to_weekly(daily_df: pd.DataFrame) -> pd.DataFrame:
    """
    Aggregate a daily-grain DataFrame into a weekly-grain summary.

    Groups by (week_start, sku_id, store_id) and computes the 14 metrics
    required by the feature engineering step.

    Args:
        daily_df: Daily merged DataFrame that already has a ``week_start``
                  column aligned to Monday boundaries.

    Returns:
        Weekly aggregated DataFrame with ``stockout_rate`` derived and
        boolean columns cast to int.
    """
    weekly = (
        daily_df.groupby(["week_start", "sku_id", "store_id"])
        .agg(
            total_sales=("quantity_sold", "sum"),
            stockout_days=("is_stockout", "sum"),
            total_store_days=("quantity_sold", "count"),
            is_holiday_week=("is_holiday", "max"),
            is_promo_week=("is_promo", "max"),
            avg_unit_price=("unit_price", "mean"),
            avg_effective_price=("effective_price", "mean"),
            min_effective_price=("effective_price", "min"),
            avg_discount_pct=("effective_pct", "mean"),
            max_discount_pct=("effective_pct", "max"),
            category=("category", "first"),
        )
        .reset_index()
    )
    weekly["stockout_rate"] = weekly["stockout_days"] / weekly["total_store_days"]
    weekly["is_holiday_week"] = weekly["is_holiday_week"].fillna(False).astype(int)
    weekly["is_promo_week"] = weekly["is_promo_week"].fillna(False).astype(int)
    return weekly


def _demand_correction(weekly: pd.DataFrame) -> pd.DataFrame:
    """Mirror notebook 03 demand_correction()."""
    weekly = weekly.copy()
    weekly["adjusted_demand"] = np.nan
    weekly["correction_method"] = "none"


    mask_low = weekly["stockout_rate"] < 0.5
    weekly.loc[mask_low, "adjusted_demand"] = weekly.loc[mask_low, "total_sales"]


    weekly = correct_demand_extrapolation(weekly)
    mask_ext = (
        (weekly["correction_method"] == "none")
        & (weekly["stockout_rate"] >= 0.5)
        & (weekly["stockout_rate"] < 0.99)
        & weekly["adjusted_demand"].notna()
    )
    weekly.loc[mask_ext, "correction_method"] = "corrected_demand_extrapolation"


    weekly = correct_demand_reference(weekly)
    mask_ref = (
        (weekly["correction_method"] == "none")
        & (weekly["stockout_rate"] >= 0.99)
        & weekly["adjusted_demand"].notna()
    )
    weekly.loc[mask_ref, "correction_method"] = "corrected_demand_reference"


    weekly = correct_demand_average(weekly)
    mask_avg = (
        (weekly["correction_method"] == "none")
        & (~mask_low)
        & weekly["adjusted_demand"].notna()
    )
    weekly.loc[mask_avg, "correction_method"] = "corrected_demand_average"

    return weekly


def _compute_point_in_time_abc_xyz(weekly: pd.DataFrame) -> pd.DataFrame:
    """
    Compute point-in-time historical ABC and XYZ classifications for every
    (sku_id, store_id, week_start) row WITHOUT leaking future information.

    ABC classification (rolling 90 days / 12 preceding weeks):
      - For each week t, compute each item's COGS contribution over weeks [t-12, t-1].
      - Rank items descending by value within each (store_id, week_start) group.
      - Assign cumulative share thresholds: A ≤ 80%, B 80–95%, C 95–100%.

    XYZ classification (rolling 12 preceding weeks):
      - Coefficient of variation (CV = σ/μ) over shifted demand.
      - X: CV ≤ 0.10 (steady), Y: 0.10 < CV ≤ 0.25 (seasonal), Z: CV > 0.25 (volatile).

    is_class_transition:
      - 1 if abc_code or xyz_code changed compared to immediate prior week (t-1) within same SKU-store group.
    """
    weekly = weekly.sort_values(["sku_id", "store_id", "week_start"]).copy()

    # ── Rolling 12-week demand CV (shift(1) so week t only sees weeks [t-12, t-1]) ──
    grp = weekly.groupby(["sku_id", "store_id"])["total_sales"]
    rolling_mean = grp.transform(lambda x: x.shift(1).rolling(12, min_periods=1).mean())
    rolling_std  = grp.transform(lambda x: x.shift(1).rolling(12, min_periods=1).std())
    weekly["cv_demand_12w"] = (rolling_std / rolling_mean.replace(0, np.nan)).fillna(0.0)

    # ── Rolling 12-week COGS proxy (total_sales × avg_unit_price over [t-12, t-1]) ──
    weekly["_week_cogs"] = weekly["total_sales"] * weekly["avg_unit_price"].fillna(0)
    grp_cogs = weekly.groupby(["sku_id", "store_id"])["_week_cogs"]
    weekly["_rolling_cogs_12w"] = grp_cogs.transform(
        lambda x: x.shift(1).rolling(12, min_periods=1).sum()
    ).fillna(0)

    # ── Per (store_id, week_start): rank items by COGS, assign cumulative share ──
    def _assign_abc(group: pd.DataFrame) -> pd.Series:
        total = group["_rolling_cogs_12w"].sum()
        if total == 0:
            return pd.Series("C", index=group.index)
        ranked = group["_rolling_cogs_12w"].sort_values(ascending=False)
        cumshare = ranked.cumsum() / total
        abc = cumshare.map(lambda s: "A" if s <= 0.80 else ("B" if s <= 0.95 else "C"))
        if len(ranked) > 0 and abc.loc[ranked.index[0]] != "A":
            abc.loc[ranked.index[0]] = "A"
        return abc.reindex(group.index)

    weekly["abc_class"] = (
        weekly.groupby(["store_id", "week_start"], group_keys=False)
        .apply(_assign_abc)
    )

    # Vectorized COGS share percent within each store and week
    _group_total = weekly.groupby(["store_id", "week_start"])["_rolling_cogs_12w"].transform("sum")
    weekly["cogs_share_percent"] = np.where(
        _group_total > 0,
        weekly["_rolling_cogs_12w"] / _group_total,
        0.0,
    )

    # ── XYZ from CV ──
    weekly["xyz_class"] = np.select(
        [weekly["cv_demand_12w"] <= 0.10, weekly["cv_demand_12w"] <= 0.25],
        ["X", "Y"],
        default="Z",
    )

    # ── Integer codes ──
    weekly["abc_code"] = weekly["abc_class"].map({"A": 0, "B": 1, "C": 2}).fillna(2).astype(int)
    weekly["xyz_code"] = weekly["xyz_class"].map({"X": 0, "Y": 1, "Z": 2}).fillna(2).astype(int)

    # ── is_class_transition: did tier change vs immediate prior week (t-1)? ──
    grp_id = weekly.groupby(["sku_id", "store_id"])
    abc_shifted = grp_id["abc_code"].shift(1)
    xyz_shifted = grp_id["xyz_code"].shift(1)
    has_history = abc_shifted.notna() & xyz_shifted.notna()
    changed = (weekly["abc_code"] != abc_shifted) | (weekly["xyz_code"] != xyz_shifted)
    weekly["is_class_transition"] = np.where(has_history & changed, 1, 0)

    # ── Drop helper columns ──
    weekly.drop(columns=["_week_cogs", "_rolling_cogs_12w"], inplace=True)

    logger.info(
        "Point-in-time ABC/XYZ computed — A: %d, B: %d, C: %d | X: %d, Y: %d, Z: %d",
        (weekly["abc_class"] == "A").sum(), (weekly["abc_class"] == "B").sum(),
        (weekly["abc_class"] == "C").sum(), (weekly["xyz_class"] == "X").sum(),
        (weekly["xyz_class"] == "Y").sum(), (weekly["xyz_class"] == "Z").sum(),
    )
    return weekly


def feature_engineer(daily_merged: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame, LabelEncoder, LabelEncoder]:
    """
    Aggregate daily data to weekly, apply demand corrections, engineer features.

    Steps:
    - Aggregate daily → weekly using _aggregate_daily_to_weekly()
    - Zero-pad missing week/sku/store combinations
    - Apply demand correction tiers
    - Compute point-in-time historical ABC/XYZ features (no data leakage)
    - Add lag, rolling, trend, and categorical encoding features
    - Train on ALL products regardless of ABC/XYZ class

    Returns:
        Tuple of (model_data, X, y, category_le, store_le).
    """

    daily_merged["week_start"] = daily_merged["date"] - pd.to_timedelta(
        daily_merged["date"].dt.dayofweek, unit="D"
    )

    weekly = _aggregate_daily_to_weekly(daily_merged)





    unique_skus = daily_merged["sku_id"].unique()
    unique_stores = daily_merged["store_id"].unique()
    min_week = weekly["week_start"].min()
    max_week = weekly["week_start"].max()
    all_weeks = pd.date_range(start=min_week, end=max_week, freq="W-MON")

    grid = (
        pd.MultiIndex.from_product(
            [all_weeks, unique_skus, unique_stores],
            names=["week_start", "sku_id", "store_id"],
        )
        .to_frame()
        .reset_index(drop=True)
    )

    weekly = grid.merge(weekly, on=["week_start", "sku_id", "store_id"], how="left")


    weekly["total_sales"] = weekly["total_sales"].fillna(0)
    weekly["stockout_days"] = weekly["stockout_days"].fillna(0)
    weekly["total_store_days"] = weekly["total_store_days"].fillna(7)
    weekly["stockout_rate"] = weekly["stockout_rate"].fillna(0.0)
    weekly["is_holiday_week"] = weekly["is_holiday_week"].fillna(0).astype(int)
    weekly["is_promo_week"] = weekly["is_promo_week"].fillna(0).astype(int)
    weekly["avg_unit_price"] = weekly["avg_unit_price"].fillna(weekly["avg_unit_price"].median())
    weekly["avg_effective_price"] = weekly["avg_effective_price"].fillna(weekly["avg_unit_price"])
    weekly["min_effective_price"] = weekly["min_effective_price"].fillna(weekly["avg_unit_price"])
    weekly["avg_discount_pct"] = weekly["avg_discount_pct"].fillna(0.0)
    weekly["max_discount_pct"] = weekly["max_discount_pct"].fillna(0.0)


    sku_cat_map = (
        daily_merged[["sku_id", "category"]]
        .drop_duplicates("sku_id")
        .set_index("sku_id")
    )
    mask = weekly["category"].isna()
    weekly.loc[mask, "category"] = weekly.loc[mask, "sku_id"].map(sku_cat_map["category"])

    logger.info(
        "Zero-padded weekly grid: %d rows (%d weeks × %d SKUs × %d stores).",
        len(weekly), len(all_weeks), len(unique_skus), len(unique_stores),
    )


    weekly = _demand_correction(weekly)

    # ── Point-in-time historical ABC/XYZ (no data leakage, uses rolling window at each t) ──
    weekly = _compute_point_in_time_abc_xyz(weekly)

    # Train on ALL active products — the model learns via abc_code/xyz_code features
    # how to partition decision trees by velocity class without excluding any item.
    weekly = weekly.sort_values(["sku_id", "store_id", "week_start"]).reset_index(drop=True)


    category_le = LabelEncoder()
    store_le = LabelEncoder()
    weekly["category_code"] = category_le.fit_transform(weekly["category"].fillna("unknown"))
    weekly["store_code"] = store_le.fit_transform(weekly["store_id"].astype(str))


    weekly["month"] = weekly["week_start"].dt.month
    weekly["quarter"] = weekly["week_start"].dt.quarter
    weekly["week_of_year"] = weekly["week_start"].dt.isocalendar().week.astype(int)


    grp_demand = weekly.groupby(["sku_id", "store_id"])["adjusted_demand"]
    grp_stock = weekly.groupby(["sku_id", "store_id"])["stockout_rate"]
    grp_promo = weekly.groupby(["sku_id", "store_id"])["is_promo_week"]

    weekly["demand_lag_1"] = grp_demand.shift(1)
    weekly["demand_lag_2"] = grp_demand.shift(2)
    weekly["demand_lag_3"] = grp_demand.shift(3)
    weekly["demand_lag_4"] = grp_demand.shift(4)
    weekly["demand_lag_8"] = grp_demand.shift(8)
    weekly["demand_lag_12"] = grp_demand.shift(12)
    weekly["lag_1_stockout_rate"] = grp_stock.shift(1)
    weekly["lag_1_is_promo"] = grp_promo.shift(1)


    weekly["rolling_avg_4w"] = grp_demand.transform(lambda x: x.shift(1).rolling(4).mean())
    weekly["rolling_std_4w"] = grp_demand.transform(lambda x: x.shift(1).rolling(4).std())
    weekly["rolling_avg_8w"] = grp_demand.transform(lambda x: x.shift(1).rolling(8).mean())
    weekly["rolling_stockout_rate_4w"] = grp_stock.transform(lambda x: x.shift(1).rolling(4).mean())
    weekly["promo_freq_4w"] = grp_promo.transform(lambda x: x.shift(1).rolling(4).mean())


    weekly["demand_change_1w"] = weekly["demand_lag_1"] - weekly["demand_lag_2"]
    weekly["demand_change_4w"] = weekly["demand_lag_1"] - weekly["demand_lag_4"]
    weekly["demand_pct_change_1w"] = (
        weekly["demand_change_1w"] / weekly["demand_lag_2"].replace(0, np.nan)
    ).fillna(0).clip(-2, 2)
    weekly["is_uptrend_4w"] = (
        weekly["demand_lag_1"] > weekly["rolling_avg_4w"]
    ).astype(int)


    required_cols = ["demand_lag_1", "demand_lag_2", "demand_lag_3", "demand_lag_4",
                     "rolling_avg_4w", "rolling_std_4w"]
    model_data = weekly.dropna(subset=required_cols).copy()
    model_data["demand_lag_8"] = model_data["demand_lag_8"].fillna(model_data["rolling_avg_4w"])
    model_data["demand_lag_12"] = model_data["demand_lag_12"].fillna(model_data["rolling_avg_4w"])
    model_data["rolling_avg_8w"] = model_data["rolling_avg_8w"].fillna(model_data["rolling_avg_4w"])

    X = model_data[FEATURE_COLS]
    y = model_data[TARGET_COL]
    logger.info("Feature engineering complete — %d rows, %d features.", len(X), len(FEATURE_COLS))
    return model_data, X, y, category_le, store_le






def train_model(
    X: pd.DataFrame,
    y: pd.Series,
) -> tuple[lgb.Booster, lgb.Booster, lgb.Booster, list[str], float, float, float]:
    """
    Chronological train/validation split → three LightGBM quantile boosters.

    Trains separate boosters for P10, P50, and P90 using the same split.
    Returns:
        booster_p10, booster_p50, booster_p90 — the three trained models
        feature_cols                            — ordered feature column list
        wmape                                   — Weighted MAPE on P50 predictions (%)
        coverage_rate                           — PICP: fraction of actuals inside [P10, P90]
        pinball_loss                            — mean pinball loss averaged across all quantiles
    """
    all_indices = list(range(len(X)))
    test_weeks = min(8, len(all_indices) // 5)
    train_idx = all_indices[:-test_weeks] if test_weeks else all_indices
    val_idx = all_indices[-test_weeks:] if test_weeks else all_indices

    X_train, X_val = X.iloc[train_idx], X.iloc[val_idx]
    y_train, y_val = y.iloc[train_idx], y.iloc[val_idx]

    lgb_train = lgb.Dataset(X_train, label=y_train)
    lgb_val_ref = lgb.Dataset(X_val, label=y_val, reference=lgb_train)

    boosters: dict[str, lgb.Booster] = {}
    for alpha in QUANTILES:
        params = {**LGBM_PARAMS, "alpha": alpha}
        boosters[str(alpha)] = lgb.train(
            params,
            lgb_train,
            num_boost_round=LGBM_NUM_BOOST_ROUND,
            valid_sets=[lgb_val_ref],
            callbacks=[
                lgb.early_stopping(stopping_rounds=LGBM_EARLY_STOPPING_ROUNDS, verbose=False)
            ],
        )
        logger.info(
            "Quantile %.2f booster trained — best iteration: %d",
            alpha, boosters[str(alpha)].best_iteration,
        )

    booster_p10 = boosters["0.1"]
    booster_p50 = boosters["0.5"]
    booster_p90 = boosters["0.9"]


    y_arr = y_val.values
    p10_pred = booster_p10.predict(X_val)
    p50_pred = booster_p50.predict(X_val)
    p90_pred = booster_p90.predict(X_val)


    total_actual = float(np.sum(y_arr))
    if total_actual > 0:
        wmape = float(np.sum(np.abs(y_arr - p50_pred)) / total_actual * 100)
    else:
        wmape = 0.0


    in_band = (y_arr >= p10_pred) & (y_arr <= p90_pred)
    coverage_rate = float(np.mean(in_band) * 100)


    def _pinball(alpha: float, y_true: np.ndarray, y_hat: np.ndarray) -> float:
        diff = y_true - y_hat
        return float(np.mean(np.where(diff >= 0, alpha * diff, (alpha - 1) * diff)))

    pinball_loss = float(np.mean([
        _pinball(0.10, y_arr, p10_pred),
        _pinball(0.50, y_arr, p50_pred),
        _pinball(0.90, y_arr, p90_pred),
    ]))

    logger.info(
        "Validation — wMAPE: %.2f%%, Band Coverage: %.1f%%, Pinball Loss: %.4f",
        wmape, coverage_rate, pinball_loss,
    )
    return booster_p10, booster_p50, booster_p90, FEATURE_COLS, wmape, coverage_rate, pinball_loss


def save_artifacts(
    booster_p10: lgb.Booster,
    booster_p50: lgb.Booster,
    booster_p90: lgb.Booster,
    feature_cols: list[str],
    model_version: str | None = None,
) -> tuple[str, str, str, str]:
    """Persist the three quantile booster files and feature column list inside a versioned subdirectory."""
    version_tag = model_version or f"v{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}"
    version_dir = MODELS_DIR / version_tag
    version_dir.mkdir(parents=True, exist_ok=True)

    p10_path = str(version_dir / "model_p10.txt")
    p50_path = str(version_dir / "model_p50.txt")
    p90_path = str(version_dir / "model_p90.txt")
    features_path = str(version_dir / "feature_cols.pkl")

    booster_p10.save_model(p10_path)
    booster_p50.save_model(p50_path)
    booster_p90.save_model(p90_path)
    with open(features_path, "wb") as f:
        pickle.dump(feature_cols, f)

    logger.info("Saved P10 model → %s", p10_path)
    logger.info("Saved P50 model → %s", p50_path)
    logger.info("Saved P90 model → %s", p90_path)
    logger.info("Saved features → %s", features_path)
    return p10_path, p50_path, p90_path, features_path







def load_active_boosters() -> tuple[lgb.Booster, lgb.Booster, lgb.Booster, int] | None:
    """
    Query PostgreSQL for the active Champion model_version and pipeline_run_id,
    and load the three quantile boosters directly from models/<model_version>/.

    Returns None if no active champion exists in DB or files are missing (bootstrap / first run).
    """
    def _load_booster(path: Path) -> lgb.Booster:
        with open(path, "r", encoding="utf-8") as f:
            model_str = f.read().replace("\r\n", "\n")
        return lgb.Booster(model_str=model_str)

    sql = text("""
        SELECT id, model_version
        FROM pipeline_runs
        WHERE model_role = 'champion' AND status = 'success'
        ORDER BY id DESC
        LIMIT 1
    """)

    champ_run_id: int | None = None
    model_version: str | None = None

    try:
        with SessionLocal() as session:
            row = session.execute(sql).mappings().first()
            if row:
                champ_run_id = int(row["id"])
                model_version = row["model_version"]
    except Exception:
        logger.exception("Failed to query active Champion from pipeline_runs.")
        return None

    if not model_version or champ_run_id is None:
        logger.info("No active Champion found in database — will run full initial training.")
        return None

    version_dir = MODELS_DIR / model_version
    p10_path = version_dir / "model_p10.txt"
    p50_path = version_dir / "model_p50.txt"
    p90_path = version_dir / "model_p90.txt"
    feat_path = version_dir / "feature_cols.pkl"

    if not (p10_path.exists() and p50_path.exists() and p90_path.exists()):
        logger.warning(
            "Active Champion %s (run_id=%d) registered in DB but files missing in %s — falling back to full training.",
            model_version, champ_run_id, version_dir,
        )
        return None

    try:
        champ_p10 = _load_booster(p10_path)
        champ_p50 = _load_booster(p50_path)
        champ_p90 = _load_booster(p90_path)

        logger.info(
            "Loaded Champion boosters from %s (run_id=%d): P10, P50, P90",
            model_version, champ_run_id,
        )
        return champ_p10, champ_p50, champ_p90, champ_run_id
    except Exception:
        logger.exception("Error loading Champion boosters from %s — will fall back to full training.", version_dir)
        return None


def evaluate_boosters(
    booster_p10: lgb.Booster,
    booster_p50: lgb.Booster,
    booster_p90: lgb.Booster,
    X_val: pd.DataFrame,
    y_val: pd.Series,
) -> dict:
    """
    Compute wMAPE, PICP coverage rate, and mean pinball loss for a booster set.
    Returns a dict with keys: wmape, coverage_rate, pinball_loss.
    """
    y_arr = y_val.values
    p10_pred = booster_p10.predict(X_val)
    p50_pred = booster_p50.predict(X_val)
    p90_pred = booster_p90.predict(X_val)

    total_actual = float(np.sum(y_arr))
    wmape = float(np.sum(np.abs(y_arr - p50_pred)) / total_actual * 100) if total_actual > 0 else 0.0

    in_band = (y_arr >= p10_pred) & (y_arr <= p90_pred)
    coverage_rate = float(np.mean(in_band) * 100)

    def _pinball(alpha: float, y_true: np.ndarray, y_hat: np.ndarray) -> float:
        diff = y_true - y_hat
        return float(np.mean(np.where(diff >= 0, alpha * diff, (alpha - 1) * diff)))

    pinball_loss = float(np.mean([
        _pinball(0.10, y_arr, p10_pred),
        _pinball(0.50, y_arr, p50_pred),
        _pinball(0.90, y_arr, p90_pred),
    ]))

    return {"wmape": wmape, "coverage_rate": coverage_rate, "pinball_loss": pinball_loss}


def should_promote_challenger(champ: dict, chal: dict) -> bool:
    """
    Composite decision matrix for Champion vs. Challenger promotion.

    Rules:
      1. wMAPE must be lower than or within SWAP_WMAPE_TOLERANCE_PCT of Champion.
      2. Pinball loss must not drift more than PINBALL_LOSS_MAX_DRIFT * Champion value.
      3. Coverage rate must either sit inside the target window OR be no further
         from the ideal midpoint (85 %) than the Champion's coverage + 3 pp buffer.
    """
    wmape_ok = chal["wmape"] <= champ["wmape"] + SWAP_WMAPE_TOLERANCE_PCT
    pinball_ok = chal["pinball_loss"] <= champ["pinball_loss"] * (1.0 + PINBALL_LOSS_MAX_DRIFT)
    coverage_valid = TARGET_COVERAGE_MIN <= chal["coverage_rate"] <= TARGET_COVERAGE_MAX
    coverage_not_worse = (
        abs(chal["coverage_rate"] - 85.0) <= abs(champ["coverage_rate"] - 85.0) + 3.0
    )
    return bool(wmape_ok and pinball_ok and (coverage_valid or coverage_not_worse))


def refit_or_train_model(
    model_data: pd.DataFrame,
    X: pd.DataFrame | None = None,
    y: pd.Series | None = None,
) -> tuple[
    lgb.Booster, lgb.Booster, lgb.Booster,
    list[str],
    dict,
    bool,
    str,
    str,
    int | None,
    str,
]:
    """
    Decide whether to perform pure tree refitting on the existing Champion
    or to train a brand-new model from scratch.

    Returns:
        booster_p10, booster_p50, booster_p90  — winning set of boosters
        feature_cols                            — ordered feature column list
        metrics                                 — dict with wmape/coverage_rate/pinball_loss
        is_promoted                             — True if Challenger was promoted
        training_type                           — 'refitted_tree_structure' | 'full_train_scratch'
        model_role                              — 'champion' | 'rejected'
        prev_champion_run_id                    — run_id of the previous champion (None if first run)
        model_version                           — evaluated version string (e.g. 'v20260817_033000')
    """
    if X is None:
        X = model_data[FEATURE_COLS]
    if y is None:
        y = model_data[TARGET_COL]


    if "week_start" in model_data.columns:
        unique_weeks = sorted(pd.to_datetime(model_data["week_start"]).unique())
        val_week_count = 8 if len(unique_weeks) >= 16 else max(1, len(unique_weeks) // 5)
        val_weeks = unique_weeks[-val_week_count:]
        val_mask = pd.to_datetime(model_data["week_start"]).isin(val_weeks)
        X_train, y_train = X.loc[~val_mask], y.loc[~val_mask]
        X_val, y_val = X.loc[val_mask], y.loc[val_mask]
    else:
        all_indices = list(range(len(X)))
        test_size = max(1, min(8, len(all_indices) // 5))
        train_idx = all_indices[:-test_size] if test_size else all_indices
        val_idx = all_indices[-test_size:] if test_size else all_indices
        X_train, X_val = X.iloc[train_idx], X.iloc[val_idx]
        y_train, y_val = y.iloc[train_idx], y.iloc[val_idx]

    current_version = datetime.now(timezone.utc).strftime("v%Y%m%d_%H%M%S")
    prior = load_active_boosters()




    if prior is None:
        logger.info("No Champion found — performing full training from scratch.")
        lgb_train = lgb.Dataset(X_train, label=y_train)
        lgb_val_ref = lgb.Dataset(X_val, label=y_val, reference=lgb_train)

        boosters: dict[str, lgb.Booster] = {}
        for alpha in QUANTILES:
            params = {**LGBM_PARAMS, "alpha": alpha}
            boosters[str(alpha)] = lgb.train(
                params,
                lgb_train,
                num_boost_round=LGBM_NUM_BOOST_ROUND,
                valid_sets=[lgb_val_ref],
                callbacks=[lgb.early_stopping(stopping_rounds=LGBM_EARLY_STOPPING_ROUNDS, verbose=False)],
            )
            logger.info(
                "[Scratch] Quantile %.2f booster trained — best iteration: %d",
                alpha, boosters[str(alpha)].best_iteration,
            )

        scratch_p10 = boosters["0.1"]
        scratch_p50 = boosters["0.5"]
        scratch_p90 = boosters["0.9"]
        metrics = evaluate_boosters(scratch_p10, scratch_p50, scratch_p90, X_val, y_val)
        logger.info(
            "[Scratch] wMAPE: %.2f%%, Coverage: %.1f%%, Pinball: %.4f",
            metrics["wmape"], metrics["coverage_rate"], metrics["pinball_loss"],
        )
        return (
            scratch_p10, scratch_p50, scratch_p90,
            FEATURE_COLS, metrics,
            True, "full_train_scratch", "champion", None,
            current_version,
        )




    champ_p10, champ_p50, champ_p90, prev_run_id = prior
    logger.info("Champion found (run_id=%d) — performing pure tree refit.", prev_run_id)

    try:
        chal_p10 = champ_p10.refit(data=X_train, label=y_train)
        chal_p50 = champ_p50.refit(data=X_train, label=y_train)
        chal_p90 = champ_p90.refit(data=X_train, label=y_train)
    except Exception:
        logger.exception("booster.refit() failed — aborting refit, keeping Champion.")
        champ_metrics = evaluate_boosters(champ_p10, champ_p50, champ_p90, X_val, y_val)
        return (
            champ_p10, champ_p50, champ_p90,
            FEATURE_COLS, champ_metrics,
            False, "refitted_tree_structure", "rejected", prev_run_id,
            current_version,
        )

    champ_metrics = evaluate_boosters(champ_p10, champ_p50, champ_p90, X_val, y_val)
    chal_metrics  = evaluate_boosters(chal_p10,  chal_p50,  chal_p90,  X_val, y_val)

    logger.info(
        "Champion — wMAPE: %.2f%%, Coverage: %.1f%%, Pinball: %.4f",
        champ_metrics["wmape"], champ_metrics["coverage_rate"], champ_metrics["pinball_loss"],
    )
    logger.info(
        "Challenger — wMAPE: %.2f%%, Coverage: %.1f%%, Pinball: %.4f",
        chal_metrics["wmape"], chal_metrics["coverage_rate"], chal_metrics["pinball_loss"],
    )

    if should_promote_challenger(champ_metrics, chal_metrics):
        logger.info("Challenger PROMOTED to Champion.")
        return (
            chal_p10, chal_p50, chal_p90,
            FEATURE_COLS, chal_metrics,
            True, "refitted_tree_structure", "champion", prev_run_id,
            current_version,
        )
    else:
        logger.info("Champion RETAINED — Challenger rejected.")
        return (
            champ_p10, champ_p50, champ_p90,
            FEATURE_COLS, chal_metrics,
            False, "refitted_tree_structure", "rejected", prev_run_id,
            current_version,
        )






def generate_predictions(
    model_data: pd.DataFrame,
    booster_p10: lgb.Booster,
    booster_p50: lgb.Booster,
    booster_p90: lgb.Booster,
    feature_cols: list[str],
) -> pd.DataFrame:
    """
    For every unique (sku_id, store_id), use the most recent row as the
    starting point and recursively predict 4 weeks ahead using three quantile
    boosters (P10, P50, P90).

    Monotonicity is enforced after each step:  P10 ≥ 0,  P50 ≥ P10,  P90 ≥ P50.
    The P50 prediction is fed back into lag features for the next step so that
    all three quantiles evolve consistently over the forecast horizon.

    Returns a flat DataFrame with columns:
        sku_id, store_id, week_start,
        predicted_demand_p10, predicted_demand_p50, predicted_demand_p90,
        uncertainty_range
    """
    records = []
    latest_rows = (
        model_data.sort_values("week_start")
        .groupby(["sku_id", "store_id"])
        .last()
        .reset_index()
    )

    for idx in range(len(latest_rows)):
        df_row = latest_rows.iloc[[idx]][feature_cols].copy().reset_index(drop=True)
        sku = latest_rows.iloc[idx]["sku_id"]
        store = latest_rows.iloc[idx]["store_id"]
        base_week = latest_rows.iloc[idx]["week_start"]

        for step in range(FORECAST_HORIZON):
            raw_p10 = float(booster_p10.predict(df_row)[0])
            raw_p50 = float(booster_p50.predict(df_row)[0])
            raw_p90 = float(booster_p90.predict(df_row)[0])


            p10 = max(0.0, raw_p10)
            p50 = max(p10, raw_p50)
            p90 = max(p50, raw_p90)

            week_start = base_week + pd.Timedelta(weeks=step + 1)
            records.append({
                "sku_id": sku,
                "store_id": store,
                "week_start": week_start.date(),
                "predicted_demand_p10": round(p10, 4),
                "predicted_demand_p50": round(p50, 4),
                "predicted_demand_p90": round(p90, 4),
                "uncertainty_range": round(p90 - p10, 4),
            })


            df_row["demand_lag_4"] = df_row["demand_lag_3"]
            df_row["demand_lag_3"] = df_row["demand_lag_2"]
            df_row["demand_lag_2"] = df_row["demand_lag_1"]
            df_row["demand_lag_1"] = p50

            df_row["rolling_avg_4w"] = (
                df_row["demand_lag_1"]
                + df_row["demand_lag_2"]
                + df_row["demand_lag_3"]
                + df_row["demand_lag_4"]
            ) / 4
            df_row["demand_change_1w"] = df_row["demand_lag_1"] - df_row["demand_lag_2"]
            df_row["demand_change_4w"] = df_row["demand_lag_1"] - df_row["demand_lag_4"]
            df_row["demand_pct_change_1w"] = (
                df_row["demand_change_1w"]
                / df_row["demand_lag_2"].replace(0, 1)
            ).clip(-2, 2)

            df_row["week_of_year"] = (int(df_row["week_of_year"].iloc[0]) % 52) + 1

    predictions_df = pd.DataFrame(records)
    logger.info(
        "Generated %d prediction rows (%d weeks × %d SKU-store pairs).",
        len(predictions_df), FORECAST_HORIZON, len(latest_rows),
    )
    return predictions_df


def upsert_predictions(predictions_df: pd.DataFrame, run_id: int) -> None:
    """
    Write multi-quantile forecast rows to model_predictions using
    INSERT ... ON CONFLICT (pipeline_run_id, sku_id, store_id, week_start) DO NOTHING
    so that every pipeline run's predictions are preserved permanently for
    long-term model accuracy tracking over time.
    """
    if predictions_df.empty:
        logger.warning("No predictions to write — skipping upsert.")
        return

    predictions_df = predictions_df.copy()
    predictions_df["pipeline_run_id"] = run_id

    upsert_sql = text("""
        INSERT INTO model_predictions (
            pipeline_run_id,
            sku_id, store_id, week_start,
            predicted_demand_p10, predicted_demand_p50, predicted_demand_p90,
            uncertainty_range,
            created_at, updated_at
        )
        VALUES (
            :pipeline_run_id,
            :sku_id, :store_id, :week_start,
            :predicted_demand_p10, :predicted_demand_p50, :predicted_demand_p90,
            :uncertainty_range,
            NOW(), NOW()
        )
        ON CONFLICT (pipeline_run_id, sku_id, store_id, week_start)
        DO NOTHING
    """)

    with SessionLocal() as session:
        session.execute(upsert_sql, predictions_df.to_dict(orient="records"))
        session.commit()

    logger.info("Inserted %d prediction rows for run_id=%d into model_predictions.", len(predictions_df), run_id)






def log_run_start() -> int:
    """
    Inserts a 'running' record in pipeline_runs and returns the new row ID.
    """
    sql = text("""
        INSERT INTO pipeline_runs (started_at, status, created_at, updated_at)
        VALUES (NOW(), 'running', NOW(), NOW())
        RETURNING id
    """)
    with SessionLocal() as session:
        run_id = session.execute(sql).scalar()
        session.commit()
    logger.info("Pipeline run started — id=%d", run_id)
    return run_id


def log_run_success(
    run_id: int,
    wmape: float | None = None,
    coverage_rate: float | None = None,
    pinball_loss: float | None = None,
    training_type: str = "full_train_scratch",
    is_promoted: bool = True,
    model_role: str = "champion",
    prev_champion_run_id: int | None = None,
    model_version: str | None = None,
) -> None:
    """Marks a pipeline run as successful and saves all validation + lifecycle metadata."""
    with SessionLocal() as session:

        if is_promoted and prev_champion_run_id is not None:
            archive_sql = text("""
                UPDATE pipeline_runs
                SET model_role = 'archived', updated_at = NOW()
                WHERE id = :prev_id AND model_role = 'champion'
            """)
            session.execute(archive_sql, {"prev_id": prev_champion_run_id})
            logger.info("Archived previous Champion run_id=%d.", prev_champion_run_id)

        sql = text("""
            UPDATE pipeline_runs
            SET status = 'success', completed_at = NOW(),
                validation_wmape          = :wmape,
                validation_coverage_rate  = :coverage_rate,
                validation_pinball_loss   = :pinball_loss,
                training_type             = :training_type,
                is_promoted               = :is_promoted,
                model_role                = :model_role,
                model_version             = :model_version,
                updated_at                = NOW()
            WHERE id = :run_id
        """)
        session.execute(sql, {
            "run_id": run_id,
            "wmape": wmape,
            "coverage_rate": coverage_rate,
            "pinball_loss": pinball_loss,
            "training_type": training_type,
            "is_promoted": is_promoted,
            "model_role": model_role,
            "model_version": model_version,
        })
        session.commit()

    wmape_str = f"{wmape:.2f}%" if wmape is not None else "N/A"
    cov_str   = f"{coverage_rate:.1f}%" if coverage_rate is not None else "N/A"
    pin_str   = f"{pinball_loss:.4f}" if pinball_loss is not None else "N/A"
    logger.info(
        "Pipeline run id=%d marked as success — wMAPE: %s, Coverage: %s, Pinball: %s | "
        "training_type=%s | is_promoted=%s | model_role=%s | model_version=%s",
        run_id, wmape_str, cov_str, pin_str, training_type, is_promoted, model_role, model_version,
    )


def log_run_failure(run_id: int, error_message: str) -> None:
    """Marks a pipeline run as failed and stores the error trace."""
    sql = text("""
        UPDATE pipeline_runs
        SET status = 'failed', completed_at = NOW(), error_message = :error, updated_at = NOW()
        WHERE id = :run_id
    """)
    with SessionLocal() as session:
        session.execute(sql, {"run_id": run_id, "error": error_message})
        session.commit()
    logger.error("Pipeline run id=%d marked as failed: %s", run_id, error_message)






def prepare_live_features(run_id: int) -> tuple[pd.DataFrame, pd.DataFrame, pd.Series]:
    """
    Shared ETL + Feature Engineering stage used by both the automated weekly
    inference run and the manual retraining run.

    Steps:
      1. Extract live data from PostgreSQL (sales, inventory, products,
         promotions, prices, stores, calendar).
      2. Transform and merge all sources into a daily-grain DataFrame.
      3. Engineer the full 34-feature weekly matrix.
      4. Export two dataset artefacts:
           - ``latest_weekly_demand.csv``            — rolling current snapshot
             (always overwritten with the latest live state).
           - ``latest_weekly_demand_run_{run_id}.csv`` — immutable versioned
             snapshot tied to the ``pipeline_runs.id`` of the producing run.

    Args:
        run_id: The ``pipeline_runs.id`` that was already created by the
                calling function via ``log_run_start()``.

    Returns:
        Tuple of (model_data, X, y) ready for inference or training.

    Raises:
        ValueError: When no sales data is available or the feature matrix is empty.
    """
    logger.info("--- EXTRACT ---")
    sales_raw     = extract_sales()
    inventory_raw = extract_inventory()
    product_df    = extract_products()
    promotion_df  = extract_promotions()
    price_df      = extract_prices()
    store_df      = extract_stores()
    calendar_df   = load_calendar()

    if sales_raw.empty:
        raise ValueError("No sales data found in the live database.")

    logger.info("--- TRANSFORM ---")
    daily_merged = transform_daily(
        sales_raw, inventory_raw, product_df,
        promotion_df, price_df, store_df, calendar_df,
    )

    logger.info("--- FEATURE ENGINEERING ---")
    model_data, X, y, _cat_le, _store_le = feature_engineer(daily_merged)

    if X.empty:
        raise ValueError("Feature matrix is empty — not enough historical data to proceed.")

    # ── Export dataset snapshots ───────────────────────────────────────────────
    logger.info("--- EXPORT PREPROCESSED DATASET ---")
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    rolling_csv_path   = PROCESSED_DIR / ROLLING_DATASET_FILENAME
    versioned_csv_path = PROCESSED_DIR / VERSIONED_DATASET_TEMPLATE.format(run_id=run_id)
    model_data.to_csv(rolling_csv_path, index=False)
    model_data.to_csv(versioned_csv_path, index=False)
    logger.info(
        "Exported preprocessed dataset — %d rows → %s (versioned → %s).",
        len(model_data), rolling_csv_path.name, versioned_csv_path.name,
    )

    return model_data, X, y


def run_live_inference_pipeline() -> None:
    """
    Automated weekly production run: ETL → Feature Engineering → Dataset Export
    → Load Champion → Predict 4 weeks ahead → Write predictions to PostgreSQL.

    This is the **safe default** triggered by the AdonisJS ``RunModelPipelineTask``
    cron job every Monday at 2:00 AM.  It never touches model weights — it only
    uses the current Champion to produce fresh forecasts from live data.

    Execution time: ~2–4 seconds after ETL completes.
    """
    run_id = log_run_start()
    logger.info("========== Live Inference Pipeline started (run_id=%d) ==========", run_id)

    try:
        model_data, X, _y = prepare_live_features(run_id)

        # ── Load Champion boosters ─────────────────────────────────────────────
        logger.info("--- LOAD CHAMPION ---")
        prior = load_active_boosters()
        if prior is None:
            msg = (
                "No active Champion model found. Run the manual training pipeline first "
                "(`python -m src.train`) to train and promote an initial Champion."
            )
            logger.error(msg)
            log_run_failure(run_id, msg)
            return

        booster_p10, booster_p50, booster_p90, champ_run_id = prior
        logger.info("Champion loaded from run_id=%d.", champ_run_id)

        # ── Generate predictions ────────────────────────────────────────────────
        logger.info("--- PREDICT ---")
        predictions_df = generate_predictions(
            model_data, booster_p10, booster_p50, booster_p90, FEATURE_COLS
        )

        # ── Write predictions to PostgreSQL ────────────────────────────────────
        logger.info("--- LOAD ---")
        upsert_predictions(predictions_df, run_id)

        # Query the current champion's model_version for the run record.
        champ_version_sql = text(
            "SELECT model_version FROM pipeline_runs WHERE id = :id"
        )
        with SessionLocal() as session:
            row = session.execute(champ_version_sql, {"id": champ_run_id}).mappings().first()
            active_model_version = row["model_version"] if row else None

        log_run_success(
            run_id,
            wmape=None,
            coverage_rate=None,
            pinball_loss=None,
            training_type="live_inference_only",
            is_promoted=False,
            model_role=None,
            prev_champion_run_id=None,
            model_version=active_model_version,
        )
        logger.info(
            "========== Live Inference Pipeline finished (run_id=%d) — "
            "%d predictions written using Champion %s ==========",
            run_id, len(predictions_df), active_model_version,
        )

    except Exception as exc:
        log_run_failure(run_id, str(exc))
        logger.exception(
            "========== Live Inference Pipeline failed (run_id=%d): %s ==========",
            run_id, exc,
        )
        raise


def run_manual_training_pipeline() -> None:
    """
    Deliberate manual retraining: ETL → Feature Engineering → Dataset Export
    → Refit / Train LightGBM → Algorithmic Promotion Evaluation → Log.

    This pipeline is **never automated**.  It must be triggered explicitly by an
    administrator or data scientist via ``POST /pipeline/train`` or:

        python -m src.train

    Promotion is **strictly algorithmic** — the Challenger is promoted to Champion
    only if it passes the 3-rule composite decision matrix
    (wMAPE ≤ Champion + 0.5 pp, Pinball drift ≤ 2%, Coverage validity check).
    If the Challenger fails any rule the existing Champion is retained automatically
    and no booster files are overwritten.

    Does **not** write predictions to ``model_predictions``.  Predictions from
    live data are produced by the weekly ``run_live_inference_pipeline()`` run.
    """
    run_id = log_run_start()
    logger.info("========== Manual Training Pipeline started (run_id=%d) ==========", run_id)

    try:
        model_data, X, y = prepare_live_features(run_id)

        # ── Refit or train from scratch with algorithmic promotion ─────────────
        logger.info("--- TRAIN / REFIT ---")
        (
            booster_p10, booster_p50, booster_p90,
            feature_cols, metrics,
            is_promoted, training_type, model_role,
            prev_champion_run_id,
            model_version,
        ) = refit_or_train_model(model_data, X, y)

        wmape         = metrics["wmape"]
        coverage_rate = metrics["coverage_rate"]
        pinball_loss  = metrics["pinball_loss"]

        # ── Persist Champion artifacts only on promotion ────────────────────────
        if is_promoted:
            save_artifacts(
                booster_p10, booster_p50, booster_p90,
                feature_cols, model_version=model_version,
            )
            logger.info(
                "New Champion %s promoted and saved — wMAPE: %.2f%%, "
                "Coverage: %.1f%%, Pinball: %.4f.",
                model_version, wmape, coverage_rate, pinball_loss,
            )
        else:
            logger.info(
                "Challenger REJECTED — Champion retained. "
                "Challenger wMAPE: %.2f%%, Coverage: %.1f%%, Pinball: %.4f.",
                wmape, coverage_rate, pinball_loss,
            )

        log_run_success(
            run_id, wmape, coverage_rate, pinball_loss,
            training_type=training_type,
            is_promoted=is_promoted,
            model_role=model_role,
            prev_champion_run_id=prev_champion_run_id,
            model_version=model_version,
        )
        logger.info(
            "========== Manual Training Pipeline finished (run_id=%d) "
            "— model_role=%s, is_promoted=%s, model_version=%s ==========",
            run_id, model_role, is_promoted, model_version,
        )

    except Exception as exc:
        log_run_failure(run_id, str(exc))
        logger.exception(
            "========== Manual Training Pipeline failed (run_id=%d): %s ==========",
            run_id, exc,
        )
        raise


def run_weekly_pipeline() -> None:
    """
    Backward-compatible alias for ``run_live_inference_pipeline()``.

    Retained so that existing callers (AdonisJS ``RunModelPipelineTask`` via
    ``POST /pipeline/run``, test runners, and direct ``python -m src.pipeline``
    invocations) continue to work without any changes.

    The weekly automated run now performs **inference only** — it extracts live
    data, exports the rolling dataset snapshot, generates 4-week forecasts from
    the active Champion, and writes them to ``model_predictions``.  Model
    retraining is a separate, deliberate operation triggered via
    ``run_manual_training_pipeline()`` or ``POST /pipeline/train``.
    """
    run_live_inference_pipeline()





if __name__ == "__main__":
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s — %(message)s",
    )
    run_weekly_pipeline()

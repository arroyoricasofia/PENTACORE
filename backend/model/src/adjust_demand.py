import numpy as np
import pandas as pd


def correct_demand_extrapolation(data: pd.DataFrame) -> pd.DataFrame:
    """
    Demand correction for weeks with moderate stockouts (stockout_rate 50%–99%).

    When a product is out of stock for part of the week, the actual sales
    figure under-represents true demand. This function extrapolates what
    sales would have been had the product been available for the full week:

        adjusted_demand = (total_sales / in_stock_days) * total_store_days

    Rows where ``in_stock_days == 0`` (complete stockout) remain NaN so
    that downstream correction tiers can handle them.

    Args:
        data: Weekly aggregated DataFrame. Modified in-place; also returned.

    Returns:
        The same ``data`` DataFrame with ``adjusted_demand`` populated where
        applicable.
    """
    in_stock_days = data["total_store_days"] - data["stockout_days"]
    data["adjusted_demand"] = np.where(
        in_stock_days > 0,
        (data["total_sales"] / in_stock_days) * data["total_store_days"],
        np.nan,
    )
    return data


def correct_demand_reference(data: pd.DataFrame) -> pd.DataFrame:
    """
    Demand correction for complete stockout weeks (stockout_rate ≥ 99%).

    When a product was out of stock for the entire week, extrapolation is
    not possible. Instead, we substitute the historical median ``adjusted_demand``
    for that SKU (computed only from weeks that already have a valid demand
    estimate) as a best-guess for what customers would have bought.

    Rows with no SKU history at all (e.g. a brand-new product) remain NaN.

    Args:
        data: Weekly aggregated DataFrame. Modified in-place; also returned.

    Returns:
        The same ``data`` DataFrame with ``adjusted_demand`` populated where
        a per-SKU median is available.
    """
    sku_medians = (
        data.dropna(subset=["adjusted_demand"])
        .groupby("sku_id")["adjusted_demand"]
        .median()
    )
    sku_median_col = data["sku_id"].map(sku_medians)

    missing_mask = data["adjusted_demand"].isna() & sku_median_col.notna()
    data.loc[missing_mask, "adjusted_demand"] = sku_median_col[missing_mask]
    return data


def correct_demand_average(data: pd.DataFrame) -> pd.DataFrame:
    """
    Demand correction for products with no individual SKU history.

    When no per-SKU median is available (e.g. a product so new it has never
    had any in-stock sales), we fall back to the average demand of similar
    products in the same category and store for the same week.  If that is
    also unavailable, we use the broader category-wide average.

    Args:
        data: Weekly aggregated DataFrame. Modified in-place; also returned.

    Returns:
        The same ``data`` DataFrame with remaining NaN ``adjusted_demand``
        values filled from category/store averages where possible.
    """
    missing_mask = data["adjusted_demand"].isna()
    if not missing_mask.any():
        return data

    known = data[data["adjusted_demand"].notna()]

    category_store_avg = known.groupby(["category", "store_id", "week_start"])["adjusted_demand"].mean()
    category_avg = known.groupby("category")["adjusted_demand"].mean()

    # Map granular (category × store × week) average first, fall back to category-wide
    data["_cs_avg"] = data.set_index(["category", "store_id", "week_start"]).index.map(category_store_avg)
    data["_c_avg"] = data["category"].map(category_avg)
    demand_fill = data["_cs_avg"].fillna(data["_c_avg"])

    fill_mask = missing_mask & demand_fill.notna()
    data.loc[fill_mask, "adjusted_demand"] = demand_fill[fill_mask]

    return data.drop(columns=["_cs_avg", "_c_avg"])
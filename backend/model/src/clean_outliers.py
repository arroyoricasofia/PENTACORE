import pandas as pd
import numpy as np


def clean_sales_outliers(
    sales_df: pd.DataFrame,
    outlier_df: pd.DataFrame,
    promo_df: pd.DataFrame,
    calendar_df: pd.DataFrame,
) -> pd.DataFrame:
    """
    Cap extreme sales spikes that are not caused by a promotion or holiday.

    A sale row is considered a legitimate spike (and left untouched) when:
      - The SKU was under an active promotion on that date, OR
      - The date is marked as a public holiday in the calendar, OR
      - The quantity sold is less than 2× the extreme IQR fence for that SKU.

    Any spike that fails all three exemptions is capped at the extreme fence.

    Args:
        sales_df:    Daily sales DataFrame with columns
                     [date, sku_id, store_id, quantity_sold].
        outlier_df:  Rows from sales_df where quantity_sold > extreme_fence,
                     with an additional ``extreme_fence`` column.
        promo_df:    Active promotions with columns
                     [sku_id, store_id, start_date, end_date].
        calendar_df: Calendar reference with columns [date, is_holiday, ...].

    Returns:
        A new DataFrame with the same schema as ``sales_df`` but with
        extreme non-exempt spikes capped at their per-SKU fence value.
    """
    sales = sales_df.copy()

    # --- mark promotional rows ---
    sales["is_promotion"] = False
    if not promo_df.empty:
        promo_keys = promo_df[["sku_id", "store_id", "start_date", "end_date"]]
        merged = sales[["date", "sku_id", "store_id"]].merge(
            promo_keys, on=["sku_id", "store_id"], how="left"
        )
        in_promo_mask = merged["date"].between(merged["start_date"], merged["end_date"])
        # Align back to original index using positional iloc to avoid index collisions
        promo_indices = sales.index[
            in_promo_mask.groupby(merged.index).any().reindex(sales.index, fill_value=False)
        ]
        sales.loc[promo_indices, "is_promotion"] = True

    # --- mark holiday rows ---
    holiday_map = (
        calendar_df.set_index("date")["is_holiday"]
        if not calendar_df.empty
        else pd.Series(dtype=bool)
    )
    sales["is_holiday"] = sales["date"].map(holiday_map).fillna(False)

    # --- merge extreme fence values ---
    sales = sales.merge(
        outlier_df[["date", "sku_id", "store_id", "extreme_fence"]],
        on=["date", "sku_id", "store_id"],
        how="left",
    )

    # --- apply capping logic ---
    has_fence = sales["extreme_fence"].notna()
    ratio = np.where(
        has_fence & (sales["extreme_fence"] > 0),
        sales["quantity_sold"] / sales["extreme_fence"],
        0,
    )
    keep_original = sales["is_promotion"] | sales["is_holiday"] | ~has_fence | (ratio < 2)
    sales["quantity_sold"] = np.where(keep_original, sales["quantity_sold"], sales["extreme_fence"])

    return sales.drop(columns=["is_promotion", "is_holiday", "extreme_fence"])
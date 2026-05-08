import pandas as pd
import numpy as np

def clean_sales_outliers(
    sales_df: pd.DataFrame,
    outlier_df: pd.DataFrame,
    promo_df: pd.DataFrame,
    calendar_df: pd.DataFrame
    ) -> pd.DataFrame:
    """Remove outliers from sales and returns a CSV file."""

    sales = sales_df
    outliers = outlier_df
    promo = promo_df
    calendar = calendar_df

    sales['is_promotion'] = False
    sales['is_holiday'] = False

    if not promo.empty:
        promo_keys = promo[['sku_id', 'store_id', 'start_date', 'end_date']]
        sales['_temp_index'] = sales.index
        merged = sales.merge(promo_keys, on=['sku_id', 'store_id'], how='left')
        in_promo = merged['date'].between(merged['start_date'], merged['end_date'])
        promo_indices = merged.loc[in_promo, '_temp_index'].unique()
        sales.loc[promo_indices, 'is_promotion'] = True
        sales.drop(columns=['_temp_index'], inplace=True)
    
    if not calendar.empty:
        sales['is_holiday'] = (sales['date'].map(calendar.set_index('date')['is_holiday']).fillna(False))
    
    sales = sales.merge(
        outliers.drop(columns=['quantity_sold']),
        on=['date', 'sku_id', 'store_id'],
        how='left'
    )
    has_fence = sales['extreme_fence'].notna()
    ratio = np.where(has_fence & (sales['extreme_fence'] > 0), sales['quantity_sold'] / sales['extreme_fence'], 0)
    
    keep_original = (sales['is_promotion'] | sales['is_holiday'] | ~has_fence | (ratio < 2))
    sales['quantity_sold'] = np.where(keep_original, sales['quantity_sold'], sales['extreme_fence'])

    sales.drop(columns=['is_promotion', 'is_holiday', 'extreme_fence'], inplace=True)

    return sales
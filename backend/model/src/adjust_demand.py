import numpy as np
import pandas as pd

def correct_demand_extrapolation(data: pd.DataFrame) -> pd.DataFrame:
    """Demand correction logic for items with stockout_days < total_store_days"""
    
    data_copy = data.copy()
    data_copy['in_stock_days'] = data_copy['total_store_days'] - data_copy['stockout_days']

    data_copy['adjusted_demand'] = np.where(
        data_copy['in_stock_days'] > 0,
        (data_copy['total_sales'] / data_copy['in_stock_days']) * data_copy['total_store_days'],
        np.nan
    )
    
    return data_copy.drop(columns=['in_stock_days'])

def correct_demand_reference(data: pd.DataFrame) -> pd.DataFrame:
    """Demand correction logic for items with stockout_days == total_store_days"""

    data_copy = data.copy()

    removed_na = data_copy.dropna(subset='adjusted_demand')
    sku_medians = removed_na.groupby('sku_id')['adjusted_demand'].median()
    data_copy['sku_median'] = data_copy['sku_id'].map(sku_medians)

    mask = data_copy['adjusted_demand'].isna() & data_copy['sku_median'].notna()
    data_copy.loc[mask, 'adjusted_demand'] = data_copy.loc[mask, 'sku_median']

    return data_copy.drop(columns=['sku_median'])

def correct_demand_average(data: pd.DataFrame) -> pd.DataFrame:
    """Demand correction logic for items with no history"""

    data_copy = data.copy()

    get_na = data_copy['adjusted_demand'].isna()
    if not get_na.any():
        return data_copy
    
    temp = data_copy[data_copy['adjusted_demand'].notna()]
    
    category_store_avg = temp.groupby(['category', 'store_id', 'week_start'])['adjusted_demand'].mean() # average demand for specific item
    category_avg = temp.groupby('category')['adjusted_demand'].mean() # average demand for specific category

    data_copy['category_store_avg'] = data_copy.set_index(['category', 'store_id', 'week_start']).index.map(category_store_avg)
    data_copy['category_avg'] = data_copy['category'].map(category_avg)

    data_copy['demand_fill'] = data_copy['category_store_avg'].fillna(data_copy['category_avg'])
    mask = get_na & data_copy['demand_fill'].notna()
    data_copy.loc[mask, 'adjusted_demand'] = data_copy.loc[mask, 'demand_fill']

    return data_copy.drop(columns=['category_store_avg', 'category_avg', 'demand_fill'])
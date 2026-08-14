import numpy as np
import pandas as pd


def compute_iqr_fence(series: pd.Series, multiplier: float = 3.0) -> float:
    """
    Compute an upper IQR fence for the given series.

    The fence is defined as:  Q3 + multiplier * IQR

    Use multiplier=1.5 for the standard "mild outlier" fence
    and multiplier=3.0 (default) for the "extreme outlier" fence
    used during sales spike detection.

    When IQR == 0 (constant-valued series), returns max(series) + 1
    to ensure every real value falls below the fence.

    Args:
        series:     A pandas Series of numeric values.
        multiplier: IQR multiplier that controls fence tightness.

    Returns:
        Upper fence value as a float.
    """
    q1 = np.percentile(series, 25)
    q3 = np.percentile(series, 75)
    iqr = q3 - q1

    if iqr == 0:
        return float(np.max(series)) + 1.0

    return float(q3 + multiplier * iqr)


def get_extreme(series: pd.Series) -> float:
    """
    Convenience wrapper returning the extreme outlier fence (Q3 + 3 * IQR).

    Used by pipeline.py via ``groupby(...).transform(get_extreme)`` to
    compute a per-SKU extreme fence for capping non-promotional sales spikes.

    Args:
        series: A pandas Series of numeric values.

    Returns:
        Extreme upper fence value as a float.
    """
    return compute_iqr_fence(series, multiplier=3.0)
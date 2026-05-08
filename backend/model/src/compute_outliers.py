import numpy as np

def get_upper(row: np.array) -> float:
    q1 = np.percentile(row, 25)
    q3 = np.percentile(row, 75)

    iqr = q3 - q1

    if iqr == 0:
        return np.max(row) + 1
    
    return q3 + 1.5 * iqr

def get_extreme(row: np.array) -> float:
    q1 = np.percentile(row, 25)
    q3 = np.percentile(row, 75)

    iqr = q3 - q1

    if iqr == 0:
        return np.max(row) + 1
    
    return q3 + 3.0 * iqr
import os
import pandas as pd
from typing import List
from pathlib import Path

def find_file(raw_path: Path, suffix: str) -> str:
    """Return CSV file with matching suffix"""
    file = next(
        (f for f in os.listdir(raw_path) if f.endswith(f'{suffix}.csv')),
        None
    )
    return file

def load_dataset(raw_path: Path, suffix: str, date_cols: List[str] = None) -> pd.DataFrame:
    """Load and return dataset"""
    file = find_file(raw_path, suffix)
    path = os.path.abspath(os.path.join(raw_path, file))
    return pd.read_csv(path, parse_dates=date_cols)

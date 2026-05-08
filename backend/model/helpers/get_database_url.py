import os
from dotenv import load_dotenv

load_dotenv()

def get_database_url() -> str:
    host     = os.getenv("DB_HOST", "localhost")
    user     = os.getenv("DB_USER")
    password = os.getenv("DB_PASSWORD")
    port     = os.getenv("DB_PORT", "5432")
    name     = os.getenv("DB_DATABASE")

    return f"postgresql://{user}:{password}@{host}:{port}/{name}"
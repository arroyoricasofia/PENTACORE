from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from helpers import get_database_url

engine = create_engine(get_database_url())
SessionLocal = sessionmaker(bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

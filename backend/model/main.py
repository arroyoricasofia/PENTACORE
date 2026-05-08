from apscheduler.schedulers.asyncio import AsyncIOScheduler
from contextlib import asynccontextmanager
from fastapi import FastAPI


scheduler = AsyncIOScheduler()

async def train():
    print("scheduled task -- weekly model training goes here")

@asynccontextmanager
async def lifespan(app: FastAPI):
    scheduler.add_job(train, "interval", weeks=1)
    scheduler.start()
    yield
    scheduler.shutdown()

app = FastAPI(lifespan=lifespan)



@app.get("/")
async def root():
    return {"message": "Hello World"}
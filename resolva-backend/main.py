import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded

load_dotenv()

from app.routers import tickets, customers, kb, qa, analytics, seed, webhook, settings, widget
from app.middleware.security import SecurityHeadersMiddleware

limiter = Limiter(key_func=get_remote_address)

app = FastAPI(title="Resolva API", version="1.0.0", redoc_url=None)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(SecurityHeadersMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(tickets.router)
app.include_router(customers.router)
app.include_router(kb.router)
app.include_router(qa.router)
app.include_router(analytics.router)
app.include_router(seed.router)
app.include_router(webhook.router)
app.include_router(settings.router)
app.include_router(widget.router)


@app.get("/")
async def root():
    return {"message": "Resolva API", "version": "1.0.0"}


import os
from datetime import datetime, timezone

from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="NetScope Cloud API",
    description="Cloud backend for NetScope network monitoring",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Restrict to your deployed frontend later
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

API_KEY = os.getenv("NETSCOPE_API_KEY")

latest_telemetry = None


@app.get("/")
def home():
    return {
        "message": "Welcome to NetScope Cloud API",
        "status": "running"
    }


@app.get("/api/health")
def health():
    return {
        "status": "healthy",
        "service": "NetScope Cloud Backend"
    }


@app.post("/api/agent/telemetry")
def receive_telemetry(
    data: dict,
    x_api_key: str = Header(default=None)
):
    global latest_telemetry

    if not API_KEY:
        raise HTTPException(
            status_code=503,
            detail="Cloud API key is not configured"
        )

    if x_api_key != API_KEY:
        raise HTTPException(
            status_code=401,
            detail="Invalid API key"
        )

    latest_telemetry = {
        "received_at": datetime.now(timezone.utc).isoformat(),
        "data": data
    }

    return {
        "status": "success",
        "message": "Telemetry received"
    }


@app.get("/api/agent/telemetry")
def get_telemetry():
    if latest_telemetry is None:
        return {
            "status": "waiting",
            "message": "No Windows monitoring agent connected yet"
        }

    return {
        "status": "successs",
        **latest_telemetry
    }

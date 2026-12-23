from app.network.traffic import get_network_traffic
from app.network.discovery import discover_devices
from app.network.connectivity import get_connectivity
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.network.system_info import get_network_interfaces
from app.network.network_config import get_network_config


app = FastAPI(
    title="NetScope API",
    description="Windows Network Troubleshooting Platform",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
    "http://localhost:5173",
    "http://127.0.0.1:5173"
],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def home():
    return {
        "message": "Welcome to NetScope API",
        "status": "running"
    }


@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "service": "NetScope Backend"
    }


@app.get("/api/network/interfaces")
def network_interfaces():
    return {
        "interfaces": get_network_interfaces()
    }


@app.get("/api/network/config")
def network_config():
    return get_network_config()

@app.get("/api/monitor/connectivity")
def connectivity_monitor():
    return get_connectivity()

@app.get("/api/network/discovery")
def network_discovery():
    return discover_devices()

@app.get("/api/monitor/traffic")
def network_traffic():
    return get_network_traffic()
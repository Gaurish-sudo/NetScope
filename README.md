# NetScope – Network Troubleshooting & Intelligence Platform

NetScope is a network monitoring and troubleshooting platform designed to help users understand, monitor, and analyze their network activity through a centralized dashboard.

The project combines a Python-based backend with a React frontend to collect network information and present it in an easy-to-understand interface.

##**APPLICATION LIVE AT **-https://netscope-frontend.onrender.com
## Features

- **Network Interface Monitoring:** Displays available network adapters, connection status, IP addresses, MAC addresses, and link speeds.
- **Network Configuration:** Retrieves IP addresses, default gateways, subnet masks, and DNS server information.
- **Connectivity Monitoring:** Checks connectivity to the local gateway and external internet destinations using ping.
- **Network Device Discovery:** Identifies reachable devices on the local network.
- **Live Network Traffic:** Monitors upload and download activity through network interfaces.
- **Traffic Visualization:** Displays network traffic trends through interactive graphs.

## Technology Stack

### Frontend
- React.js
- Vite
- Recharts
- JavaScript
- CSS

### Backend
- Python
- FastAPI
- Psutil
- Pydantic

## Project Structure

```text
NetScope/
├── frontend/
│   ├── src/
│   └── package.json
│
├── backend/
│   ├── app/
│   │   ├── network/
│   │   └── main.py
│   └── requirements.txt
│
├── .gitignore
└── README.md
```

## Running Locally

### 1. Clone the repository

```bash
git clone https://github.com/Gaurish-sudo/NetScope.git
cd NetScope
```

### 2. Start the backend

```bash
cd backend
pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```

Backend API:
`http://127.0.0.1:8000`

API documentation:
`http://127.0.0.1:8000/docs`

### 3. Start the frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend:
`http://localhost:5173`

## Project Status

NetScope is currently under active development. More advanced monitoring, historical analytics, automated troubleshooting, and deployment support are planned.

## Important Note

NetScope currently focuses on local network monitoring and troubleshooting. Device discovery and network inspection should only be performed on networks you own or have permission to monitor.

Some features use Windows-specific networking functionality and are intended to run locally on Windows.

## Future Enhancements

- Historical network traffic analytics
- Automated network diagnostics
- Network health alerts
- Improved device identification
- Advanced monitoring and reporting
- Cloud deployment support

---

**Developed as a personal technology project to explore networking, Python, backend development, and frontend visualization.**

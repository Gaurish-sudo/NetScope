
import os
import time
import json
import socket
import platform
import urllib.request
import urllib.error
from datetime import datetime, timezone

import psutil


# Cloud configuration
API_URL = os.getenv("NETSCOPE_API_URL")
API_KEY = os.getenv("NETSCOPE_API_KEY")

INTERVAL = 10


def collect_network_data():
    """Collect network information from this Windows computer."""

    interfaces = []
    addresses = psutil.net_if_addrs()
    statistics = psutil.net_if_stats()

    for name, address_list in addresses.items():
        stats = statistics.get(name)

        ip_addresses = [
            address.address
            for address in address_list
            if address.family == socket.AF_INET
        ]

        interfaces.append({
            "name": name,
            "status": "connected" if stats and stats.isup else "disconnected",
            "speed_mbps": stats.speed if stats else 0,
            "ip_addresses": ip_addresses
        })

    traffic = []

    for name, stats in psutil.net_io_counters(pernic=True).items():
        traffic.append({
            "interface": name,
            "bytes_received": stats.bytes_recv,
            "bytes_sent": stats.bytes_sent
        })

    return {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "hostname": platform.node(),
        "operating_system": platform.system(),
        "interfaces": interfaces,
        "traffic": traffic
    }


def send_telemetry(data):
    """Send collected data securely to NetScope Cloud."""

    payload = json.dumps(data).encode("utf-8")

    request = urllib.request.Request(
        f"{API_URL}/api/agent/telemetry",
        data=payload,
        headers={
            "Content-Type": "application/json",
            "X-API-Key": API_KEY
        },
        method="POST"
    )

    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            result = json.loads(response.read().decode("utf-8"))
            print("Cloud response:", result)

    except urllib.error.HTTPError as error:
        print("Cloud HTTP error:", error.code, error.reason)

    except Exception as error:
        print("Connection error:", error)


def main():
    if not API_URL or not API_KEY:
        print("ERROR: Cloud URL or API key is missing.")
        print("Configure NETSCOPE_API_URL and NETSCOPE_API_KEY.")
        return

    print("================================")
    print("       NetScope Agent")
    print("================================")
    print("Computer:", platform.node())
    print("Cloud:", API_URL)
    print("Monitoring interval:", INTERVAL, "seconds")

    while True:
        try:
            data = collect_network_data()

            print("\nCollecting network information...")
            print("Interfaces:", len(data["interfaces"]))
            print("Traffic records:", len(data["traffic"]))

            send_telemetry(data)

        except KeyboardInterrupt:
            print("\nNetScope Agent stopped.")
            break

        except Exception as error:
            print("Monitoring error:", error)

        time.sleep(INTERVAL)


if __name__ == "__main__":
    main()

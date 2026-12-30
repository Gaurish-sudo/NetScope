
import os
import time
import json
import socket
import platform
import subprocess
import urllib.request
import urllib.error
import re
from datetime import datetime, timezone

import psutil


# Cloud configuration
API_URL = os.getenv("NETSCOPE_API_URL")
API_KEY = os.getenv("NETSCOPE_API_KEY")

INTERVAL = 10
PING_COUNT = 4


def collect_network_config():
    """Collect IP, gateway and DNS information using PowerShell."""

    command = r"""
    Get-NetIPConfiguration |
    ForEach-Object {
        [PSCustomObject]@{
            interface = $_.InterfaceAlias
            ip_address = if ($_.IPv4Address) {
                $_.IPv4Address[0].IPAddress
            } else {
                $null
            }
            gateway = if ($_.IPv4DefaultGateway) {
                $_.IPv4DefaultGateway[0].NextHop
            } else {
                $null
            }
            dns_servers = @($_.DNSServer.ServerAddresses)
        }
    } | ConvertTo-Json -Depth 4
    """

    try:
        result = subprocess.run(
            ["powershell", "-NoProfile", "-Command", command],
            capture_output=True,
            text=True,
            timeout=15
        )

        if result.returncode != 0 or not result.stdout.strip():
            return []

        configurations = json.loads(result.stdout)

        if isinstance(configurations, dict):
            configurations = [configurations]

        return configurations

    except Exception as error:
        print("Configuration collection error:", error)
        return []



def ping_target(name, address):
    """Check connectivity and calculate latency and packet loss."""

    command = [
        "ping",
        "-n", str(PING_COUNT),
        "-w", "1000",
        address
    ]

    try:
        result = subprocess.run(
            command,
            capture_output=True,
            text=True,
            timeout=10,
            errors="replace"
        )

        output = result.stdout + result.stderr

        # Match Windows ping response times, including time<1ms.
        times = re.findall(
            r"time[=<]\s*(\d+)\s*ms",
            output,
            re.IGNORECASE
        )

        successful = len(times)
        lost = max(0, PING_COUNT - successful)

        average_latency = (
            round(
                sum(int(value) for value in times) / successful,
                2
            )
            if successful else None
        )

        packet_loss = round(
            (lost / PING_COUNT) * 100,
            2
        )

        return {
            "name": name,
            "address": address,
            "status": "connected" if successful else "unreachable",
            "average_latency_ms": average_latency,
            "packet_loss_percent": packet_loss
        }

    except Exception as error:
        print(f"Ping error for {name}: {error}")

        return {
            "name": name,
            "address": address,
            "status": "unreachable",
            "average_latency_ms": None,
            "packet_loss_percent": 100
        }


def collect_connectivity(configurations):
    """Monitor gateway and external internet connectivity."""

    targets = []

    # Find the default gateway dynamically.
    gateway = next(
        (
            item.get("gateway")
            for item in configurations
            if item.get("gateway")
        ),
        None
    )

    if gateway:
        targets.append(ping_target("Gateway", gateway))

    targets.append(ping_target("Internet", "8.8.8.8"))
    targets.append(ping_target("Secondary Internet", "1.1.1.1"))

    return {
        "targets": targets
    }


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

    configurations = collect_network_config()

    print("Checking network connectivity...")
    connectivity = collect_connectivity(configurations)

    for target in connectivity["targets"]:
        print(
            target["name"],
            "|", target["status"],
            "| Latency:", target["average_latency_ms"],
            "| Packet loss:", target["packet_loss_percent"], "%"
        )

    return {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "hostname": platform.node(),
        "operating_system": platform.system(),
        "interfaces": interfaces,
        "configurations": configurations,
        "traffic": traffic,
        "connectivity": connectivity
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
            print("Configurations:", len(data["configurations"]))
            print("Traffic records:", len(data["traffic"]))
            print("Connectivity targets:", len(data["connectivity"]["targets"]))

            send_telemetry(data)

        except KeyboardInterrupt:
            print("\nNetScope Agent stopped.")
            break

        except Exception as error:
            print("Monitoring error:", error)

        time.sleep(INTERVAL)


if __name__ == "__main__":
    main()

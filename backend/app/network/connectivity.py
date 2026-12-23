
import subprocess
import re


def ping_host(host):
    try:
        result = subprocess.run(
            ["ping", "-n", "4", "-w", "1500", host],
            capture_output=True,
            text=True,
            timeout=10
        )

        output = result.stdout

        # Extract successful ping response times
        times = re.findall(
            r"time[=<]\s*(\d+)\s*ms",
            output,
            re.IGNORECASE
        )

        successful = len(times)
        total = 4
        packet_loss = ((total - successful) / total) * 100

        latency = (
            sum(map(int, times)) / successful
            if successful else None
        )

        return {
            "host": host,
            "reachable": successful > 0,
            "latency_ms": round(latency, 2) if latency is not None else None,
            "packets_sent": total,
            "packets_received": successful,
            "packet_loss_percent": packet_loss
        }

    except Exception as error:
        return {
            "host": host,
            "reachable": False,
            "error": str(error)
        }


def get_connectivity():
    return {
        "gateway": ping_host("192.168.1.1"),
        "internet": ping_host("1.1.1.1"),
        "secondary_internet": ping_host("8.8.8.8")
    }

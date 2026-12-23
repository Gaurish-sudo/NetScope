
import psutil
import time

previous_stats = {}
previous_time = time.monotonic()


def get_network_traffic():

    global previous_stats, previous_time

    current_stats = psutil.net_io_counters(pernic=True)
    current_time = time.monotonic()

    elapsed = current_time - previous_time

    traffic = []

    for interface, stats in current_stats.items():

        old = previous_stats.get(interface)

        if old and elapsed > 0:
            download = (stats.bytes_recv - old[0]) / elapsed
            upload = (stats.bytes_sent - old[1]) / elapsed
        else:
            download = 0
            upload = 0

        traffic.append({
            "interface": interface,
            "download_bytes_per_sec": round(max(0, download), 2),
            "upload_bytes_per_sec": round(max(0, upload), 2),
            "total_received_bytes": stats.bytes_recv,
            "total_sent_bytes": stats.bytes_sent
        })

    previous_stats = {
        name: (stats.bytes_recv, stats.bytes_sent)
        for name, stats in current_stats.items()
    }

    previous_time = current_time

    return {
        "status": "success",
        "traffic": traffic
    }

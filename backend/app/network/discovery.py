
import psutil
import ipaddress
import subprocess
from concurrent.futures import ThreadPoolExecutor, as_completed


def get_local_network():
    addresses = psutil.net_if_addrs()
    stats = psutil.net_if_stats()

    for name, address_list in addresses.items():
        if not stats.get(name) or not stats[name].isup:
            continue

        for address in address_list:
            if address.family == 2 and address.address:
                ip = ipaddress.ip_address(address.address)

                if ip.is_private and not ip.is_loopback and not ip.is_link_local:
                    if address.netmask:
                        network = ipaddress.ip_network(
                            f"{address.address}/{address.netmask}",
                            strict=False
                        )
                        if network.prefixlen <= 24:
                            return network

    return None


def check_device(ip):
    try:
        result = subprocess.run(
            ["ping", "-n", "1", "-w", "500", str(ip)],
            capture_output=True,
            text=True,
            timeout=2
        )

        if result.returncode == 0:
            return {
                "ip_address": str(ip),
                "status": "reachable"
            }

    except Exception:
        pass

    return None


def discover_devices():
    network = get_local_network()

    if network is None:
        return {"status": "error", "message": "No suitable local network found"}

    devices = []

    with ThreadPoolExecutor(max_workers=50) as executor:
        tasks = [
            executor.submit(check_device, ip)
            for ip in network.hosts()
        ]

        for task in as_completed(tasks):
            device = task.result()
            if device:
                devices.append(device)

    return {
        "status": "success",
        "network": str(network),
        "total_devices": len(devices),
        "devices": sorted(
            devices,
            key=lambda device: ipaddress.ip_address(device["ip_address"])
        )
    }

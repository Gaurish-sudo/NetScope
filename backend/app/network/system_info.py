
import psutil
import socket


def get_network_interfaces():
    interfaces = []

    addresses = psutil.net_if_addrs()
    statistics = psutil.net_if_stats()

    for name, address_list in addresses.items():
        stats = statistics.get(name)

        ipv4_addresses = []
        mac_address = None

        for address in address_list:
            if address.family == socket.AF_INET:
                ipv4_addresses.append({
                    "ip": address.address,
                    "subnet_mask": address.netmask
                })

            elif address.family == psutil.AF_LINK:
                mac_address = address.address

        interfaces.append({
            "name": name,
            "status": "connected" if stats and stats.isup else "disconnected",
            "speed_mbps": stats.speed if stats else 0,
            "mac_address": mac_address,
            "ipv4_addresses": ipv4_addresses
        })

    return interfaces

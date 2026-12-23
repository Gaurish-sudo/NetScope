
import subprocess
import json


def get_network_config():

    command = """
    Get-NetIPConfiguration |
    Where-Object { $_.IPv4Address } |
    ForEach-Object {
        [PSCustomObject]@{
            interface = $_.InterfaceAlias
            ip_address = $_.IPv4Address.IPAddress
            gateway = if ($_.IPv4DefaultGateway) {
                $_.IPv4DefaultGateway.NextHop
            } else {
                $null
            }
            dns_servers = @($_.DNSServer.ServerAddresses)
        }
    } | ConvertTo-Json -Depth 3 -Compress
    """

    try:
        result = subprocess.run(
            ["powershell", "-NoProfile", "-Command", command],
            capture_output=True,
            text=True,
            check=True
        )

        output = json.loads(result.stdout) if result.stdout.strip() else []

        if isinstance(output, dict):
            output = [output]

        return {
            "status": "success",
            "configurations": output
        }

    except Exception as error:
        return {
            "status": "error",
            "message": str(error)
        }

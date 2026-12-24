
const API_BASE_URL = "https://netscope-backend-bxdz.onrender.com";

// Store the previous traffic sample to calculate bandwidth.
let previousTraffic = null;
let previousReceivedAt = null;
let calculatedDownload = 0;
let calculatedUpload = 0;

async function fetchCloudTelemetry() {
  const response = await fetch(
    `${API_BASE_URL}/api/agent/telemetry`,
    { cache: "no-store" }
  );

  if (!response.ok) {
    throw new Error("Failed to fetch cloud telemetry");
  }

  const result = await response.json();

  if (result.status !== "success" && result.status !== "successs") {
    throw new Error("Waiting for Windows monitoring agent");
  }

  return result;
}

// Network interfaces
export async function fetchNetworkInterfaces() {
  const result = await fetchCloudTelemetry();

  const interfaces = (result.data.interfaces || []).map(item => ({
    name: item.name,
    status: item.status,
    speed_mbps: item.speed_mbps,
    mac_address: null,
    ipv4_addresses: (item.ip_addresses || []).map(ip => ({
      ip
    }))
  }));

  return { interfaces };
}

// Cloud agent does not currently collect gateway or DNS data.
export async function fetchNetworkConfig() {
  const result = await fetchCloudTelemetry();

  console.log("Cloud network configuration:", result.data.configurations);

  return {
    configurations: result.data.configurations || []
  };
}

// Cloud agent does not currently perform ping monitoring.
export async function fetchConnectivity() {
  const result = await fetchCloudTelemetry();

  return result.data.connectivity || { targets: [] };
}

// Cloud agent does not currently perform LAN device discovery.
export async function fetchDiscoveredDevices() {
  return { devices: [] };
}

// Calculate download and upload speed from cumulative byte counters.
export async function fetchNetworkTraffic() {
  const result = await fetchCloudTelemetry();

  const traffic = result.data.traffic || [];
  const receivedAt = result.received_at;

  // Calculate new speeds only when a fresh agent sample arrives.
  if (receivedAt !== previousReceivedAt) {
    const currentTime = new Date(receivedAt).getTime();

    if (previousTraffic && previousReceivedAt) {
      const previousTime = new Date(previousReceivedAt).getTime();
      const elapsedSeconds = (currentTime - previousTime) / 1000;

      if (elapsedSeconds > 0) {
        const wifi = traffic.find(item => item.interface === "Wi-Fi");
        const oldWifi = previousTraffic.find(
          item => item.interface === "Wi-Fi"
        );

        if (wifi && oldWifi) {
          calculatedDownload = Math.max(
            0,
            (wifi.bytes_received - oldWifi.bytes_received) /
              elapsedSeconds / 1024
          );

          calculatedUpload = Math.max(
            0,
            (wifi.bytes_sent - oldWifi.bytes_sent) /
              elapsedSeconds / 1024
          );
        }
      }
    }

    previousTraffic = traffic;
    previousReceivedAt = receivedAt;
  }

  const wifi = traffic.find(item => item.interface === "Wi-Fi");

  return {
    traffic: wifi
      ? [{
          interface: "Wi-Fi",
          download_bytes_per_sec: calculatedDownload * 1024,
          upload_bytes_per_sec: calculatedUpload * 1024,
          bytes_received: wifi.bytes_received,
          bytes_sent: wifi.bytes_sent
        }]
      : []
  };
}

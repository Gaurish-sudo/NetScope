
const API_BASE_URL = "http://127.0.0.1:8000";

export async function fetchNetworkInterfaces() {
  const response = await fetch(`${API_BASE_URL}/api/network/interfaces`);

  if (!response.ok) {
    throw new Error("Failed to fetch network interfaces");
  }

  return response.json();
}

export async function fetchNetworkConfig() {
  const response = await fetch(`${API_BASE_URL}/api/network/config`);

  if (!response.ok) {
    throw new Error("Failed to fetch network configuration");
  }

  return response.json();
}

export async function fetchConnectivity() {
  const response = await fetch(`${API_BASE_URL}/api/monitor/connectivity`);

  if (!response.ok) {
    throw new Error("Failed to fetch connectivity");
  }

  return response.json();
}

export async function fetchDiscoveredDevices() {
  const response = await fetch(`${API_BASE_URL}/api/network/discovery`);

  if (!response.ok) {
    throw new Error("Failed to discover devices");
  }

  return response.json();
}


export async function fetchNetworkTraffic() {
  const response = await fetch(`${API_BASE_URL}/api/monitor/traffic`);

  if (!response.ok) {
    throw new Error("Failed to fetch network traffic");
  }

  return response.json();
}


import { useEffect, useState } from "react";

import {
  fetchNetworkInterfaces,
  fetchNetworkConfig,
  fetchConnectivity,
  fetchDiscoveredDevices,
  fetchNetworkTraffic
} from "./api";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from "recharts";

import "./App.css";

function App() {
  const [interfaces, setInterfaces] = useState([]);
  const [config, setConfig] = useState([]);
  const [connectivity, setConnectivity] = useState(null);
  const [devices, setDevices] = useState([]);
  const [traffic, setTraffic] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [activePage, setActivePage] = useState("overview");

  // Load dashboard data
  async function loadDashboard() {
    try {
      setError("");

      const [network, settings, connection, discovery] =
        await Promise.all([
          fetchNetworkInterfaces(),
          fetchNetworkConfig(),
          fetchConnectivity(),
          fetchDiscoveredDevices()
        ]);

      setInterfaces(network.interfaces || []);
      setConfig(settings.configurations || []);
      setConnectivity(connection);
      setDevices(discovery.devices || []);
    } catch (err) {
      setError(err.message || "Unable to load dashboard data.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  // Refresh dashboard
  function handleRefresh() {
    setRefreshing(true);
    loadDashboard();
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  // Live traffic monitoring
  useEffect(() => {
    let active = true;

    async function updateTraffic() {
      try {
        const data = await fetchNetworkTraffic();

        if (!active) return;

        const trafficList = data.traffic || [];

        const wifi = trafficList.find(
          item => item.interface === "Wi-Fi"
        );

        const selected = wifi || trafficList[0];

        if (selected) {
          setTraffic(selected);

          const newPoint = {
            time: new Date().toLocaleTimeString(),
            download: Number(
              (selected.download_bytes_per_sec / 1024).toFixed(2)
            ),
            upload: Number(
              (selected.upload_bytes_per_sec / 1024).toFixed(2)
            )
          };

          setHistory(previous => [...previous, newPoint].slice(-30));
        }
      } catch (err) {
        console.error("Traffic monitoring error:", err);
      }
    }

    updateTraffic();

    const interval = setInterval(updateTraffic, 2000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  // Active network interfaces
  const activeInterfaces = interfaces.filter(
    item =>
      item.status?.toLowerCase() === "connected" &&
      item.ipv4_addresses?.some(
        ip => ip.ip !== "127.0.0.1"
      )
  );

  const primaryInterface = activeInterfaces[0];

  const primaryIp =
    primaryInterface?.ipv4_addresses?.find(
      ip => ip.ip !== "127.0.0.1"
    )?.ip || "Not available";

  // Normalize network configuration data
  const normalizedConfig = (Array.isArray(config) ? config : []).map(item => ({
    ...item,
    interface: item.interface || item.name || "Unknown Interface",
    gateway:
      item.gateway ||
      item.default_gateway ||
      item.gateway_ip ||
      "",
    ip_address:
      item.ip_address ||
      item.ip ||
      "",
    dns_servers:
      item.dns_servers ||
      item.dns ||
      []
  }));

  // Prefer the active interface's gateway.
  // If unavailable, use another configuration containing a gateway.
  const matchingGateway = normalizedConfig.filter(
    item =>
      item.interface === primaryInterface?.name &&
      item.gateway
  );

  const gatewayConfig =
    matchingGateway.length > 0
      ? matchingGateway
      : normalizedConfig.filter(item => item.gateway);

  // Connectivity information
  const connectivityItems = connectivity?.targets || [];

  const connectedCount = connectivityItems.filter(
    item => item.status === "connected"
  ).length;

  const averageLatency = connectivityItems
    .filter(
      item =>
        item.status === "connected" &&
        item.average_latency_ms != null
    )
    .map(item => Number(item.average_latency_ms));

  const latency =
    averageLatency.length > 0
      ? (
          averageLatency.reduce((a, b) => a + b, 0) /
          averageLatency.length
        ).toFixed(1)
      : "—";

  // Traffic values
  const download = traffic
    ? (traffic.download_bytes_per_sec / 1024).toFixed(2)
    : "0.00";

  const upload = traffic
    ? (traffic.upload_bytes_per_sec / 1024).toFixed(2)
    : "0.00";

  // Sidebar navigation
  const navigation = [
    { id: "overview", icon: "◫", label: "Overview" },
    { id: "network", icon: "⌘", label: "Network" },
    { id: "connectivity", icon: "◎", label: "Connectivity" },
    { id: "traffic", icon: "⌁", label: "Traffic Monitor" },
    { id: "devices", icon: "▦", label: "Devices" }
  ];

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="loading-logo">N</div>
        <h2>NetScope</h2>
        <p>Initializing network intelligence...</p>
        <div className="loading-bar"><span /></div>
      </div>
    );
  }

  return (
    <div className="app-shell">

      {/* Sidebar */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">N</div>
          <div>
            <h2>NetScope</h2>
            <span>NETWORK INTELLIGENCE</span>
          </div>
        </div>

        <div className="sidebar-label">WORKSPACE</div>

        <nav className="navigation">
          {navigation.map(item => (
            <button
              key={item.id}
              className={`nav-item ${
                activePage === item.id ? "active" : ""
              }`}
              onClick={() => {
                setActivePage(item.id);

                document.getElementById(item.id)?.scrollIntoView({
                  behavior: "smooth",
                  block: "start"
                });
              }}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="system-status">
            <span className="status-dot" />
            <div>
              <strong>System Online</strong>
              <small>Monitoring active</small>
            </div>
          </div>

          <div className="sidebar-version">NetScope v1.0.0</div>
        </div>
      </aside>

      {/* Main Dashboard */}
      <main className="main-content">

        {/* Header */}
        <header className="topbar">
          <div>
            <div className="breadcrumb">
              WORKSPACE / <span>DASHBOARD</span>
            </div>

            <h1>Network Overview</h1>

            <p className="topbar-subtitle">
              Monitor, analyze and troubleshoot your network.
            </p>
          </div>

          <button
            className="refresh-button"
            onClick={handleRefresh}
            disabled={refreshing}
          >
            <span
              className={
                refreshing
                  ? "refresh-icon spinning"
                  : "refresh-icon"
              }
            >
              ↻
            </span>

            {refreshing ? "Refreshing..." : "Refresh Data"}
          </button>
        </header>

        {/* Error Message */}
        {error && (
          <div className="error-banner">
            <span>⚠</span>

            <div>
              <strong>Unable to refresh some network data</strong>
              <p>{error}</p>
            </div>

            <button onClick={handleRefresh}>Retry</button>
          </div>
        )}

        {/* System Overview */}
        <section id="overview" className="dashboard-section">

          <div className="section-heading">
            <div>
              <h2>System Overview</h2>
              <p>Your network at a glance</p>
            </div>

            <span className="live-label">
              <span /> LIVE MONITORING
            </span>
          </div>

          <div className="stats-grid">

            <div className="stat-card">
              <div className="stat-top">
                <span>NETWORK STATUS</span>
                <span className="stat-icon blue">⌁</span>
              </div>

              <h3 className="stat-value">
                {primaryInterface ? "Connected" : "Disconnected"}
              </h3>

              <div className="stat-foot">
                <span className={primaryInterface ? "text-green" : "text-red"}>
                  ● {primaryInterface ? "Interface active" : "No active interface"}
                </span>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-top">
                <span>AVERAGE LATENCY</span>
                <span className="stat-icon purple">◷</span>
              </div>

              <h3 className="stat-value">
                {latency}<small> ms</small>
              </h3>

              <div className="stat-foot">
                Across reachable targets
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-top">
                <span>DOWNLOAD SPEED</span>
                <span className="stat-icon cyan">↓</span>
              </div>

              <h3 className="stat-value">
                {download}<small> KB/s</small>
              </h3>

              <div className="stat-foot">
                Current incoming traffic
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-top">
                <span>UPLOAD SPEED</span>
                <span className="stat-icon green">↑</span>
              </div>

              <h3 className="stat-value">
                {upload}<small> KB/s</small>
              </h3>

              <div className="stat-foot">
                Current outgoing traffic
              </div>
            </div>

          </div>

          {/* Overview Cards */}
          <div className="overview-grid">

            <div className="panel primary-network">
              <div className="panel-heading">
                <div>
                  <h3>Primary Network</h3>
                  <p>Your active network interface</p>
                </div>

                <span className="connected-badge">
                  <span />
                  {primaryInterface ? "CONNECTED" : "OFFLINE"}
                </span>
              </div>

              {primaryInterface ? (
                <>
                  <div className="network-identity">
                    <div className="wifi-icon">⌁</div>

                    <div>
                      <h2>{primaryInterface.name}</h2>
                      <p>{primaryIp}</p>
                    </div>
                  </div>

                  <div className="network-details">
                    <div>
                      <span>Interface Speed</span>
                      <strong>
                        {primaryInterface.speed_mbps || 0} Mbps
                      </strong>
                    </div>

                    <div>
                      <span>MAC Address</span>
                      <strong>
                        {primaryInterface.mac_address || "N/A"}
                      </strong>
                    </div>

                    <div>
                      <span>Gateway</span>
                      <strong>
                        {gatewayConfig[0]?.gateway || "N/A"}
                      </strong>
                    </div>
                  </div>
                </>
              ) : (
                <p className="empty-state">
                  No active network interface found.
                </p>
              )}
            </div>

            <div className="panel connectivity-summary">
              <div className="panel-heading">
                <div>
                  <h3>Connectivity Health</h3>
                  <p>Network reachability checks</p>
                </div>

                <span className="health-icon">◎</span>
              </div>

              <div className="health-number">
                {connectedCount}
                <span> / {connectivityItems.length}</span>
              </div>

              <p className="health-description">
                Reachable network targets
              </p>

              <div className="health-track">
                <div
                  style={{
                    width: `${
                      connectivityItems.length
                        ? (connectedCount / connectivityItems.length) * 100
                        : 0
                    }%`
                  }}
                />
              </div>

              <div className="health-footer">
                <span className="text-green">
                  ● {connectedCount} Reachable
                </span>

                <span className="text-red">
                  ● {connectivityItems.length - connectedCount} Unreachable
                </span>
              </div>
            </div>

          </div>
        </section>

        {/* Network Interfaces */}
        <section id="network" className="dashboard-section">

          <div className="section-heading">
            <div>
              <h2>Network Interfaces</h2>
              <p>Active adapters and configuration details</p>
            </div>

            <span className="count-badge">
              {interfaces.length} Interfaces
            </span>
          </div>

          <div className="panel table-panel">
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>INTERFACE</th>
                    <th>IP ADDRESS</th>
                    <th>SPEED</th>
                    <th>MAC ADDRESS</th>
                    <th>STATUS</th>
                  </tr>
                </thead>

                <tbody>
                  {interfaces.map((item, index) => (
                    <tr key={`${item.name}-${index}`}>
                      <td>
                        <div className="interface-name">
                          <span className="interface-symbol">⌁</span>
                          <strong>{item.name}</strong>
                        </div>
                      </td>

                      <td>
                        {item.ipv4_addresses
                          ?.filter(ip => ip.ip !== "127.0.0.1")
                          .map(ip => ip.ip)
                          .join(", ") || "—"}
                      </td>

                      <td>{item.speed_mbps || 0} Mbps</td>
                      <td>{item.mac_address || "—"}</td>

                      <td>
                        <span
                          className={`status-pill ${
                            item.status?.toLowerCase() === "connected"
                              ? "success"
                              : "muted"
                          }`}
                        >
                          <span /> {item.status}
                        </span>
                      </td>
                    </tr>
                  ))}

                  {interfaces.length === 0 && (
                    <tr>
                      <td colSpan="5" className="empty-state">
                        No interfaces found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Network Configuration */}
          <div className="section-heading config-heading">
            <div>
              <h2>Network Configuration</h2>
              <p>Gateway and DNS information</p>
            </div>
          </div>

          <div className="config-grid">
            {gatewayConfig.map((item, index) => (
              <div
                className="panel config-card"
                key={`${item.interface}-${index}`}
              >
                <div className="config-card-heading">
                  <span className="config-icon">⌘</span>
                  <strong>{item.interface}</strong>
                </div>

                <div className="config-row">
                  <span>IP Address</span>
                  <strong>{item.ip_address || "N/A"}</strong>
                </div>

                <div className="config-row">
                  <span>Gateway</span>
                  <strong>{item.gateway}</strong>
                </div>

                <div className="config-row">
                  <span>DNS Servers</span>
                  <strong>
                    {item.dns_servers?.length
                      ? item.dns_servers.join(", ")
                      : "N/A"}
                  </strong>
                </div>
              </div>
            ))}

            {gatewayConfig.length === 0 && (
              <div className="panel empty-state">
                No gateway configuration found.
              </div>
            )}
          </div>

        </section>

        {/* Connectivity Monitor */}
        <section id="connectivity" className="dashboard-section">

          <div className="section-heading">
            <div>
              <h2>Connectivity Monitor</h2>
              <p>Latency and packet loss across network targets</p>
            </div>

            <span className="count-badge">
              {connectivityItems.length} Targets
            </span>
          </div>

          <div className="connectivity-grid">
            {connectivityItems.map((item, index) => (
              <div
                className="panel connectivity-card"
                key={`${item.name}-${index}`}
              >
                <div className="connectivity-card-top">
                  <span className="target-icon">◎</span>

                  <span
                    className={`status-pill ${
                      item.status === "connected"
                        ? "success"
                        : "danger"
                    }`}
                  >
                    <span />
                    {item.status === "connected"
                      ? "Reachable"
                      : "Unreachable"}
                  </span>
                </div>

                <h3>{item.name}</h3>

                <p className="target-address">
                  {item.address}
                </p>

                <div className="connectivity-metrics">
                  <div>
                    <span>Latency</span>
                    <strong>
                      {item.average_latency_ms ?? "—"}
                      <small> ms</small>
                    </strong>
                  </div>

                  <div>
                    <span>Packet Loss</span>
                    <strong>
                      {item.packet_loss_percent ?? "—"}
                      <small>%</small>
                    </strong>
                  </div>
                </div>
              </div>
            ))}

            {connectivityItems.length === 0 && (
              <div className="panel empty-state">
                Connectivity information unavailable.
              </div>
            )}
          </div>

        </section>

        {/* Traffic Monitor */}
        <section id="traffic" className="dashboard-section">

          <div className="section-heading">
            <div>
              <h2>Traffic Monitor</h2>
              <p>Live network bandwidth activity</p>
            </div>

            <span className="live-label">
              <span /> UPDATING EVERY 2 SEC
            </span>
          </div>

          <div className="traffic-stats">

            <div className="panel traffic-card">
              <div className="traffic-card-heading">
                <span className="traffic-arrow download-arrow">↓</span>
                <span>DOWNLOAD SPEED</span>
              </div>

              <h2>{download}<small> KB/s</small></h2>
              <p>Incoming network traffic</p>
            </div>

            <div className="panel traffic-card">
              <div className="traffic-card-heading">
                <span className="traffic-arrow upload-arrow">↑</span>
                <span>UPLOAD SPEED</span>
              </div>

              <h2>{upload}<small> KB/s</small></h2>
              <p>Outgoing network traffic</p>
            </div>

          </div>

          <div className="panel chart-panel">
            <div className="panel-heading chart-heading">
              <div>
                <h3>Network Traffic History</h3>
                <p>
                  Download and upload speed over the last 60 seconds
                </p>
              </div>

              <span className="chart-unit">KB/s</span>
            </div>

            {history.length === 0 ? (
              <div className="chart-empty">
                Collecting network traffic data...
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={310}>
                <LineChart
                  data={history}
                  margin={{
                    top: 12,
                    right: 12,
                    left: 0,
                    bottom: 4
                  }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#26364b"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="time"
                    stroke="#74859c"
                    tick={{ fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />

                  <YAxis
                    stroke="#74859c"
                    tick={{ fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    width={55}
                  />

                  <Tooltip
                    contentStyle={{
                      background: "#111d30",
                      border: "1px solid #293b54",
                      borderRadius: "10px",
                      color: "#e7edf7"
                    }}
                  />

                  <Legend />

                  <Line
                    type="monotone"
                    dataKey="download"
                    name="Download"
                    stroke="#38bdf8"
                    strokeWidth={2.5}
                    dot={false}
                    isAnimationActive={false}
                  />

                  <Line
                    type="monotone"
                    dataKey="upload"
                    name="Upload"
                    stroke="#34d399"
                    strokeWidth={2.5}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>

        </section>

        {/* Discovered Devices */}
        <section id="devices" className="dashboard-section">

          <div className="section-heading">
            <div>
              <h2>Discovered Devices</h2>
              <p>Devices responding on your local network</p>
            </div>

            <span className="count-badge">
              {devices.length} Devices Found
            </span>
          </div>

          <div className="panel table-panel">
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>DEVICE</th>
                    <th>IP ADDRESS</th>
                    <th>STATUS</th>
                    <th>TYPE</th>
                  </tr>
                </thead>

                <tbody>
                  {devices.map((device, index) => (
                    <tr key={`${device.ip_address}-${index}`}>
                      <td>
                        <div className="interface-name">
                          <span className="device-symbol">▦</span>
                          <strong>
                            Network Device {index + 1}
                          </strong>
                        </div>
                      </td>

                      <td>{device.ip_address || "N/A"}</td>

                      <td>
                        <span className="status-pill success">
                          <span />
                          {device.status || "Reachable"}
                        </span>
                      </td>

                      <td>Local Network</td>
                    </tr>
                  ))}

                  {devices.length === 0 && (
                    <tr>
                      <td colSpan="4" className="empty-state">
                        No responding devices discovered.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="device-note">
              Device discovery lists hosts that respond to network probes.
              It may not detect devices that block them.
            </div>
          </div>

        </section>

        {/* Footer */}
        <footer className="dashboard-footer">
          <span>
            <strong>NetScope</strong> — Network Troubleshooting & Intelligence Platform
          </span>

          <span>
            Built for network visibility and diagnostics
          </span>
        </footer>

      </main>
    </div>
  );
}

export default App;

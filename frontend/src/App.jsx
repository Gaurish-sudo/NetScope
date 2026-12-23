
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

function App() {
  const [interfaces, setInterfaces] = useState([]);
  const [config, setConfig] = useState([]);
  const [connectivity, setConnectivity] = useState(null);
  const [devices, setDevices] = useState([]);
  const [traffic, setTraffic] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Initial dashboard loading
  useEffect(() => {
    loadDashboard();
  }, []);

  // Live traffic monitoring and graph history
  useEffect(() => {
    let active = true;

    const updateTraffic = async () => {
      try {
        const data = await fetchNetworkTraffic();

        if (!active) return;

        const wifi = data.traffic.find(
          item => item.interface === "Wi-Fi"
        );

        if (wifi) {
          setTraffic(wifi);

          const newPoint = {
            time: new Date().toLocaleTimeString(),
            download: Number(
              (wifi.download_bytes_per_sec / 1024).toFixed(2)
            ),
            upload: Number(
              (wifi.upload_bytes_per_sec / 1024).toFixed(2)
            )
          };

          setHistory(previous => [
            ...previous,
            newPoint
          ].slice(-30));
        }
      } catch (err) {
        console.error("Traffic monitoring error:", err);
      }
    };

    updateTraffic();

    const interval = setInterval(updateTraffic, 2000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  if (loading) {
    return (
      <h2 style={{ padding: 30 }}>
        Loading NetScope...
      </h2>
    );
  }

  return (
    <div style={mainStyle}>

      {/* Header */}
      <h1 style={{ color: "#38bdf8" }}>
        NetScope
      </h1>

      <p>
        Network Troubleshooting & Intelligence Platform
      </p>

      <button onClick={loadDashboard} style={buttonStyle}>
        Refresh Data
      </button>

      {error && (
        <p style={{ color: "#f87171" }}>
          Error: {error}
        </p>
      )}

      {/* Network Interfaces */}
      <h2>Network Interfaces</h2>

      <div style={gridStyle}>
        {interfaces
          .filter(item =>
            item.status === "connected" &&
            item.ipv4_addresses?.some(
              ip => ip.ip !== "127.0.0.1"
            )
          )
          .map((item, index) => (
            <div style={cardStyle} key={index}>
              <h3>{item.name}</h3>
              <p>Status: {item.status}</p>
              <p>Speed: {item.speed_mbps} Mbps</p>
              <p>MAC: {item.mac_address || "N/A"}</p>

              {item.ipv4_addresses?.map((ip, i) => (
                <p key={i}>IP: {ip.ip}</p>
              ))}
            </div>
          ))}
      </div>

      {/* Network Configuration */}
      <h2>Network Configuration</h2>

      <div style={gridStyle}>
        {config
          .filter(item => item.gateway)
          .map((item, index) => (
            <div style={cardStyle} key={index}>
              <h3>{item.interface}</h3>
              <p>IP: {item.ip_address}</p>
              <p>Gateway: {item.gateway}</p>
              <p>
                DNS: {item.dns_servers?.join(", ") || "N/A"}
              </p>
            </div>
          ))}
      </div>

      {/* Connectivity Monitor */}
      <h2>Connectivity Monitor</h2>

      <div style={gridStyle}>
        {connectivity &&
          Object.entries(connectivity).map(([name, data]) => (
            <div style={cardStyle} key={name}>
              <h3>
                {name.replaceAll("_", " ").toUpperCase()}
              </h3>

              <p>
                Status: {data.reachable ? "Reachable" : "Unreachable"}
              </p>

              <p>
                Latency: {data.latency_ms ?? "N/A"} ms
              </p>

              <p>
                Packet Loss: {data.packet_loss_percent ?? "N/A"}%
              </p>
            </div>
          ))}
      </div>

      {/* Live Network Traffic */}
      <h2>Live Network Traffic</h2>

      <div style={gridStyle}>
        <div style={cardStyle}>
          <h3>↓ Download Speed</h3>

          <h2 style={{ color: "#38bdf8" }}>
            {traffic
              ? (traffic.download_bytes_per_sec / 1024).toFixed(2)
              : "0.00"} KB/s
          </h2>
        </div>

        <div style={cardStyle}>
          <h3>↑ Upload Speed</h3>

          <h2 style={{ color: "#4ade80" }}>
            {traffic
              ? (traffic.upload_bytes_per_sec / 1024).toFixed(2)
              : "0.00"} KB/s
          </h2>
        </div>
      </div>

      {/* Network Traffic History */}
      <h2>Network Traffic History</h2>

      <div style={chartCardStyle}>
        <p style={{ color: "#94a3b8" }}>
          Download and upload speed over the last 60 seconds
        </p>

        {history.length === 0 ? (
          <p>Collecting network traffic data...</p>
        ) : (
          <ResponsiveContainer width="100%" height={320}>
            <LineChart data={history}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#334155"
              />

              <XAxis
                dataKey="time"
                stroke="#94a3b8"
                tick={{ fontSize: 11 }}
              />

              <YAxis
                stroke="#94a3b8"
                label={{
                  value: "KB/s",
                  angle: -90,
                  position: "insideLeft",
                  fill: "#94a3b8"
                }}
              />

              <Tooltip
                contentStyle={{
                  background: "#172033",
                  border: "1px solid #334155",
                  borderRadius: "8px",
                  color: "#ffffff"
                }}
              />

              <Legend />

              <Line
                type="monotone"
                dataKey="download"
                name="Download"
                stroke="#38bdf8"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />

              <Line
                type="monotone"
                dataKey="upload"
                name="Upload"
                stroke="#4ade80"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Discovered Devices */}
      <h2>Discovered Devices</h2>

      <div style={cardStyle}>
        <h3>
          Total Reachable Devices: {devices.length}
        </h3>

        {devices.map((device, index) => (
          <p key={index}>
            {device.ip_address} — {device.status}
          </p>
        ))}
      </div>

      <p style={{
        color: "#64748b",
        textAlign: "center",
        marginTop: "40px"
      }}>
        NetScope | Network Intelligence Platform
      </p>

    </div>
  );
}

// Dashboard Styles

const mainStyle = {
  minHeight: "100vh",
  background: "#0b1120",
  color: "#e5e7eb",
  padding: "30px",
  fontFamily: "Arial"
};

const gridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
  gap: "16px",
  marginBottom: "25px"
};

const cardStyle = {
  background: "#172033",
  padding: "20px",
  borderRadius: "10px",
  border: "1px solid #263449",
  overflowWrap: "anywhere"
};

const chartCardStyle = {
  background: "#172033",
  padding: "20px",
  borderRadius: "10px",
  border: "1px solid #263449",
  marginBottom: "25px"
};

const buttonStyle = {
  padding: "10px 18px",
  background: "#0284c7",
  color: "white",
  border: "none",
  borderRadius: "6px",
  cursor: "pointer",
  marginBottom: "20px"
};

export default App;

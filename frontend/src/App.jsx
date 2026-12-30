import { useEffect, useMemo, useState } from "react";
import {
  fetchNetworkInterfaces, fetchNetworkConfig, fetchConnectivity,
  fetchDiscoveredDevices, fetchNetworkTraffic,
} from "./api";
import {
  Area, AreaChart, CartesianGrid, Legend, Line, LineChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import "./App.css";

const nav = [
  ["overview", "◫", "Overview"], ["network", "⌁", "Network"],
  ["connectivity", "◎", "Diagnostics"], ["traffic", "⌇", "Traffic"],
  ["devices", "▦", "Devices"],
];
const fmt = (v, d = 1) => Number.isFinite(Number(v)) ? Number(v).toFixed(d) : "—";

function Pill({ good, children }) {
  return <span className={`pill ${good ? "good" : "bad"}`}><i />{children}</span>;
}
function Heading({ tag, title, detail, right }) {
  return <div className="section-head"><div><span className="overline">{tag}</span><h2>{title}</h2>{detail && <p>{detail}</p>}</div>{right}</div>;
}
function Kpi({ label, value, unit, icon, tone, foot }) {
  return <article className={`kpi kpi-${tone}`}><div className="kpi-top"><span>{label}</span><b>{icon}</b></div><div className="kpi-value">{value}<small>{unit}</small></div><p><i />{foot}</p></article>;
}
function Topology({ connected, gateway, ip }) {
  return <div className="topology">
    <div className="topology-grid" />
    <div className="topology-caption"><span className="live-dot" /> LIVE NETWORK MAP <span>LOCAL DEVICE VIEW</span></div>
    <svg className="topology-lines" viewBox="0 0 700 230" preserveAspectRatio="none" aria-hidden="true">
      <path d="M135 112 H300 Q330 112 350 112 H565" />
      <path d="M350 112 V45" />
      <path d="M350 112 V188" />
      <circle cx="135" cy="112" r="4" /><circle cx="350" cy="112" r="4" /><circle cx="565" cy="112" r="4" />
    </svg>
    <div className="topology-nodes">
      <div className={`topo-node device-node ${connected ? "node-online" : "node-offline"}`}><span className="node-icon">▣</span><strong>This device</strong><small>{ip}</small><em>{connected ? "ONLINE" : "OFFLINE"}</em></div>
      <div className="topo-node router-node"><span className="node-icon">⌁</span><strong>Gateway</strong><small>{gateway || "Not detected"}</small><em>NETWORK EDGE</em></div>
      <div className="topo-node internet-node"><span className="node-icon">◎</span><strong>Internet</strong><small>External reachability</small><em>{connected ? "MONITORED" : "CHECK LINK"}</em></div>
      <div className="topo-node cloud-node"><span className="node-icon">☁</span><strong>Cloud agent</strong><small>Telemetry endpoint</small><em>REMOTE SERVICE</em></div>
    </div>
    <div className="topology-foot"><span><i className="key-online" /> Connected path</span><span><i className="key-cloud" /> Cloud service</span><span>Topology is a logical view of this device's monitored connection</span></div>
  </div>;
}

export default function App() {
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
  const [lastUpdated, setLastUpdated] = useState(null);

  async function loadDashboard() {
    try {
      setError("");
      const [network, settings, connection, discovery] = await Promise.all([
        fetchNetworkInterfaces(), fetchNetworkConfig(), fetchConnectivity(), fetchDiscoveredDevices(),
      ]);
      setInterfaces(network.interfaces || []);
      setConfig(settings.configurations || []);
      setConnectivity(connection);
      setDevices(discovery.devices || []);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err.message || "Unable to load dashboard data.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }
  function handleRefresh() { setRefreshing(true); loadDashboard(); }

  useEffect(() => { loadDashboard(); }, []);

  useEffect(() => {
    let active = true;
    async function updateTraffic() {
      try {
        const data = await fetchNetworkTraffic();
        if (!active) return;
        const list = data.traffic || [];
        const selected = list.find(x => x.interface === "Wi-Fi") || list[0];
        if (selected) {
          setTraffic(selected);
          setHistory(prev => [...prev, {
            time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
            download: Number((selected.download_bytes_per_sec / 1024).toFixed(2)),
            upload: Number((selected.upload_bytes_per_sec / 1024).toFixed(2)),
          }].slice(-30));
        }
      } catch (err) { console.error("Traffic monitoring error:", err); }
    }
    updateTraffic();
    const timer = setInterval(updateTraffic, 2000);
    return () => { active = false; clearInterval(timer); };
  }, []);

  const activeInterfaces = useMemo(() => interfaces.filter(item =>
    item.status?.toLowerCase() === "connected" &&
    item.ipv4_addresses?.some(ip => ip.ip !== "127.0.0.1")
  ), [interfaces]);
  const primary = activeInterfaces[0];
  const primaryIp = primary?.ipv4_addresses?.find(ip => ip.ip !== "127.0.0.1")?.ip || "Not available";
  const normalizedConfig = (Array.isArray(config) ? config : []).map(item => ({
    ...item, interface: item.interface || item.name || "Unknown Interface",
    gateway: item.gateway || item.default_gateway || item.gateway_ip || "",
    ip_address: item.ip_address || item.ip || "",
    dns_servers: item.dns_servers || item.dns || [],
  }));
  const matching = normalizedConfig.filter(x => x.interface === primary?.name && x.gateway);
  const gatewayConfig = matching.length ? matching : normalizedConfig.filter(x => x.gateway);
  const gateway = gatewayConfig[0]?.gateway || "";
  const targets = connectivity?.targets || [];
  const reachable = targets.filter(x => x.status === "connected").length;
  const unreachable = Math.max(0, targets.length - reachable);
  const latencies = targets.filter(x => x.status === "connected" && x.average_latency_ms != null).map(x => Number(x.average_latency_ms)).filter(Number.isFinite);
  const latency = latencies.length ? (latencies.reduce((a,b) => a+b,0) / latencies.length).toFixed(1) : "—";
  const download = traffic ? (Number(traffic.download_bytes_per_sec || 0) / 1024).toFixed(2) : "0.00";
  const upload = traffic ? (Number(traffic.upload_bytes_per_sec || 0) / 1024).toFixed(2) : "0.00";
  const health = targets.length ? Math.round(reachable / targets.length * 100) : 0;
  const healthy = Boolean(primary) && targets.length > 0 && reachable === targets.length;

  function goTo(id) {
    setActivePage(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  if (loading) return <div className="boot-screen"><div className="boot-logo">N<span>.</span></div><p>NETSCOPE / INITIALIZING</p><h2>Mapping your network.</h2><div className="boot-loader"><i /></div></div>;

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-symbol">N<span>.</span></div><div><strong>netscope</strong><small>NETWORK INTELLIGENCE</small></div></div>
      <div className="side-label">MONITORING</div>
      <nav>{nav.map(([id, icon, label]) => <button key={id} className={activePage === id ? "nav-link selected" : "nav-link"} onClick={() => goTo(id)}><span>{icon}</span>{label}<b>{activePage === id ? "—" : ""}</b></button>)}</nav>
      <div className="side-spacer" />
      <div className="agent-status"><div className="agent-status-head"><i className="live-dot" /> AGENT STATUS <b>ACTIVE</b></div><strong>Local monitoring agent</strong><p>Collecting telemetry from this device.</p><div className="agent-meter"><i /></div><small>Sampling interval <b>2 seconds</b></small></div>
      <div className="side-bottom"><span>NETSCOPE <b>v1.0.0</b></span><span>● Secure session</span></div>
    </aside>

    <main className="main">
      <header className="header">
        <div><div className="crumb">MONITORING <span>/</span> LIVE WORKSPACE</div><h1>Network command centre</h1><p>Operational visibility across your local network and connection health.</p></div>
        <div className="header-actions"><div className="stream-state"><i className="live-dot" /><span>LIVE STREAM</span><small>2s interval</small></div><button className="refresh" onClick={handleRefresh} disabled={refreshing}><span className={refreshing ? "rotate" : ""}>↻</span>{refreshing ? "Syncing" : "Sync now"}</button><div className="profile-chip">NS</div></div>
      </header>

      {error && <div className="error-banner"><b>!</b><div><strong>Data refresh issue</strong><p>{error}</p></div><button onClick={handleRefresh}>Retry</button></div>}

      <section id="overview" className="section overview">
        <div className="overview-intro"><div><span className="overline">SYSTEM OVERVIEW <i className="live-dot" /></span><h2>See what's happening<br/><em>under the hood.</em></h2><p>A real-time operational view of your device, network path and traffic behaviour.</p></div>
          <div className={`health-widget ${healthy ? "is-healthy" : "needs-attention"}`}><div className="health-ring" style={{ "--health": `${health * 3.6}deg` }}><div><strong>{health}<small>%</small></strong><span>NETWORK HEALTH</span></div></div><div className="health-widget-copy"><b>{healthy ? "All systems operational" : "Attention required"}</b><small>{reachable} of {targets.length} targets reachable</small></div></div>
        </div>

        <div className="overview-grid">
          <div className="topology-card"><div className="card-heading"><div><span className="overline">NETWORK TOPOLOGY</span><h3>Connection map</h3></div><span className="map-tag"><i className="live-dot" /> LIVE VIEW</span></div><Topology connected={Boolean(primary)} gateway={gateway} ip={primaryIp}/></div>
          <div className="primary-card"><div className="primary-card-head"><span className="overline">PRIMARY INTERFACE</span><span className="signal-mark">⌁</span></div><div className="primary-status"><span className={`big-status-dot ${primary ? "" : "off"}`} /><span>{primary ? "Connected" : "No active link"}</span></div><h3>{primary?.name || "Network unavailable"}</h3><div className="ip-block"><small>LOCAL IPV4 ADDRESS</small><strong>{primaryIp}</strong></div><div className="primary-details"><div><small>GATEWAY</small><b>{gateway || "—"}</b></div><div><small>LINK SPEED</small><b>{primary?.speed_mbps || 0} Mbps</b></div><div><small>MAC ADDRESS</small><b>{primary?.mac_address || "—"}</b></div></div></div>
        </div>

        <div className="kpi-grid">
          <Kpi label="CONNECTION" value={primary ? "Online" : "Offline"} unit="" icon="⌁" tone="blue" foot={primary ? primary.name : "No active interface"}/>
          <Kpi label="AVG. LATENCY" value={latency} unit="ms" icon="◷" tone="violet" foot="Across reachable targets"/>
          <Kpi label="DOWNLOAD" value={download} unit="KB/s" icon="↓" tone="cyan" foot="Incoming throughput"/>
          <Kpi label="UPLOAD" value={upload} unit="KB/s" icon="↑" tone="green" foot="Outgoing throughput"/>
        </div>
        <div className="overview-lower">
          <article className="panel reliability-panel"><div className="card-heading"><div><span className="overline">REACHABILITY</span><h3>Connection reliability</h3></div><span className="panel-glyph">◎</span></div><div className="reliability-numbers"><strong>{reachable}<small>/{targets.length}</small></strong><span>monitored endpoints reachable</span></div><div className="reliability-track"><i style={{width: `${health}%`}}/></div><div className="reliability-foot"><span><i className="key-online"/> {reachable} reachable</span><span><i className="key-offline"/> {unreachable} unreachable</span></div></article>
          <article className="panel mini-traffic"><div className="card-heading"><div><span className="overline">BANDWIDTH</span><h3>Live throughput</h3></div><span className="map-tag"><i className="live-dot"/> STREAMING</span></div><div className="mini-numbers"><div><small>↓ DOWNLOAD</small><b>{download}<em> KB/s</em></b></div><div><small>↑ UPLOAD</small><b>{upload}<em> KB/s</em></b></div></div><div className="mini-chart">{history.length > 1 ? <ResponsiveContainer width="100%" height={100}><AreaChart data={history}><defs><linearGradient id="dFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#38c5ef" stopOpacity=".35"/><stop offset="100%" stopColor="#38c5ef" stopOpacity="0"/></linearGradient><linearGradient id="uFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#53d6a3" stopOpacity=".25"/><stop offset="100%" stopColor="#53d6a3" stopOpacity="0"/></linearGradient></defs><Area dataKey="download" stroke="#38c5ef" fill="url(#dFill)" strokeWidth={2} isAnimationActive={false}/><Area dataKey="upload" stroke="#53d6a3" fill="url(#uFill)" strokeWidth={2} isAnimationActive={false}/></AreaChart></ResponsiveContainer> : <div className="chart-placeholder">Waiting for traffic samples…</div>}</div></article>
        </div>
      </section>

      <section id="network" className="section"><Heading tag="01 / NETWORK LAYER" title="Interface inventory" detail="Adapters, assigned addresses and routing configuration." right={<span className="section-count">{interfaces.length} ADAPTERS DETECTED</span>}/><div className="panel table-panel"><div className="table-title"><div><h3>Network interfaces</h3><p>Hardware and virtual adapters detected on this device</p></div><span>INTERFACE REGISTRY</span></div><div className="table-wrap"><table><thead><tr><th>INTERFACE</th><th>IPV4 ADDRESS</th><th>LINK SPEED</th><th>MAC ADDRESS</th><th>STATE</th></tr></thead><tbody>{interfaces.map((item,i)=><tr key={`${item.name}-${i}`}><td><b className="interface-name"><i>⌁</i>{item.name || "Unknown interface"}</b></td><td className="mono">{item.ipv4_addresses?.filter(x=>x.ip!=="127.0.0.1").map(x=>x.ip).join(", ") || "—"}</td><td>{item.speed_mbps || 0} Mbps</td><td className="mono">{item.mac_address || "—"}</td><td><Pill good={item.status?.toLowerCase()==="connected"}>{item.status || "Unknown"}</Pill></td></tr>)}{!interfaces.length && <tr><td colSpan="5" className="empty">No interfaces found.</td></tr>}</tbody></table></div></div>
        <div className="subhead"><span className="overline">ROUTING & DNS</span><h3>Network configuration</h3></div><div className="config-grid">{gatewayConfig.map((item,i)=><article className="panel config-card" key={`${item.interface}-${i}`}><div className="config-heading"><span>⌘</span><div><b>{item.interface}</b><small>Interface configuration</small></div></div>{[["IP ADDRESS",item.ip_address],["DEFAULT GATEWAY",item.gateway],["DNS SERVERS",item.dns_servers?.join(", ")]].map(([k,v])=><div className="config-row" key={k}><small>{k}</small><b className="mono">{v || "N/A"}</b></div>)}</article>)}{!gatewayConfig.length && <div className="panel empty">No gateway configuration found.</div>}</div>
      </section>
<section id="connectivity" className="section">
  <Heading
    tag="02 / DIAGNOSTICS"
    title="Connectivity diagnostics"
    detail="Reachability, latency and packet loss across monitored targets."
    right={<span className="section-count">{targets.length} TARGETS MONITORED</span>}
  />

  <div className="diagnostic-summary">
    <div>
      <span>◎</span>
      <small>REACHABLE</small>
      <b>{reachable}<em> / {targets.length}</em></b>
    </div>
    <div>
      <span>◷</span>
      <small>AVG. LATENCY</small>
      <b>{latency}<em> ms</em></b>
    </div>
    <div>
      <span>⌁</span>
      <small>UNREACHABLE</small>
      <b>{unreachable}</b>
    </div>
  </div>

  <div className="diagnostic-grid">
    {targets.map((item, i) => {
      const good = item.status === "connected";

      return (
        <article className="panel diagnostic-card" key={`${item.name}-${i}`}>
          <div className="diagnostic-card-top">
            <span className="diagnostic-icon">◎</span>
            <Pill good={good}>
              {good ? "Reachable" : "Unreachable"}
            </Pill>
          </div>

          <h3>{item.name || `Target ${i + 1}`}</h3>
          <p className="mono">{item.address || "Address unavailable"}</p>

          <div className="diagnostic-values">
            <div>
              <small>LATENCY</small>
              <b>{item.average_latency_ms ?? "—"}<em> ms</em></b>
            </div>
            <div>
              <small>PACKET LOSS</small>
              <b>{item.packet_loss_percent ?? "—"}<em>%</em></b>
            </div>
          </div>

          <div className={`diagnostic-edge ${good ? "edge-good" : "edge-bad"}`} />
        </article>
      );
    })}

    {!targets.length && (
      <div className="panel empty">
        Connectivity data is unavailable.
      </div>
    )}
  </div>
</section>
      <section id="traffic" className="section"><Heading tag="03 / TELEMETRY" title="Traffic analytics" detail="Live bandwidth throughput sampled from your active network interface." right={<span className="map-tag"><i className="live-dot"/> UPDATING EVERY 2 SEC</span>}/><div className="traffic-kpis"><article className="panel traffic-kpi"><span>↓ INBOUND THROUGHPUT</span><b>{download}<small> KB/s</small></b><p>Current download rate</p></article><article className="panel traffic-kpi"><span>↑ OUTBOUND THROUGHPUT</span><b>{upload}<small> KB/s</small></b><p>Current upload rate</p></article></div><article className="panel full-chart"><div className="chart-head"><div><span className="overline">REAL-TIME SERIES</span><h3>Bandwidth over time</h3><p>Recent samples · rolling 60-second window</p></div><span className="chart-unit">KB/s</span></div>{history.length ? <ResponsiveContainer width="100%" height={310}><LineChart data={history} margin={{top:10,right:12,left:0,bottom:5}}><CartesianGrid strokeDasharray="3 5" stroke="#20354a" vertical={false}/><XAxis dataKey="time" stroke="#71869b" tick={{fontSize:10}} tickLine={false} axisLine={false} minTickGap={24}/><YAxis stroke="#71869b" tick={{fontSize:10}} tickLine={false} axisLine={false} width={55}/><Tooltip contentStyle={{background:"#0d1c2b",border:"1px solid #29435a",borderRadius:10,color:"#eaf5ff",fontSize:12}}/><Legend wrapperStyle={{fontSize:11,paddingTop:12}}/><Line type="monotone" dataKey="download" name="Download" stroke="#39c5ef" strokeWidth={2.5} dot={false} isAnimationActive={false}/><Line type="monotone" dataKey="upload" name="Upload" stroke="#55d6a4" strokeWidth={2.5} dot={false} isAnimationActive={false}/></LineChart></ResponsiveContainer> : <div className="chart-placeholder large">Collecting network traffic samples…</div>}</article></section>

      <section id="devices" className="section"><Heading tag="04 / LOCAL DISCOVERY" title="Discovered devices" detail="Hosts responding to discovery probes on your local network." right={<span className="section-count">{devices.length} DEVICES FOUND</span>}/><div className="panel table-panel"><div className="table-title"><div><h3>Local device registry</h3><p>Discovered network endpoints</p></div><span>LAN DISCOVERY</span></div><div className="table-wrap"><table><thead><tr><th>DEVICE</th><th>IP ADDRESS</th><th>STATUS</th><th>NETWORK SCOPE</th></tr></thead><tbody>{devices.map((device,i)=><tr key={`${device.ip_address}-${i}`}><td><b className="interface-name"><i className="purple">▦</i>Network device {i+1}</b></td><td className="mono">{device.ip_address || "N/A"}</td><td><Pill good>{device.status || "Reachable"}</Pill></td><td>Local network</td></tr>)}{!devices.length && <tr><td colSpan="4" className="empty">No responding devices discovered.</td></tr>}</tbody></table></div><div className="table-note">ⓘ Discovery lists hosts that respond to network probes. Devices that block probes may not appear.</div></div></section>

      <footer className="footer"><div><span className="footer-logo">N.</span><b>NetScope</b><span>Network Troubleshooting & Intelligence Platform</span></div><small>Built for network visibility <i>·</i> {lastUpdated ? `Last synced ${lastUpdated.toLocaleTimeString()}` : "Awaiting first sync"}</small></footer>
    </main>
  </div>;
}

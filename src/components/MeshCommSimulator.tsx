import React, {useMemo, useState} from 'react';
import {
  Activity,
  Power,
  Radio,
  RotateCcw,
  Send,
  Smartphone,
  TowerControl,
  WifiOff,
} from 'lucide-react';
import {formatReportTime} from '../lib/storage';
import {
  DisasterReport,
  MeshHopLog,
  MeshNode,
  MeshProtocol,
} from '../types/resqnet';

interface MeshCommSimulatorProps {
  nodes: MeshNode[];
  logs: MeshHopLog[];
  reports: DisasterReport[];
  selectedReportIdForRelay: string | null;
  onToggleNode: (nodeId: string) => void;
  onResetNodes: () => void;
  onSimulateTransmit: (params: {
    protocol: MeshProtocol;
    reportId: string;
    path: string[];
    delivered: boolean;
    latencyMs: number;
    rssiDbm: number;
    note: string;
  }) => void;
}

function distance(a: MeshNode, b: MeshNode): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function findMeshRoute(nodes: MeshNode[], protocol: MeshProtocol): string[] | null {
  const start = nodes.find((n) => n.id === 'vol-field');
  const end = nodes.find((n) => n.id === 'command-hq');
  if (!start || !end || !start.online || !end.online) return null;

  if (protocol === 'cellular') {
    const tower = nodes.find((n) => n.id === 'cell-tower');
    if (tower && tower.online) {
      return [start.id, tower.id, end.id];
    }
    return null;
  }

  // BFS shortest path across surviving mesh nodes (skipping cell tower unless needed, or using repeaters/drones/gateways)
  const activeNodes = nodes.filter((n) => n.online && n.role !== 'tower');
  const queue: string[][] = [[start.id]];
  const visited = new Set<string>([start.id]);

  while (queue.length > 0) {
    const path = queue.shift()!;
    const currentId = path[path.length - 1];
    if (currentId === end.id) {
      return path;
    }
    const currentNode = activeNodes.find((n) => n.id === currentId);
    if (!currentNode) continue;

    for (const candidate of activeNodes) {
      if (visited.has(candidate.id)) continue;
      const dist = distance(currentNode, candidate);
      const effectiveRange = Math.max(currentNode.range, candidate.range);
      if (dist <= effectiveRange) {
        visited.add(candidate.id);
        queue.push([...path, candidate.id]);
      }
    }
  }

  // DTN store-and-carry fallback: a rescue drone/boat bridges any remaining gap
  if (protocol === 'dtn-carry') {
    const relayNodes = activeNodes.filter((n) => n.id !== start.id && n.id !== end.id);
    if (relayNodes.length > 0) {
      return [start.id, relayNodes[0].id, end.id];
    }
    return [start.id, end.id];
  }

  return null;
}

export const MeshCommSimulator: React.FC<MeshCommSimulatorProps> = ({
  nodes,
  logs,
  reports,
  selectedReportIdForRelay,
  onToggleNode,
  onResetNodes,
  onSimulateTransmit,
}) => {
  const [protocol, setProtocol] = useState<MeshProtocol>('lora-mesh');
  const [activeHopIndex, setActiveHopIndex] = useState<number>(-1);
  const [animatingPath, setAnimatingPath] = useState<string[]>([]);
  const [targetReportId, setTargetReportId] = useState<string>(
    selectedReportIdForRelay ??
      reports.find((r) => r.syncStatus !== 'Sent')?.id ??
      'TEST-BEACON',
  );

  const pendingReports = useMemo(
    () => reports.filter((r) => r.syncStatus !== 'Sent'),
    [reports],
  );

  const computedRoute = useMemo(() => findMeshRoute(nodes, protocol), [nodes, protocol]);

  const edges = useMemo(() => {
    const result: {from: MeshNode; to: MeshNode}[] = [];
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        if (!a.online || !b.online) continue;
        if (protocol === 'cellular') {
          if (
            (a.role === 'tower' && (b.id === 'vol-field' || b.id === 'command-hq')) ||
            (b.role === 'tower' && (a.id === 'vol-field' || a.id === 'command-hq'))
          ) {
            result.push({from: a, to: b});
          }
        } else {
          if (a.role === 'tower' || b.role === 'tower') continue;
          const dist = distance(a, b);
          if (dist <= Math.max(a.range, b.range)) {
            result.push({from: a, to: b});
          }
        }
      }
    }
    return result;
  }, [nodes, protocol]);

  const handleRunSimulation = () => {
    const effectiveReportId =
      targetReportId && (targetReportId === 'TEST-BEACON' || reports.some((r) => r.id === targetReportId))
        ? targetReportId
        : pendingReports[0]?.id ?? 'TEST-BEACON';

    if (!computedRoute) {
      onSimulateTransmit({
        protocol,
        reportId: effectiveReportId,
        path: ['vol-field'],
        delivered: false,
        latencyMs: 0,
        rssiDbm: -128,
        note:
          protocol === 'cellular'
            ? 'Direct cellular failed: 4G tower offline. Switch to LoRa Mesh or DTN Relay.'
            : 'No multi-hop path available with current nodes offline. Enable a repeater or use DTN Store-and-Carry.',
      });
      return;
    }

    setAnimatingPath(computedRoute);
    setActiveHopIndex(0);

    computedRoute.forEach((_, idx) => {
      setTimeout(() => {
        setActiveHopIndex(idx);
      }, idx * 240);
    });

    const totalMs = computedRoute.length * 240 + 100;
    setTimeout(() => {
      setActiveHopIndex(-1);
      setAnimatingPath([]);
      const hops = computedRoute.length - 1;
      const isDtn = protocol === 'dtn-carry';
      const latencyMs = isDtn ? 4200 + hops * 350 : hops * 145 + 60;
      const rssiDbm = -72 - hops * 6;
      const labelPath = computedRoute.map(
        (id) => nodes.find((n) => n.id === id)?.label ?? id,
      );
      onSimulateTransmit({
        protocol,
        reportId: effectiveReportId,
        path: labelPath,
        delivered: true,
        latencyMs,
        rssiDbm,
        note:
          protocol === 'cellular'
            ? 'Delivered over 4G cellular uplink.'
            : isDtn
              ? `Delivered via Delay-Tolerant Store-and-Carry (${hops} hops).`
              : `Self-healed LoRa/BLE multi-hop mesh delivered in ${hops} hops.`,
      });
    }, totalMs);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Interactive Mesh Topology Canvas */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold text-slate-950">
                Resilient Mesh &amp; Relay Simulator (PS04)
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Click any tower or repeater on the map to simulate infrastructure failure and test
                self-healing routing.
              </p>
            </div>
            <button
              type="button"
              onClick={onResetNodes}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Topology</span>
            </button>
          </div>

          {/* Protocol Selector */}
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {[
              {
                id: 'cellular' as const,
                title: 'Direct Cellular (4G)',
                desc: 'Single-point tower link',
              },
              {
                id: 'lora-mesh' as const,
                title: 'LoRa / BLE Multi-Hop',
                desc: 'Routes around dead towers',
              },
              {
                id: 'dtn-carry' as const,
                title: 'Store-and-Carry (DTN)',
                desc: 'Drone/boat ferry bridge',
              },
            ].map((item) => {
              const active = protocol === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setProtocol(item.id)}
                  className={`min-h-[54px] rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <p className="text-xs font-semibold">{item.title}</p>
                  <p className={`mt-0.5 text-[11px] ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                    {item.desc}
                  </p>
                </button>
              );
            })}
          </div>

          {/* SVG Network Graph */}
          <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-950 p-3">
            <svg
              viewBox="0 0 100 90"
              className="h-72 w-full select-none sm:h-80"
              role="img"
              aria-label="Interactive emergency communication network graph"
            >
              {/* Background grid */}
              {[20, 40, 60, 80].map((v) => (
                <React.Fragment key={v}>
                  <line x1={v} y1={0} x2={v} y2={90} stroke="#1E293B" strokeWidth={0.35} />
                  <line x1={0} y1={v} x2={100} y2={v} stroke="#1E293B" strokeWidth={0.35} />
                </React.Fragment>
              ))}

              {/* Available Mesh Links */}
              {edges.map(({from, to}) => (
                <line
                  key={`${from.id}-${to.id}`}
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke="#334155"
                  strokeWidth={0.6}
                  strokeDasharray="1.5 1.5"
                />
              ))}

              {/* Active Computed Route */}
              {computedRoute &&
                computedRoute.slice(0, -1).map((id, idx) => {
                  const a = nodes.find((n) => n.id === id);
                  const b = nodes.find((n) => n.id === computedRoute[idx + 1]);
                  if (!a || !b) return null;
                  const isAnimatingEdge =
                    animatingPath.length > 0 && idx < activeHopIndex;
                  return (
                    <line
                      key={`route-${a.id}-${b.id}`}
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={isAnimatingEdge ? '#22C55E' : '#F97316'}
                      strokeWidth={isAnimatingEdge ? 1.4 : 1.0}
                      strokeDasharray={protocol === 'dtn-carry' ? '2 1.2' : undefined}
                    />
                  );
                })}

              {/* Nodes */}
              {nodes.map((node) => {
                const isEndpoint = node.id === 'vol-field' || node.id === 'command-hq';
                const isPacketHere =
                  animatingPath[activeHopIndex] === node.id;
                const fill = !node.online
                  ? '#475569'
                  : node.id === 'vol-field'
                    ? '#EF4444'
                    : node.id === 'command-hq'
                      ? '#10B981'
                      : node.role === 'tower'
                        ? '#3B82F6'
                        : '#F97316';

                return (
                  <g
                    key={node.id}
                    onClick={() => !isEndpoint && onToggleNode(node.id)}
                    className={isEndpoint ? 'cursor-default' : 'cursor-pointer'}
                  >
                    {isPacketHere && (
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={6.2}
                        fill="none"
                        stroke="#22C55E"
                        strokeWidth={0.9}
                      />
                    )}
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={3.5}
                      fill={fill}
                      stroke="#0F172A"
                      strokeWidth={0.8}
                    />
                    {!node.online && (
                      <path
                        d={`M ${node.x - 2} ${node.y - 2} L ${node.x + 2} ${node.y + 2} M ${node.x + 2} ${node.y - 2} L ${node.x - 2} ${node.y + 2}`}
                        stroke="#F8FAFC"
                        strokeWidth={0.7}
                      />
                    )}
                    <text
                      x={node.x}
                      y={node.y + 6.8}
                      textAnchor="middle"
                      fill={node.online ? '#E2E8F0' : '#94A3B8'}
                      fontSize="2.7"
                      fontFamily="Public Sans, sans-serif"
                    >
                      {node.label} {!node.online ? '(OFF)' : ''}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Interactive Node Power Toggles */}
          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-700">
              Infrastructure Node Controls (Tap to simulate outage or recovery)
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {nodes
                .filter((n) => n.id !== 'vol-field' && n.id !== 'command-hq')
                .map((node) => (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => onToggleNode(node.id)}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      node.online
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                        : 'border-slate-300 bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    <Power className="h-3.5 w-3.5 shrink-0" />
                    <span>{node.label}</span>
                  </button>
                ))}
            </div>
          </div>
        </section>

        {/* Relay Execution & Hop Trace Log */}
        <section className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="text-lg font-semibold text-slate-950">Transmit &amp; Relay Packet</h3>
            <p className="mt-1 text-xs text-slate-600">
              Deliver an offline queued volunteer report or test beacon across the live mesh.
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="relay-packet-select" className="block text-xs font-semibold text-slate-700">
                  Select Payload to Route
                </label>
                <select
                  id="relay-packet-select"
                  value={targetReportId}
                  onChange={(e) => setTargetReportId(e.target.value)}
                  className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                >
                  {pendingReports.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.id} — {r.title} ({r.syncStatus})
                    </option>
                  ))}
                  <option value="TEST-BEACON">
                    TEST-BEACON — Simulated SOS Mesh Ping
                  </option>
                </select>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                <div className="flex items-center justify-between font-semibold">
                  <span>Predicted Path</span>
                  <span className={computedRoute ? 'text-emerald-700' : 'text-red-700'}>
                    {computedRoute ? `${computedRoute.length - 1} Hops Ready` : 'Route Blocked'}
                  </span>
                </div>
                <p className="mt-1 font-mono text-[11px] text-slate-600">
                  {computedRoute
                    ? computedRoute
                        .map((id) => nodes.find((n) => n.id === id)?.label ?? id)
                        .join(' -> ')
                    : 'No contiguous RF path. Toggle a repeater online or choose Store-and-Carry.'}
                </p>
              </div>

              <button
                type="button"
                onClick={handleRunSimulation}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 cursor-pointer"
              >
                <Send className="h-4 w-4 shrink-0" />
                <span>Transmit via {protocol === 'cellular' ? '4G Cellular' : protocol === 'lora-mesh' ? 'LoRa Mesh' : 'DTN Carry'}</span>
              </button>
            </div>
          </div>

          {/* Hop Trace Log */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-950">Relay Transmission Log</h3>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {logs.length} runs
              </span>
            </div>

            <div className="mt-3 space-y-2.5">
              {logs.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600">
                  Run a transmission to inspect hop-by-hop routing, latency, and signal RSSI.
                </div>
              ) : (
                logs.slice(0, 6).map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-900">
                        {log.reportId}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          log.delivered ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {log.delivered ? (
                          <Activity className="h-3.5 w-3.5" />
                        ) : (
                          <WifiOff className="h-3.5 w-3.5" />
                        )}
                        {log.delivered ? 'Delivered' : 'Dropped'}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-700">{log.note}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-500 tabular-nums">
                      <span>{formatReportTime(log.timestamp)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{log.delivered ? `${log.latencyMs} ms` : 'Timeout'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{log.rssiDbm} dBm</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

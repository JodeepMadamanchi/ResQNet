import React, {useMemo} from 'react';
import {useI18n} from '../contexts/I18nContext';
import {localizeRoutePath} from '../lib/routeLocalize';
import {findRouteToCoordinator, formatReportTime} from '../lib/storage';
import {
  DeliveryAttemptLog,
  DisasterReport,
  NetworkLink,
  NetworkNode,
  NetworkSimMode,
  SimConditions,
  SourceNodeId,
} from '../types/resqnet';

interface MeshCommSimulatorProps {
  nodes: NetworkNode[];
  links: NetworkLink[];
  networkMode: NetworkSimMode;
  browserOnline: boolean;
  simConditions: SimConditions;
  logs: DeliveryAttemptLog[];
  reports: DisasterReport[];
  activeTransit: {
    reportId: string;
    path: NetworkNode['id'][];
    stepIndex: number;
  } | null;
  onChangeNetworkMode: (mode: NetworkSimMode) => void;
  onChangeSimConditions: (next: SimConditions) => void;
  onToggleNode: (nodeId: NetworkNode['id']) => void;
  onToggleLink: (linkId: string) => void;
  onResetNetwork: () => void;
  onSendTestMessage: (sourceNode: SourceNodeId) => void;
  onSimulateTamperedMessage: () => void;
  onSimulateClockMismatch: () => void;
  onGoToVolunteerForm: () => void;
}

export const MeshCommSimulator: React.FC<MeshCommSimulatorProps> = ({
  nodes,
  links,
  networkMode,
  browserOnline,
  simConditions,
  logs,
  reports,
  activeTransit,
  onChangeNetworkMode,
  onChangeSimConditions,
  onToggleNode,
  onToggleLink,
  onResetNetwork,
  onSendTestMessage,
  onSimulateTamperedMessage,
  onSimulateClockMismatch,
  onGoToVolunteerForm,
}) => {
  const {t, speakNow, speakOnTap} = useI18n();
  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const routeA = useMemo(
    () => findRouteToCoordinator('node-a', nodes, links, networkMode, browserOnline),
    [nodes, links, networkMode, browserOnline],
  );
  const routeB = useMemo(
    () => findRouteToCoordinator('node-b', nodes, links, networkMode, browserOnline),
    [nodes, links, networkMode, browserOnline],
  );

  const pendingReportsCount = reports.filter((r) => r.syncStatus === 'Pending').length;
  const failedReportsCount = reports.filter((r) => r.syncStatus === 'Failed').length;

  const isEdgeInRoute = (
    u: NetworkNode['id'],
    v: NetworkNode['id'],
    route: NetworkNode['id'][] | null,
  ) => {
    if (!route) return false;
    for (let i = 0; i < route.length - 1; i++) {
      if ((route[i] === u && route[i + 1] === v) || (route[i] === v && route[i + 1] === u)) {
        return true;
      }
    }
    return false;
  };

  const formatRouteLabels = (route: NetworkNode['id'][] | null) => {
    if (!route) return t.network.blockedText;
    return route.map((id) => t.network.nodeLabels[id]?.full ?? id).join(' -> ');
  };

  const isEffectivelyOffline = !browserOnline || networkMode === 'offline';

  const getRouteStatusWord = (route: NetworkNode['id'][] | null) => {
    if (!route) return t.network.blockedWord;
    return route.length === 2 ? t.network.directWord : t.network.detourActiveWord;
  };

  const handleListenMapStatus = () => {
    const stationsSummary = nodes
      .map((n) => {
        const name = t.network.nodeLabels[n.id]?.full ?? n.label;
        const st = n.online ? t.speech.onWord : t.speech.offWord;
        return `${name}: ${st}`;
      })
      .join('. ');

    const speech = `${t.network.mapTitle}. ${t.network.phoneAPath}: ${getRouteStatusWord(routeA)}. ${formatRouteLabels(routeA)}. ${t.network.phoneBPath}: ${getRouteStatusWord(routeB)}. ${formatRouteLabels(routeB)}. ${stationsSummary}.`;
    speakNow(speech);
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Clear Software Simulation Notice */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E3E5DF] bg-white p-6 sm:p-7">
        <div className="max-w-2xl">
          <h1 className="text-[28px] sm:text-[32px] font-bold leading-tight text-[#202923]">
            {t.network.mapTitle}
          </h1>
          <p className="mt-1.5 text-[16px] font-semibold text-[#202923]">{t.network.simTitle}</p>
          <p className="mt-1 text-[16px] leading-relaxed text-[#4B584F]">{t.network.simDesc}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleListenMapStatus}
            className="min-h-[48px] rounded-xl border-2 border-[#202923] bg-white px-4 py-2.5 text-[15px] font-bold text-[#202923] transition-colors hover:bg-[#F3F2ED] whitespace-nowrap cursor-pointer"
          >
            {t.common.listen}
          </button>
          <button
            type="button"
            onClick={onResetNetwork}
            className="min-h-[48px] rounded-xl bg-[#526B59] px-5 py-2.5 text-[15px] font-bold text-white transition-colors hover:bg-[#425848] whitespace-nowrap cursor-pointer"
          >
            {t.network.restoreAllBtn}
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Interactive 5-Node Connection Map */}
        <section className="rounded-2xl border border-[#E3E5DF] bg-white p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[21px] sm:text-[24px] font-bold text-[#202923]">
                {t.network.mapTitle}
              </h2>
              <p className="mt-1 text-[16px] text-[#4B584F]">{t.network.mapSubtitle}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[14px] font-bold">
              <span className="font-mono text-[#8F6325] tabular-nums">
                {pendingReportsCount} {t.network.waitingLabel}
              </span>
              {failedReportsCount > 0 && (
                <>
                  <span className="mx-1 text-[#718477]" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono text-[#A94D48] tabular-nums">
                    {failedReportsCount} {t.network.failedLabel}
                  </span>
                </>
              )}
              <button
                type="button"
                onClick={handleListenMapStatus}
                className="ml-1 min-h-[40px] rounded-xl border border-[#202923] bg-white px-3.5 py-1.5 text-[14px] font-bold text-[#202923] hover:bg-[#F3F2ED] cursor-pointer"
              >
                {t.common.listen}
              </button>
            </div>
          </div>

          {/* Crisp SVG Map on Pure White Canvas */}
          <div className="mt-4 overflow-hidden rounded-2xl border border-[#E3E5DF] bg-[#F3F2ED]/50 p-3">
            <svg
              viewBox="0 0 100 88"
              className="h-72 w-full rounded-xl bg-white select-none sm:h-80"
              role="img"
              aria-label={t.network.mapTitle}
            >
              {[20, 40, 60, 80].map((v) => (
                <React.Fragment key={v}>
                  <line x1={v} y1={0} x2={v} y2={88} stroke="#E3E5DF" strokeWidth={0.4} />
                  <line x1={0} y1={v} x2={100} y2={v} stroke="#E3E5DF" strokeWidth={0.4} />
                </React.Fragment>
              ))}

              {/* Clickable Connection Lines */}
              {links.map((link) => {
                const a = nodeMap.get(link.from);
                const b = nodeMap.get(link.to);
                if (!a || !b) return null;

                const endpointsOnline = a.online && b.online && !isEffectivelyOffline;
                const activeForA = isEdgeInRoute(link.from, link.to, routeA);
                const activeForB = isEdgeInRoute(link.from, link.to, routeB);
                const inTransit =
                  activeTransit && isEdgeInRoute(link.from, link.to, activeTransit.path);

                const strokeColor = !link.online
                  ? '#A94D48'
                  : !endpointsOnline
                    ? '#CBD5E1'
                    : inTransit
                      ? '#526B59'
                      : activeForA || activeForB
                        ? '#526B59'
                        : '#718477';

                const midX = (a.x + b.x) / 2;
                const midY = (a.y + b.y) / 2;

                return (
                  <g
                    key={link.id}
                    onClick={() => onToggleLink(link.id)}
                    className="cursor-pointer"
                  >
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke="transparent"
                      strokeWidth={7}
                    />
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={strokeColor}
                      strokeWidth={inTransit ? 1.9 : activeForA || activeForB ? 1.35 : 0.85}
                      strokeDasharray={link.online ? undefined : '2 2'}
                      strokeOpacity={link.online ? 0.95 : 0.8}
                    />
                    <rect
                      x={midX - 6.2}
                      y={midY - 2.6}
                      width={12.4}
                      height={5.2}
                      rx={1.5}
                      fill={link.online ? '#EDF3EE' : '#FBF2F1'}
                      stroke={link.online ? '#526B59' : '#A94D48'}
                      strokeWidth={0.45}
                    />
                    <text
                      x={midX}
                      y={midY + 0.9}
                      textAnchor="middle"
                      fill={link.online ? '#354B3C' : '#A94D48'}
                      fontSize="2.2"
                      fontWeight="700"
                      fontFamily="Inter, sans-serif"
                    >
                      {link.online ? t.speech.onWord : t.speech.offWord}
                    </text>
                  </g>
                );
              })}

              {/* 5 Stations */}
              {nodes.map((node) => {
                const isActiveTransitNode =
                  activeTransit && activeTransit.path[activeTransit.stepIndex] === node.id;

                const fillColor = !node.online
                  ? '#A94D48'
                  : node.role === 'hq'
                    ? '#526B59'
                    : node.role === 'relay'
                      ? '#C18B42'
                      : '#202923';

                const letter = node.id.slice(-1).toUpperCase();
                const shortName = t.network.nodeLabels[node.id]?.short ?? node.shortLabel;

                return (
                  <g
                    key={node.id}
                    onClick={() => onToggleNode(node.id)}
                    className="cursor-pointer"
                  >
                    {isActiveTransitNode && (
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={8}
                        fill="none"
                        stroke="#526B59"
                        strokeWidth={1.1}
                      />
                    )}
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={5.4}
                      fill={fillColor}
                      stroke="#FFFFFF"
                      strokeWidth={0.8}
                    />
                    <text
                      x={node.x}
                      y={node.y + 1.5}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="4.2"
                      fontWeight="700"
                      fontFamily="Inter, sans-serif"
                    >
                      {letter}
                    </text>
                    <text
                      x={node.x}
                      y={node.y + 9.4}
                      textAnchor="middle"
                      fill={node.online ? '#202923' : '#A94D48'}
                      fontSize="2.8"
                      fontWeight="700"
                      fontFamily="Inter, sans-serif"
                    >
                      {shortName} {node.online ? '' : `(${t.speech.offWord})`}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Live Route Readouts with Listen Buttons */}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[#E3E5DF] bg-[#F3F2ED]/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[16px] font-bold text-[#202923]">{t.network.phoneAPath}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      speakNow(
                        `${t.network.phoneAPath}: ${getRouteStatusWord(routeA)}. ${formatRouteLabels(routeA)}`,
                      )
                    }
                    className="min-h-[38px] rounded-xl border border-[#202923] bg-white px-3 py-1 text-[14px] font-bold text-[#202923] hover:bg-[#E7E9E2] cursor-pointer"
                  >
                    {t.common.listen}
                  </button>
                  <span
                    className={`rounded-lg border px-2.5 py-1 text-[14px] font-bold ${
                      routeA
                        ? 'border-[#C3D3C7] bg-[#EDF3EE] text-[#354B3C]'
                        : 'border-[#E3B8B5] bg-[#FBF2F1] text-[#A94D48]'
                    }`}
                  >
                    {getRouteStatusWord(routeA)}
                  </span>
                </div>
              </div>
              <p className="mt-2.5 text-[14px] leading-relaxed text-[#4B584F]">
                {formatRouteLabels(routeA)}
              </p>
            </div>

            <div className="rounded-xl border border-[#E3E5DF] bg-[#F3F2ED]/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[16px] font-bold text-[#202923]">{t.network.phoneBPath}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      speakNow(
                        `${t.network.phoneBPath}: ${getRouteStatusWord(routeB)}. ${formatRouteLabels(routeB)}`,
                      )
                    }
                    className="min-h-[38px] rounded-xl border border-[#202923] bg-white px-3 py-1 text-[14px] font-bold text-[#202923] hover:bg-[#E7E9E2] cursor-pointer"
                  >
                    {t.common.listen}
                  </button>
                  <span
                    className={`rounded-lg border px-2.5 py-1 text-[14px] font-bold ${
                      routeB
                        ? 'border-[#C3D3C7] bg-[#EDF3EE] text-[#354B3C]'
                        : 'border-[#E3B8B5] bg-[#FBF2F1] text-[#A94D48]'
                    }`}
                  >
                    {getRouteStatusWord(routeB)}
                  </span>
                </div>
              </div>
              <p className="mt-2.5 text-[14px] leading-relaxed text-[#4B584F]">
                {formatRouteLabels(routeB)}
              </p>
            </div>
          </div>

          {/* Big Tap Buttons to Turn Stations ON or OFF */}
          <div className="mt-5">
            <p className="text-[15px] font-bold text-[#4B584F]">{t.network.stationButtonsHint}</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {nodes.map((node) => {
                const fullName = t.network.nodeLabels[node.id]?.full ?? node.label;
                const stateWord = node.online ? t.speech.onWord : t.speech.offWord;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => onToggleNode(node.id)}
                    className={`min-h-[46px] rounded-xl border px-4 py-2 text-[14px] font-bold transition-colors cursor-pointer ${
                      node.online
                        ? 'border-[#C3D3C7] bg-[#EDF3EE] text-[#354B3C] hover:bg-[#DCE7DF]'
                        : 'border-[#E3B8B5] bg-[#FBF2F1] text-[#A94D48] hover:bg-[#F5E1DF]'
                    }`}
                  >
                    {fullName}: {stateWord}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sealed Relay Privacy Notice */}
          <div className="mt-5 rounded-xl border border-[#C3D3C7] bg-[#EDF3EE]/65 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-lg border border-[#C3D3C7] bg-white px-3 py-1 text-[14px] font-bold text-[#354B3C]">
                  {t.security.lockedAndSealedBadge}
                </span>
                <h3 className="text-[17px] font-bold text-[#202923]">
                  {t.security.relayPrivacyTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => speakNow(`${t.security.relayPrivacyTitle}. ${t.security.relayPrivacyNote}`)}
                className="min-h-[40px] rounded-xl border border-[#202923] bg-white px-3.5 py-1.5 text-[14px] font-bold text-[#202923] hover:bg-[#F3F2ED] cursor-pointer"
              >
                {t.common.listen}
              </button>
            </div>
            <p className="mt-2.5 text-[15px] leading-relaxed text-[#202923]">
              {t.security.relayPrivacyNote}
            </p>
          </div>
        </section>

        {/* Right Column: Controls + Travel Log */}
        <section className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-[#E3E5DF] bg-white p-5 sm:p-6">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[21px] font-bold text-[#202923]">{t.network.controlsTitle}</h2>
                <p className="mt-1 text-[15px] text-[#4B584F]">{t.network.controlsSubtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => speakNow(`${t.network.controlsTitle}. ${t.network.controlsSubtitle}`)}
                className="min-h-[42px] rounded-xl border border-[#202923] bg-white px-3.5 py-1.5 text-[14px] font-bold text-[#202923] hover:bg-[#F3F2ED] shrink-0 cursor-pointer"
              >
                {t.common.listen}
              </button>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                {id: 'online' as const, label: t.common.statusOnline},
                {id: 'weak' as const, label: t.common.statusWeak},
                {id: 'offline' as const, label: t.common.statusOffline},
              ].map((m) => {
                const active = networkMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangeNetworkMode(m.id)}
                    className={`min-h-[50px] rounded-xl border px-2 py-2 text-[15px] font-bold transition-colors cursor-pointer ${
                      active
                        ? m.id === 'offline'
                          ? 'border-[#A94D48] bg-[#A94D48] text-white'
                          : m.id === 'weak'
                            ? 'border-[#C18B42] bg-[#C18B42] text-white'
                            : 'border-[#526B59] bg-[#526B59] text-white'
                        : 'border-[#E3E5DF] bg-[#F3F2ED] text-[#202923] hover:bg-[#E7E9E2]'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 space-y-4 rounded-xl border border-[#E3E5DF] bg-[#F3F2ED]/60 p-4">
              <div>
                <div className="flex items-center justify-between text-[16px] font-bold text-[#202923]">
                  <label htmlFor="sim-delay-slider">{t.network.slowInternetLabel}</label>
                  <span className="font-mono tabular-nums">
                    {(simConditions.delayMs / 1000).toFixed(1)} {t.network.secWord}
                  </span>
                </div>
                <input
                  id="sim-delay-slider"
                  type="range"
                  min={0}
                  max={3000}
                  step={300}
                  value={simConditions.delayMs}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    onChangeSimConditions({...simConditions, delayMs: val});
                    speakOnTap(
                      `${t.network.slowInternetLabel}: ${(val / 1000).toFixed(1)} ${t.network.secWord}`,
                    );
                  }}
                  className="mt-2.5 h-2.5 w-full cursor-pointer accent-[#526B59]"
                />
                <div className="mt-1.5 flex justify-between text-[14px] text-[#718477]">
                  <span>{t.network.fastLabel}</span>
                  <span>{t.network.slowLabel}</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[16px] font-bold text-[#202923]">
                  <label htmlFor="sim-loss-slider">{t.network.droppedMessagesLabel}</label>
                  <span className="font-mono text-[#A94D48] tabular-nums">
                    {simConditions.packetLossPct}%
                  </span>
                </div>
                <input
                  id="sim-loss-slider"
                  type="range"
                  min={0}
                  max={90}
                  step={10}
                  value={simConditions.packetLossPct}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    onChangeSimConditions({...simConditions, packetLossPct: val});
                    speakOnTap(`${t.network.droppedMessagesLabel}: ${val}%`);
                  }}
                  className="mt-2.5 h-2.5 w-full cursor-pointer accent-[#A94D48]"
                />
                <div className="mt-1.5 flex justify-between text-[14px] text-[#718477]">
                  <span>{t.network.neverDropsLabel}</span>
                  <span>{t.network.dropsOftenLabel}</span>
                </div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => onSendTestMessage('node-a')}
                className="min-h-[48px] rounded-xl bg-[#202923] px-3 py-2 text-[15px] font-bold text-white hover:bg-[#313E36] cursor-pointer"
              >
                {t.network.testNodeABtn}
              </button>
              <button
                type="button"
                onClick={() => onSendTestMessage('node-b')}
                className="min-h-[48px] rounded-xl bg-[#202923] px-3 py-2 text-[15px] font-bold text-white hover:bg-[#313E36] cursor-pointer"
              >
                {t.network.testNodeBBtn}
              </button>
            </div>

            <button
              type="button"
              onClick={onGoToVolunteerForm}
              className="mt-2.5 min-h-[48px] w-full rounded-xl border border-[#E3E5DF] bg-[#F3F2ED] px-4 py-2 text-[15px] font-bold text-[#202923] hover:bg-[#E7E9E2] cursor-pointer"
            >
              {t.network.goVolunteerBtn}
            </button>

            {/* Security & Tamper Simulation Tests */}
            <div className="mt-5 rounded-xl border border-[#E3E5DF] bg-[#F3F2ED]/60 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-[17px] font-bold text-[#202923]">
                    {t.security.securityTestTitle}
                  </h3>
                  <p className="mt-1 text-[14px] text-[#4B584F]">{t.security.securityTestDesc}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    speakNow(`${t.security.securityTestTitle}. ${t.security.securityTestDesc}`)
                  }
                  className="min-h-[40px] rounded-xl border border-[#202923] bg-white px-3 py-1 text-[14px] font-bold text-[#202923] hover:bg-[#E7E9E2] shrink-0 cursor-pointer"
                >
                  {t.common.listen}
                </button>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={onSimulateTamperedMessage}
                  className="min-h-[48px] rounded-xl border border-[#E3B8B5] bg-[#FBF2F1] px-3 py-2 text-[14px] font-bold text-[#A94D48] transition-colors hover:bg-[#F5E1DF] cursor-pointer"
                >
                  {t.security.simulateTamperBtn}
                </button>
                <button
                  type="button"
                  onClick={onSimulateClockMismatch}
                  className="min-h-[48px] rounded-xl border border-[#E7CFA7] bg-[#FDF7EE] px-3 py-2 text-[14px] font-bold text-[#8F6325] transition-colors hover:bg-[#F8EAD2] cursor-pointer"
                >
                  {t.security.simulateClockBtn}
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E3E5DF] bg-white p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-[19px] font-bold text-[#202923]">{t.network.travelLogTitle}</h3>
              <span className="font-mono text-[14px] font-bold text-[#718477] tabular-nums">
                {logs.length} {t.network.logsCountWord}
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {logs.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#E3E5DF] bg-[#F3F2ED] p-5 text-center text-[15px] text-[#4B584F]">
                  {t.network.emptyLogs}
                </div>
              ) : (
                logs.slice(0, 6).map((log) => {
                  const localizedLogPath = localizeRoutePath(log.path, t);
                  const logStatus = log.delivered
                    ? t.network.arrivedSafely
                    : t.network.droppedBlocked;
                  return (
                    <div
                      key={log.id}
                      className="rounded-xl border border-[#E3E5DF] bg-[#F3F2ED]/55 p-4 text-[14px]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-bold text-[#202923]">{log.reportId}</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              speakNow(`${log.reportTitle}. ${logStatus}. ${log.reason}`)
                            }
                            className="min-h-[36px] rounded-lg border border-[#202923] bg-white px-3 py-1 text-[14px] font-bold text-[#202923] hover:bg-[#F3F2ED] cursor-pointer"
                          >
                            {t.common.listen}
                          </button>
                          <span
                            className={`font-bold ${
                              log.delivered ? 'text-[#354B3C]' : 'text-[#A94D48]'
                            }`}
                          >
                            {logStatus}
                          </span>
                        </div>
                      </div>
                      <p className="mt-1.5 text-[16px] font-bold text-[#202923]">
                        {log.reportTitle}
                      </p>
                      <p className="mt-1 text-[14px] text-[#4B584F]">{log.reason}</p>
                      {localizedLogPath.length > 0 && (
                        <p className="mt-1.5 font-mono text-[14px] font-semibold text-[#202923]">
                          {t.network.pathLabel} {localizedLogPath.join(' -> ')}
                        </p>
                      )}
                      <p className="mt-1 font-mono text-[14px] text-[#718477] tabular-nums">
                        {formatReportTime(log.timestamp)} · {t.network.slowInternetLabel}{' '}
                        {(log.delayMs / 1000).toFixed(1)}s
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

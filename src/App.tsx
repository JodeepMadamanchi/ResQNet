import React, {useCallback, useEffect, useState} from 'react';
import {
  Activity,
  CloudOff,
  FilePlus2,
  Radio,
  ShieldAlert,
  Signal,
  SignalLow,
  Wifi,
} from 'lucide-react';
import {CommandResponseHub} from './components/CommandResponseHub';
import {MeshCommSimulator} from './components/MeshCommSimulator';
import {NetworkResiliencePanel} from './components/NetworkResiliencePanel';
import {OfflineSafetyCard} from './components/OfflineSafetyCard';
import {PWAInstallButton} from './components/PWAInstallButton';
import {VolunteerPortal} from './components/VolunteerPortal';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {
  generateReportId,
  loadCheckedSafetyIds,
  loadMeshLogs,
  loadMeshNodes,
  loadNetworkMode,
  loadReports,
  resetDemoData,
  saveCheckedSafetyIds,
  saveMeshLogs,
  saveMeshNodes,
  saveNetworkMode,
  saveReports,
} from './lib/storage';
import {
  DisasterReport,
  DispatchStatus,
  GeoCoordinates,
  MeshHopLog,
  MeshNode,
  MeshProtocol,
  NetworkSimMode,
  SyncStatus,
  UrgencyLevel,
} from './types/resqnet';

type ActiveView = 'volunteer' | 'command' | 'mesh' | 'safety' | 'network';

export default function App() {
  const browserOnline = useOnlineStatus();
  const [activeView, setActiveView] = useState<ActiveView>('volunteer');
  const [reports, setReports] = useState<DisasterReport[]>(() => loadReports());
  const [networkMode, setNetworkMode] = useState<NetworkSimMode>(() => loadNetworkMode());
  const [checkedSafetyIds, setCheckedSafetyIds] = useState<string[]>(() =>
    loadCheckedSafetyIds(),
  );
  const [meshNodes, setMeshNodes] = useState<MeshNode[]>(() => loadMeshNodes());
  const [meshLogs, setMeshLogs] = useState<MeshHopLog[]>(() => loadMeshLogs());
  const [relayTargetId, setRelayTargetId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3600);
  }, []);

  useEffect(() => {
    saveReports(reports);
  }, [reports]);

  useEffect(() => {
    saveNetworkMode(networkMode);
  }, [networkMode]);

  useEffect(() => {
    saveCheckedSafetyIds(checkedSafetyIds);
  }, [checkedSafetyIds]);

  useEffect(() => {
    saveMeshNodes(meshNodes);
  }, [meshNodes]);

  useEffect(() => {
    saveMeshLogs(meshLogs);
  }, [meshLogs]);

  // Auto-sync Pending reports whenever real browser + simulated network are Online
  const syncPendingReports = useCallback(
    (includeFailed = false) => {
      const effectiveOnline = browserOnline && networkMode === 'online';
      if (!effectiveOnline && networkMode === 'offline') {
        showToast('Cannot sync while in Complete Blackout. Use SMS or Mesh Relay.');
        return;
      }
      if (!browserOnline) {
        showToast('Device is offline. Queued reports remain safely stored.');
        return;
      }

      let synced = 0;
      let failed = 0;
      setReports((prev) =>
        prev.map((r) => {
          const eligible =
            r.syncStatus === 'Pending' || (includeFailed && r.syncStatus === 'Failed');
          if (!eligible) return r;

          const succeeds = networkMode === 'online' ? true : Math.random() > 0.65;
          if (succeeds) {
            synced++;
            return {
              ...r,
              syncStatus: 'Sent' as SyncStatus,
              deliveryChannel: 'Auto-Sync',
              lastAttemptAt: new Date().toISOString(),
            };
          } else {
            failed++;
            return {
              ...r,
              syncStatus: 'Failed' as SyncStatus,
              lastAttemptAt: new Date().toISOString(),
              retryCount: r.retryCount + 1,
            };
          }
        }),
      );

      if (synced > 0 && failed === 0) {
        showToast(`Synced ${synced} queued report${synced > 1 ? 's' : ''} to Command Hub.`);
      } else if (failed > 0) {
        showToast(
          `${synced} synced, ${failed} failed on weak signal. Tap Retry or Send via SMS.`,
        );
      }
    },
    [browserOnline, networkMode, showToast],
  );

  useEffect(() => {
    if (browserOnline && networkMode === 'online') {
      const hasPending = reports.some((r) => r.syncStatus === 'Pending');
      if (hasPending) {
        const timer = setTimeout(() => {
          syncPendingReports(false);
        }, 450);
        return () => clearTimeout(timer);
      }
    }
  }, [browserOnline, networkMode, reports, syncPendingReports]);

  const handleSubmitReport = (input: {
    title: string;
    description: string;
    locationText: string;
    zoneId: string;
    coordinates?: GeoCoordinates;
    urgency: UrgencyLevel;
    peopleAffected: number;
  }): DisasterReport => {
    const now = new Date().toISOString();
    let syncStatus: SyncStatus = 'Pending';

    if (!browserOnline || networkMode === 'offline') {
      syncStatus = 'Pending';
    } else if (networkMode === 'weak') {
      // Simulate realistic weak-signal failure ~65% of the time so Retry & SMS are demonstrable
      syncStatus = Math.random() > 0.65 ? 'Sent' : 'Failed';
    } else {
      syncStatus = 'Sent';
    }

    const newReport: DisasterReport = {
      id: generateReportId(),
      title: input.title,
      description: input.description,
      locationText: input.locationText,
      zoneId: input.zoneId,
      coordinates: input.coordinates,
      urgency: input.urgency,
      peopleAffected: input.peopleAffected,
      createdAt: now,
      syncStatus,
      dispatchStatus: 'Unassigned',
      deliveryChannel: 'Direct IP',
      lastAttemptAt: now,
      retryCount: syncStatus === 'Failed' ? 1 : 0,
      isLocalSubmission: true,
    };

    setReports((prev) => [newReport, ...prev]);

    if (syncStatus === 'Sent') {
      showToast(`Report ${newReport.id} transmitted to Command Hub.`);
    } else if (syncStatus === 'Failed') {
      showToast(`Weak signal: ${newReport.id} saved locally as Failed. Retry or send SMS.`);
    } else {
      showToast(`Offline: ${newReport.id} saved to device Outbox. Safety guidance opened.`);
    }

    return newReport;
  };

  const handleRetryReport = (id: string) => {
    if (!browserOnline || networkMode === 'offline') {
      setReports((prev) =>
        prev.map((r) =>
          r.id === id
            ? {
                ...r,
                syncStatus: 'Failed',
                lastAttemptAt: new Date().toISOString(),
                retryCount: r.retryCount + 1,
              }
            : r,
        ),
      );
      showToast('No connection: report kept safely in Outbox. Try SMS or Mesh Relay.');
      return;
    }

    const succeeds = networkMode === 'online' ? true : Math.random() > 0.5;
    setReports((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              syncStatus: succeeds ? 'Sent' : 'Failed',
              deliveryChannel: succeeds ? 'Direct IP' : r.deliveryChannel,
              lastAttemptAt: new Date().toISOString(),
              retryCount: succeeds ? r.retryCount : r.retryCount + 1,
            }
          : r,
      ),
    );
    showToast(
      succeeds
        ? `Report ${id} delivered on retry.`
        : `Retry failed on weak signal for ${id}. Use SMS backup or Mesh Relay.`,
    );
  };

  const handleRelayViaMesh = (reportId: string) => {
    setRelayTargetId(reportId);
    setActiveView('mesh');
  };

  const handleAssignUnit = (reportId: string, unit: string) => {
    setReports((prev) =>
      prev.map((r) =>
        r.id === reportId
          ? {...r, assignedUnit: unit, dispatchStatus: 'Dispatched'}
          : r,
      ),
    );
    showToast(`Assigned ${unit} to ${reportId}.`);
  };

  const handleUpdateDispatchStatus = (reportId: string, status: DispatchStatus) => {
    setReports((prev) =>
      prev.map((r) => (r.id === reportId ? {...r, dispatchStatus: status} : r)),
    );
  };

  const handleToggleSafetyCheck = (id: string) => {
    setCheckedSafetyIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleToggleMeshNode = (nodeId: string) => {
    setMeshNodes((prev) =>
      prev.map((n) => (n.id === nodeId ? {...n, online: !n.online} : n)),
    );
  };

  const handleSimulateMeshTransmit = (params: {
    protocol: MeshProtocol;
    reportId: string;
    path: string[];
    delivered: boolean;
    latencyMs: number;
    rssiDbm: number;
    note: string;
  }) => {
    const newLog: MeshHopLog = {
      id: `LOG-${Date.now()}`,
      timestamp: new Date().toISOString(),
      ...params,
    };
    setMeshLogs((prev) => [newLog, ...prev]);

    if (params.delivered && params.reportId !== 'TEST-BEACON') {
      setReports((prev) =>
        prev.map((r) =>
          r.id === params.reportId
            ? {
                ...r,
                syncStatus: 'Sent',
                deliveryChannel: 'Mesh Relay',
                lastAttemptAt: new Date().toISOString(),
              }
            : r,
        ),
      );
      showToast(`Mesh delivered ${params.reportId} to Command Hub.`);
    } else if (params.delivered) {
      showToast(`Test beacon delivered via ${params.path.length - 1} hops.`);
    } else {
      showToast('Packet dropped. Switch to LoRa Mesh or DTN Store-and-Carry.');
    }
  };

  const handleResetDemo = () => {
    const fresh = resetDemoData();
    setReports(fresh.reports);
    setMeshNodes(fresh.nodes);
    setMeshLogs(fresh.logs);
    setCheckedSafetyIds([]);
    setNetworkMode('online');
    showToast('Demo state reset to baseline flood scenario.');
  };

  const pendingCount = reports.filter(
    (r) => r.syncStatus === 'Pending' || r.syncStatus === 'Failed',
  ).length;
  const effectiveOffline = !browserOnline || networkMode === 'offline';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-20 md:pb-10">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveView('volunteer')}
            className="font-display text-lg font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0 cursor-pointer"
          >
            ResQNet
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            {[
              {id: 'volunteer' as const, label: 'Volunteer Portal'},
              {id: 'command' as const, label: 'Command Hub'},
              {id: 'mesh' as const, label: 'Mesh Simulator'},
              {id: 'safety' as const, label: 'Safety Kit'},
              {id: 'network' as const, label: 'Network Sync'},
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === item.id
                    ? 'font-semibold text-slate-950 underline decoration-red-600 decoration-2 underline-offset-8'
                    : 'hover:text-slate-950'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton variant="header" />
            <button
              type="button"
              onClick={() => setActiveView('volunteer')}
              className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Report Incident
            </button>
          </div>
        </div>
      </header>

      {/* Workspace Connectivity & Install Toolbar (below header) */}
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className="font-semibold text-slate-900">
              {effectiveOffline
                ? 'Offline Mode — Reports Save Locally'
                : networkMode === 'weak'
                  ? 'Weak Signal Mode'
                  : 'Connected — Auto-Sync Active'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Outbox: {pendingCount} queued
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex items-center rounded-lg bg-slate-100 p-0.5"
              role="group"
              aria-label="Simulate connection mode"
            >
              {[
                {id: 'online' as const, label: 'Online', icon: Wifi},
                {id: 'weak' as const, label: 'Weak', icon: SignalLow},
                {id: 'offline' as const, label: 'Blackout', icon: CloudOff},
              ].map((m) => {
                const Icon = m.icon;
                const active = networkMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setNetworkMode(m.id)}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? m.id === 'offline'
                          ? 'bg-red-600 text-white'
                          : m.id === 'weak'
                            ? 'bg-amber-600 text-white'
                            : 'bg-white text-slate-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            <PWAInstallButton variant="toolbar" />
          </div>
        </div>
      </div>

      {/* Main Content Workspace */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {activeView === 'volunteer' && (
          <VolunteerPortal
            reports={reports}
            networkMode={networkMode}
            browserOnline={browserOnline}
            checkedSafetyIds={checkedSafetyIds}
            onToggleSafetyCheck={handleToggleSafetyCheck}
            onSubmitReport={handleSubmitReport}
            onRetryReport={handleRetryReport}
            onSyncAllPending={() => syncPendingReports(true)}
            onRelayViaMesh={handleRelayViaMesh}
          />
        )}

        {activeView === 'command' && (
          <CommandResponseHub
            reports={reports}
            onAssignUnit={handleAssignUnit}
            onUpdateDispatchStatus={handleUpdateDispatchStatus}
          />
        )}

        {activeView === 'mesh' && (
          <MeshCommSimulator
            nodes={meshNodes}
            logs={meshLogs}
            reports={reports}
            selectedReportIdForRelay={relayTargetId}
            onToggleNode={handleToggleMeshNode}
            onResetNodes={() => {
              const fresh = resetDemoData();
              setMeshNodes(fresh.nodes);
              showToast('Mesh nodes restored to baseline.');
            }}
            onSimulateTransmit={handleSimulateMeshTransmit}
          />
        )}

        {activeView === 'safety' && (
          <OfflineSafetyCard
            checkedIds={checkedSafetyIds}
            onToggleCheck={handleToggleSafetyCheck}
          />
        )}

        {activeView === 'network' && (
          <NetworkResiliencePanel
            networkMode={networkMode}
            browserOnline={browserOnline}
            reports={reports}
            onChangeNetworkMode={setNetworkMode}
            onSyncAllPending={() => syncPendingReports(true)}
            onResetDemo={handleResetDemo}
          />
        )}
      </main>

      {/* Non-intrusive Feedback Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 right-4 z-50 max-w-sm rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-xs font-medium text-white shadow-lg md:bottom-6"
        >
          {toastMessage}
        </div>
      )}

      {/* Mobile Bottom Thumb-Zone Navigation Bar (<= 64px, fits <= 15% mobile sticky cap) */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid h-16 grid-cols-5 items-center border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe md:hidden"
      >
        {[
          {id: 'volunteer' as const, label: 'Report', icon: FilePlus2},
          {id: 'command' as const, label: 'Command', icon: Activity},
          {id: 'mesh' as const, label: 'Mesh', icon: Radio},
          {id: 'safety' as const, label: 'Safety', icon: ShieldAlert},
          {id: 'network' as const, label: 'Sync', icon: Signal},
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveView(tab.id)}
              className={`flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                active ? 'text-red-600 font-semibold' : 'text-slate-600'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

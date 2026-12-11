import React, {useCallback, useEffect, useRef, useState} from 'react';
import {CommandResponseHub} from './components/CommandResponseHub';
import {MeshCommSimulator} from './components/MeshCommSimulator';
import {OverviewDashboard} from './components/OverviewDashboard';
import {PWAInstallButton} from './components/PWAInstallButton';
import {SavedReportsUpdates} from './components/SavedReportsUpdates';
import {VolunteerPortal} from './components/VolunteerPortal';
import {formatTemplate, I18nProvider, useI18n} from './contexts/I18nContext';
import {FLOOD_SAFETY_INSTRUCTIONS} from './data/safetyAndZones';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {
  checkAndRecordBadgeRateLimit,
  computeReportSeal,
  DEFAULT_VOLUNTEER_BADGE,
  detectClockMismatch,
  loadVolunteerBadge,
  MANAGER_PASSCODE,
  saveVolunteerBadge,
  verifyReportSeal,
} from './lib/security';
import {
  findRouteToCoordinator,
  generateReportId,
  loadCheckedSafetyIds,
  loadDeliveryLogs,
  loadNetworkLinks,
  loadNetworkMode,
  loadNetworkNodes,
  loadPendingFieldUpdates,
  loadReports,
  loadSimConditions,
  loadVisibleFieldUpdates,
  mergeFieldUpdates,
  reportToFieldUpdate,
  resetAllDemoData,
  resetNetworkTopology,
  saveCheckedSafetyIds,
  saveDeliveryLogs,
  saveNetworkLinks,
  saveNetworkMode,
  saveNetworkNodes,
  savePendingFieldUpdates,
  saveReports,
  saveSimConditions,
  saveVisibleFieldUpdates,
} from './lib/storage';
import {SUPPORTED_LANGUAGES} from './types/i18n';
import {
  DeliveryAttemptLog,
  DisasterReport,
  DispatchStatus,
  FieldUpdateItem,
  GeoCoordinates,
  NetworkLink,
  NetworkNode,
  NetworkSimMode,
  SimConditions,
  SourceNodeId,
  UrgencyLevel,
  VoiceClipAttachment,
} from './types/resqnet';

export type ActiveView = 'overview' | 'volunteer' | 'outbox' | 'network' | 'coordinator';

function AppContent() {
  const {lang, t, talkbackOn, changeLanguage, toggleTalkback, speakNow, speakOnTap, localizeReport} =
    useI18n();
  const browserOnline = useOnlineStatus();
  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [reports, setReports] = useState<DisasterReport[]>(() => loadReports());
  const [networkMode, setNetworkMode] = useState<NetworkSimMode>(() => loadNetworkMode());
  const [checkedSafetyIds, setCheckedSafetyIds] = useState<string[]>(() =>
    loadCheckedSafetyIds(),
  );
  const [nodes, setNodes] = useState<NetworkNode[]>(() => loadNetworkNodes());
  const [links, setLinks] = useState<NetworkLink[]>(() => loadNetworkLinks());
  const [simConditions, setSimConditions] = useState<SimConditions>(() => loadSimConditions());
  const [deliveryLogs, setDeliveryLogs] = useState<DeliveryAttemptLog[]>(() =>
    loadDeliveryLogs(),
  );
  const [visibleFieldUpdates, setVisibleFieldUpdates] = useState<FieldUpdateItem[]>(() =>
    loadVisibleFieldUpdates(),
  );
  const [pendingFieldUpdates, setPendingFieldUpdates] = useState<FieldUpdateItem[]>(() =>
    loadPendingFieldUpdates(),
  );
  const [volunteerBadgeId, setVolunteerBadgeId] = useState<string>(() => loadVolunteerBadge());
  const [managerUnlocked, setManagerUnlocked] = useState<boolean>(false);
  const [dismissedTamperIds, setDismissedTamperIds] = useState<string[]>([]);
  const [activeTransit, setActiveTransit] = useState<{
    reportId: string;
    path: NetworkNode['id'][];
    stepIndex: number;
  } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const inFlightIdsRef = useRef<Set<string>>(new Set());

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3800);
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
    saveNetworkNodes(nodes);
  }, [nodes]);

  useEffect(() => {
    saveNetworkLinks(links);
  }, [links]);

  useEffect(() => {
    saveSimConditions(simConditions);
  }, [simConditions]);

  useEffect(() => {
    saveDeliveryLogs(deliveryLogs);
  }, [deliveryLogs]);

  useEffect(() => {
    saveVisibleFieldUpdates(visibleFieldUpdates);
  }, [visibleFieldUpdates]);

  useEffect(() => {
    savePendingFieldUpdates(pendingFieldUpdates);
  }, [pendingFieldUpdates]);

  useEffect(() => {
    saveVolunteerBadge(volunteerBadgeId);
  }, [volunteerBadgeId]);

  const hasVolunteerConnection =
    browserOnline &&
    networkMode !== 'offline' &&
    (findRouteToCoordinator('node-a', nodes, links, networkMode, browserOnline) !== null ||
      findRouteToCoordinator('node-b', nodes, links, networkMode, browserOnline) !== null);

  const pushFieldUpdate = useCallback(
    (item: FieldUpdateItem) => {
      const liveConnected =
        browserOnline &&
        networkMode !== 'offline' &&
        (findRouteToCoordinator('node-a', nodes, links, networkMode, browserOnline) !== null ||
          findRouteToCoordinator('node-b', nodes, links, networkMode, browserOnline) !== null);

      if (liveConnected) {
        setVisibleFieldUpdates((prev) => mergeFieldUpdates(prev, [item]));
      } else {
        setPendingFieldUpdates((prev) => mergeFieldUpdates(prev, [item]));
      }
    },
    [browserOnline, networkMode, nodes, links],
  );

  useEffect(() => {
    if (!hasVolunteerConnection || pendingFieldUpdates.length === 0) return;

    const timer = setTimeout(() => {
      const count = pendingFieldUpdates.length;
      setVisibleFieldUpdates((prev) => mergeFieldUpdates(prev, pendingFieldUpdates));
      setPendingFieldUpdates([]);
      showToast(formatTemplate(t.fieldUpdates.syncedNowToast, {count}));
      speakNow(t.fieldUpdates.syncedNowSpeech);
    }, 450);

    return () => clearTimeout(timer);
  }, [hasVolunteerConnection, pendingFieldUpdates, showToast, speakNow, t]);

  const appendLog = useCallback((log: DeliveryAttemptLog) => {
    setDeliveryLogs((prev) => [log, ...prev]);
  }, []);

  const buildSafetySpeech = useCallback(() => {
    const stepsText = FLOOD_SAFETY_INSTRUCTIONS.map((item, idx) => {
      const s = t.safety.steps[item.id];
      return `${idx + 1}. ${s.title}. ${s.detail}`;
    }).join(' ');
    return `${t.speech.safetyIntro} ${stepsText}`;
  }, [t]);

  const dispatchThroughSimulator = useCallback(
    (
      report: DisasterReport,
      options: {
        isAutoForward?: boolean;
        isTestBeacon?: boolean;
        isInitialSubmit?: boolean;
        simulateTamper?: boolean;
      } = {},
    ) => {
      if (inFlightIdsRef.current.has(report.id)) return;

      const localizedTitle = localizeReport(report).title;

      if (!options.isTestBeacon) {
        const existing = reports.find((r) => r.id === report.id);
        if (existing && existing.syncStatus === 'Sent') {
          setReports((prev) =>
            prev.map((r) =>
              r.id === report.id
                ? {...r, duplicateAttempts: (r.duplicateAttempts ?? 0) + 1}
                : r,
            ),
          );
          showToast(formatTemplate(t.speech.duplicatePrevented, {id: report.id}));
          return;
        }
      }

      const routeIds = findRouteToCoordinator(
        report.sourceNodeId,
        nodes,
        links,
        networkMode,
        browserOnline,
      );

      const routeLabels = routeIds
        ? routeIds.map((id) => t.network.nodeLabels[id]?.full ?? id)
        : [];

      if (!routeIds) {
        if (!options.isTestBeacon) {
          setReports((prev) =>
            prev.map((r) =>
              r.id === report.id
                ? {
                    ...r,
                    syncStatus: 'Pending',
                    lastAttemptAt: new Date().toISOString(),
                  }
                : r,
            ),
          );
          showToast(formatTemplate(t.speech.reportQueuedToast, {id: report.id}));
          if (!options.isAutoForward) {
            const savedConfirm = formatTemplate(t.speech.reportSavedOffline, {id: report.id});
            speakNow(`${savedConfirm} ${buildSafetySpeech()}`);
          }
        } else {
          appendLog({
            id: `LOG-${Date.now()}`,
            timestamp: new Date().toISOString(),
            reportId: report.id,
            reportTitle: localizedTitle,
            path: [],
            delivered: false,
            reason: t.speech.simAllOffReason,
            delayMs: 0,
          });
          showToast(t.speech.allPathsOffToast);
          speakNow(t.speech.allPathsOffToast);
        }
        return;
      }

      inFlightIdsRef.current.add(report.id);

      if (!options.isTestBeacon) {
        setReports((prev) =>
          prev.map((r) =>
            r.id === report.id
              ? {
                  ...r,
                  syncStatus: 'Sending',
                  lastAttemptAt: new Date().toISOString(),
                }
              : r,
          ),
        );
      }

      const totalDelay = Math.max(150, simConditions.delayMs);
      const stepDelay = Math.max(80, Math.floor(totalDelay / routeIds.length));

      routeIds.forEach((_, idx) => {
        setTimeout(() => {
          setActiveTransit({
            reportId: report.id,
            path: routeIds,
            stepIndex: idx,
          });
        }, idx * stepDelay);
      });

      setTimeout(() => {
        inFlightIdsRef.current.delete(report.id);
        setActiveTransit((curr) => (curr?.reportId === report.id ? null : curr));

        const effectiveLossPct =
          networkMode === 'weak'
            ? Math.max(simConditions.packetLossPct, 40)
            : simConditions.packetLossPct;

        const dropped = Math.random() * 100 < effectiveLossPct;
        const isDirect = routeIds.length === 2;

        if (dropped) {
          if (!options.isTestBeacon) {
            setReports((prev) =>
              prev.map((r) =>
                r.id === report.id
                  ? {
                      ...r,
                      syncStatus: 'Failed',
                      routePath: routeLabels,
                      lastAttemptAt: new Date().toISOString(),
                      retryCount: r.retryCount + 1,
                    }
                  : r,
              ),
            );
          }
          appendLog({
            id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            timestamp: new Date().toISOString(),
            reportId: report.id,
            reportTitle: localizedTitle,
            path: routeLabels,
            delivered: false,
            reason: formatTemplate(t.speech.simDroppedReason, {pct: effectiveLossPct}),
            delayMs: totalDelay,
          });
          showToast(formatTemplate(t.speech.reportDroppedToast, {id: report.id}));
          if (!options.isTestBeacon) {
            speakNow(formatTemplate(t.speech.reportFailed, {id: report.id}));
          }
          return;
        }

        const channel = options.isAutoForward
          ? 'Auto-Forward'
          : isDirect
            ? 'Direct Line'
            : 'Relay Detour';
        const receivedTimestamp = new Date().toISOString();

        if (!options.isTestBeacon) {
          const arrivedReport: DisasterReport = options.simulateTamper
            ? {
                ...report,
                title: `${report.title} [ALTERED]`,
                peopleAffected: report.peopleAffected + 15,
              }
            : report;

          if (!verifyReportSeal(arrivedReport)) {
            setReports((prev) =>
              prev.map((r) =>
                r.id === report.id
                  ? {
                      ...r,
                      title: arrivedReport.title,
                      peopleAffected: arrivedReport.peopleAffected,
                      syncStatus: 'Failed',
                      tamperDetected: true,
                      tamperedAt: receivedTimestamp,
                      routePath: routeLabels,
                      lastAttemptAt: receivedTimestamp,
                    }
                  : r,
              ),
            );
            appendLog({
              id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              timestamp: receivedTimestamp,
              reportId: report.id,
              reportTitle: arrivedReport.title,
              path: routeLabels,
              delivered: false,
              reason: t.security.tamperLogReason,
              delayMs: totalDelay,
            });
            showToast(t.security.tamperBlockedToast);
            speakNow(t.security.tamperBlockedSpeech);
            return;
          }

          const clockMismatch =
            arrivedReport.clockMismatch ||
            detectClockMismatch(arrivedReport.createdAt, receivedTimestamp);

          setReports((prev) =>
            prev.map((r) => {
              if (r.id !== report.id) return r;
              if (r.syncStatus === 'Sent') {
                return {...r, duplicateAttempts: (r.duplicateAttempts ?? 0) + 1};
              }
              return {
                ...r,
                syncStatus: 'Sent',
                receivedAt: r.receivedAt ?? receivedTimestamp,
                routePath: routeLabels,
                deliveryChannel: channel,
                lastAttemptAt: receivedTimestamp,
                clockMismatch,
              };
            }),
          );

          pushFieldUpdate(
            reportToFieldUpdate(
              {
                ...arrivedReport,
                syncStatus: 'Sent',
                receivedAt: arrivedReport.receivedAt ?? receivedTimestamp,
                routePath: routeLabels,
                deliveryChannel: channel,
                lastAttemptAt: receivedTimestamp,
                clockMismatch,
              },
              'delivered',
              receivedTimestamp,
            ),
          );
        }

        appendLog({
          id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: receivedTimestamp,
          reportId: report.id,
          reportTitle: localizedTitle,
          path: routeLabels,
          delivered: true,
          reason: isDirect
            ? t.speech.simDirectReason
            : formatTemplate(t.speech.simDetourReason, {
                via: routeLabels.slice(1, -1).join(' -> '),
              }),
          delayMs: totalDelay,
        });

        showToast(
          isDirect
            ? formatTemplate(t.speech.reportDirectToast, {id: report.id})
            : formatTemplate(t.speech.reportDetourToast, {
                id: report.id,
                path: routeLabels.join(' -> '),
              }),
        );

        if (!options.isTestBeacon) {
          speakNow(
            isDirect
              ? formatTemplate(t.speech.reportSentDirectly, {id: report.id})
              : formatTemplate(t.speech.reportSentDetour, {id: report.id}),
          );
        }
      }, totalDelay);
    },
    [
      reports,
      nodes,
      links,
      networkMode,
      browserOnline,
      simConditions,
      appendLog,
      pushFieldUpdate,
      showToast,
      t,
      localizeReport,
      speakNow,
      buildSafetySpeech,
    ],
  );

  useEffect(() => {
    const pending = reports.filter((r) => r.syncStatus === 'Pending' && !r.tamperDetected);
    if (pending.length === 0) return;

    const runnable = pending.filter(
      (r) =>
        !inFlightIdsRef.current.has(r.id) &&
        findRouteToCoordinator(r.sourceNodeId, nodes, links, networkMode, browserOnline) !== null,
    );

    if (runnable.length === 0) return;

    const timer = setTimeout(() => {
      runnable.forEach((r) => {
        dispatchThroughSimulator(r, {isAutoForward: true});
      });
    }, 350);

    return () => clearTimeout(timer);
  }, [reports, nodes, links, networkMode, browserOnline, dispatchThroughSimulator]);

  const handleChangeNetworkMode = (mode: NetworkSimMode) => {
    setNetworkMode(mode);
    if (mode === 'online') {
      speakNow(t.speech.modeChangedOnline);
    } else if (mode === 'weak') {
      speakNow(t.speech.modeChangedWeak);
    } else {
      speakNow(t.speech.modeChangedOffline);
    }
  };

  const handleNavigate = (view: ActiveView, spokenLabel?: string) => {
    setActiveView(view);
    setMobileMenuOpen(false);
    if (spokenLabel) {
      speakOnTap(spokenLabel);
    }
  };

  const handleSubmitReport = (input: {
    volunteerBadgeId: string;
    title: string;
    description: string;
    locationText: string;
    zoneId: string;
    coordinates?: GeoCoordinates;
    urgency: UrgencyLevel;
    peopleAffected: number;
    sourceNodeId: SourceNodeId;
    voiceClip?: VoiceClipAttachment;
  }): {report?: DisasterReport; blockedReason?: string} => {
    const cleanBadge =
      input.volunteerBadgeId.trim() || volunteerBadgeId.trim() || DEFAULT_VOLUNTEER_BADGE;
    const rateCheck = checkAndRecordBadgeRateLimit(cleanBadge);
    if (!rateCheck.allowed) {
      showToast(t.security.spamWaitWarning);
      return {blockedReason: t.security.spamWaitWarning};
    }

    const now = new Date().toISOString();
    let candidateId = generateReportId();
    while (reports.some((r) => r.id === candidateId)) {
      candidateId = generateReportId();
    }

    const baseDraft = {
      id: candidateId,
      volunteerBadgeId: cleanBadge,
      title: input.title,
      description: input.description,
      locationText: input.locationText,
      urgency: input.urgency,
      peopleAffected: input.peopleAffected,
      createdAt: now,
      voiceClip: input.voiceClip,
    };

    const newReport: DisasterReport = {
      ...baseDraft,
      zoneId: input.zoneId,
      coordinates: input.coordinates,
      receivedAt: undefined,
      statusUpdatedAt: now,
      syncStatus: 'Pending',
      dispatchStatus: 'Unassigned',
      sourceNodeId: input.sourceNodeId,
      deliveryChannel: 'Direct Line',
      lastAttemptAt: now,
      retryCount: 0,
      duplicateAttempts: 0,
      isLocalSubmission: true,
      securitySeal: computeReportSeal(baseDraft),
      tamperDetected: false,
      clockMismatch: detectClockMismatch(now, now),
    };

    setReports((prev) => [newReport, ...prev]);

    setTimeout(() => {
      dispatchThroughSimulator(newReport, {isAutoForward: false, isInitialSubmit: true});
    }, 50);

    return {report: newReport};
  };

  const handleRetryReport = (id: string) => {
    const target = reports.find((r) => r.id === id);
    if (!target || target.tamperDetected) return;
    speakOnTap(t.volunteer.trySendingAgain);
    dispatchThroughSimulator(target, {isAutoForward: false});
  };

  const handleSyncAllPending = () => {
    const waiting = reports.filter(
      (r) => !r.tamperDetected && (r.syncStatus === 'Pending' || r.syncStatus === 'Failed'),
    );
    if (waiting.length === 0) return;
    speakOnTap(t.volunteer.sendAllWaiting);
    waiting.forEach((r) => dispatchThroughSimulator(r, {isAutoForward: false}));
  };

  const handleSendTestMessage = (sourceNode: SourceNodeId) => {
    const btnLabel = sourceNode === 'node-a' ? t.network.testNodeABtn : t.network.testNodeBBtn;
    speakOnTap(btnLabel);
    const now = new Date().toISOString();
    const draft = {
      id: `TEST-${Math.floor(100 + Math.random() * 900)}`,
      volunteerBadgeId,
      title:
        sourceNode === 'node-a' ? t.speech.testSignalTitleA : t.speech.testSignalTitleB,
      description: t.speech.testSignalDesc,
      locationText: t.speech.testSignalLocation,
      urgency: 'Medium' as const,
      peopleAffected: 1,
      createdAt: now,
    };
    const testReport: DisasterReport = {
      ...draft,
      zoneId: 'custom',
      syncStatus: 'Pending',
      dispatchStatus: 'Unassigned',
      sourceNodeId: sourceNode,
      deliveryChannel: 'Direct Line',
      retryCount: 0,
      isLocalSubmission: false,
      securitySeal: computeReportSeal(draft),
    };
    dispatchThroughSimulator(testReport, {isTestBeacon: true});
  };

  const handleSimulateTamperedMessage = () => {
    const pathA = findRouteToCoordinator('node-a', nodes, links, networkMode, browserOnline);
    const pathB = findRouteToCoordinator('node-b', nodes, links, networkMode, browserOnline);
    const sourceNode: SourceNodeId | null = pathA ? 'node-a' : pathB ? 'node-b' : null;
    if (!sourceNode) {
      showToast(t.security.tamperOfflineNotice);
      speakNow(t.security.tamperOfflineNotice);
      return;
    }

    const now = new Date().toISOString();
    let candidateId = generateReportId();
    while (reports.some((r) => r.id === candidateId)) {
      candidateId = generateReportId();
    }

    const baseDraft = {
      id: candidateId,
      volunteerBadgeId,
      title: 'Sealed supply request from riverside',
      description: 'Need 4 clean water drums and medical kit delivered before dusk.',
      locationText: 'Riverside Village (North)',
      urgency: 'High' as const,
      peopleAffected: 4,
      createdAt: now,
    };

    const tamperedCandidate: DisasterReport = {
      ...baseDraft,
      zoneId: 'sector-4',
      statusUpdatedAt: now,
      syncStatus: 'Pending',
      dispatchStatus: 'Unassigned',
      sourceNodeId: sourceNode,
      deliveryChannel: 'Relay Detour',
      lastAttemptAt: now,
      retryCount: 0,
      duplicateAttempts: 0,
      isLocalSubmission: false,
      securitySeal: computeReportSeal(baseDraft),
      tamperDetected: false,
    };

    setReports((prev) => [tamperedCandidate, ...prev]);
    setTimeout(() => {
      dispatchThroughSimulator(tamperedCandidate, {
        isAutoForward: false,
        simulateTamper: true,
      });
    }, 50);
  };

  const handleSimulateClockMismatch = () => {
    const pathA = findRouteToCoordinator('node-a', nodes, links, networkMode, browserOnline);
    const pathB = findRouteToCoordinator('node-b', nodes, links, networkMode, browserOnline);
    const sourceNode: SourceNodeId | null = pathA ? 'node-a' : pathB ? 'node-b' : null;
    if (!sourceNode) {
      showToast(t.security.tamperOfflineNotice);
      speakNow(t.security.tamperOfflineNotice);
      return;
    }

    const futureIso = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString();
    const now = new Date().toISOString();
    let candidateId = generateReportId();
    while (reports.some((r) => r.id === candidateId)) {
      candidateId = generateReportId();
    }

    const baseDraft = {
      id: candidateId,
      volunteerBadgeId,
      title: 'Boat pickup requested near bridge',
      description: 'Phone clock is set ahead; family waiting by higher bridge steps.',
      locationText: 'Main River Bridge',
      urgency: 'High' as const,
      peopleAffected: 3,
      createdAt: futureIso,
    };

    const clockReport: DisasterReport = {
      ...baseDraft,
      zoneId: 'bridge-12',
      statusUpdatedAt: now,
      syncStatus: 'Pending',
      dispatchStatus: 'Unassigned',
      sourceNodeId: sourceNode,
      deliveryChannel: 'Direct Line',
      lastAttemptAt: now,
      retryCount: 0,
      duplicateAttempts: 0,
      isLocalSubmission: false,
      securitySeal: computeReportSeal(baseDraft),
      tamperDetected: false,
      clockMismatch: true,
    };

    setReports((prev) => [clockReport, ...prev]);
    showToast(t.security.clockSimToast);
    speakNow(t.security.clockSimSpeech);
    setTimeout(() => {
      dispatchThroughSimulator(clockReport, {isAutoForward: false});
    }, 50);
  };

  const handleUnlockManager = (passcode: string): boolean => {
    if (passcode.trim() === MANAGER_PASSCODE) {
      setManagerUnlocked(true);
      showToast(t.security.unlockedStatusBadge);
      speakNow(t.security.unlockedSpeech);
      return true;
    }
    return false;
  };

  const handleLockManager = () => {
    setManagerUnlocked(false);
    speakNow(t.security.lockedSpeech);
  };

  const handleDismissTamperAlert = (reportId: string) => {
    setDismissedTamperIds((prev) => (prev.includes(reportId) ? prev : [...prev, reportId]));
    speakOnTap(t.security.dismissAlertBtn);
  };

  const handleAssignUnit = (reportId: string, unit: string) => {
    if (!managerUnlocked) {
      showToast(t.security.controlsLockedBanner);
      speakNow(t.security.controlsLockedBanner);
      return;
    }
    const now = new Date().toISOString();
    const target = reports.find((r) => r.id === reportId);
    setReports((prev) =>
      prev.map((r) =>
        r.id === reportId
          ? {
              ...r,
              assignedUnit: unit,
              dispatchStatus: r.dispatchStatus === 'Unassigned' ? 'Assigned' : r.dispatchStatus,
              statusUpdatedAt: now,
            }
          : r,
      ),
    );
    if (target) {
      pushFieldUpdate(
        reportToFieldUpdate(
          {
            ...target,
            assignedUnit: unit,
            dispatchStatus:
              target.dispatchStatus === 'Unassigned' ? 'Assigned' : target.dispatchStatus,
            statusUpdatedAt: now,
          },
          'assigned',
          now,
        ),
      );
    }
    const localizedUnit = t.manager.units[unit] ?? unit;
    const msg = formatTemplate(t.speech.teamAssigned, {unit: localizedUnit, id: reportId});
    showToast(msg);
    speakNow(msg);
  };

  const handleUpdateDispatchStatus = (reportId: string, status: DispatchStatus) => {
    if (!managerUnlocked) {
      showToast(t.security.controlsLockedBanner);
      speakNow(t.security.controlsLockedBanner);
      return;
    }
    const now = new Date().toISOString();
    const target = reports.find((r) => r.id === reportId);
    setReports((prev) =>
      prev.map((r) =>
        r.id === reportId ? {...r, dispatchStatus: status, statusUpdatedAt: now} : r,
      ),
    );
    if (target) {
      pushFieldUpdate(
        reportToFieldUpdate(
          {...target, dispatchStatus: status, statusUpdatedAt: now},
          'status',
          now,
        ),
      );
    }
    const localizedStatus = t.manager.statuses[status] ?? status;
    speakNow(formatTemplate(t.speech.statusUpdated, {id: reportId, status: localizedStatus}));
  };

  const handleToggleSafetyCheck = (id: string) => {
    setCheckedSafetyIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      const step = t.safety.steps[id];
      if (step) {
        const doneState = next.includes(id) ? t.safety.doneBadge : t.safety.markDone;
        speakOnTap(`${step.title}. ${doneState}`);
      }
      return next;
    });
  };

  const handleToggleNode = (nodeId: NetworkNode['id']) => {
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id !== nodeId) return n;
        const nextOnline = !n.online;
        const localizedNode = t.network.nodeLabels[nodeId]?.full ?? n.label;
        const stateWord = nextOnline ? t.speech.onWord : t.speech.offWord;
        speakOnTap(formatTemplate(t.speech.nodeToggled, {node: localizedNode, state: stateWord}));
        return {...n, online: nextOnline};
      }),
    );
  };

  const handleToggleLink = (linkId: string) => {
    setLinks((prev) =>
      prev.map((l) => {
        if (l.id !== linkId) return l;
        const nextOnline = !l.online;
        const fromName = t.network.nodeLabels[l.from]?.short ?? l.from;
        const toName = t.network.nodeLabels[l.to]?.short ?? l.to;
        const stateWord = nextOnline ? t.speech.onWord : t.speech.offWord;
        speakOnTap(
          formatTemplate(t.speech.linkToggled, {
            link: `${fromName} - ${toName}`,
            state: stateWord,
          }),
        );
        return {...l, online: nextOnline};
      }),
    );
  };

  const handleResetNetwork = () => {
    const fresh = resetNetworkTopology();
    setNodes(fresh.nodes);
    setLinks(fresh.links);
    setNetworkMode(fresh.mode);
    setSimConditions(fresh.conditions);
    showToast(t.speech.networkRestored);
    speakNow(t.speech.networkRestored);
  };

  const handleResetDemo = () => {
    const fresh = resetAllDemoData();
    setReports(fresh.reports);
    setDeliveryLogs(fresh.logs);
    setVisibleFieldUpdates(fresh.visibleUpdates);
    setPendingFieldUpdates(fresh.pendingUpdates);
    setDismissedTamperIds([]);
    setNodes(fresh.nodes);
    setLinks(fresh.links);
    setNetworkMode(fresh.mode);
    setSimConditions(fresh.conditions);
    setCheckedSafetyIds([]);
    showToast(t.speech.demoRestoredToast);
    speakNow(t.speech.demoRestoredToast);
  };

  const pendingCount = reports.filter(
    (r) =>
      !r.tamperDetected &&
      (r.syncStatus === 'Pending' || r.syncStatus === 'Failed' || r.syncStatus === 'Sending'),
  ).length;
  const effectiveOffline = !browserOnline || networkMode === 'offline';

  const navItems: {id: ActiveView; label: string}[] = [
    {id: 'overview', label: t.common.navOverview},
    {id: 'volunteer', label: t.common.navVolunteer},
    {id: 'outbox', label: t.common.navOutbox},
    {id: 'network', label: t.common.navNetwork},
    {id: 'coordinator', label: t.common.navManager},
  ];

  const connectionLabel = effectiveOffline
    ? t.common.statusOffline
    : networkMode === 'weak'
      ? t.common.statusWeak
      : t.common.statusOnline;

  const sidebarContent = (isMobileDrawer: boolean) => (
    <div className="flex h-full flex-col justify-between bg-[#202923] text-white p-5">
      <div>
        <div className="flex items-start justify-between gap-3 border-b border-[#344038] pb-5">
          <button
            type="button"
            onClick={() => handleNavigate('overview', t.common.brandFull)}
            className="text-left cursor-pointer"
          >
            <span className="block text-[20px] font-bold leading-snug text-white">
              {t.common.brandFull}
            </span>
          </button>
          {isMobileDrawer && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                speakOnTap(t.common.closeMenuBtn);
              }}
              className="min-h-[44px] shrink-0 rounded-xl border border-[#455449] bg-[#2B372F] px-3.5 py-2 text-[14px] font-bold text-white hover:bg-[#36443B] cursor-pointer"
            >
              {t.common.closeMenuBtn}
            </button>
          )}
        </div>

        <nav aria-label="Primary Navigation" className="mt-5 space-y-2">
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id, item.label)}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full min-h-[50px] items-center justify-between gap-2 rounded-xl px-4 py-3 text-left text-[16px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#526B59] text-white font-bold'
                    : 'text-[#E3E7E4] hover:bg-[#2B372F] hover:text-white'
                }`}
              >
                <span className="leading-snug">{item.label}</span>
                {item.id === 'outbox' && pendingCount > 0 && (
                  <span className="shrink-0 rounded-lg bg-[#C18B42] px-2.5 py-0.5 font-mono text-[14px] font-bold text-white tabular-nums">
                    {pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Compact Live Status Summary at Bottom of Sidebar */}
      <div className="mt-6 rounded-xl border border-[#344038] bg-[#29342D] p-4 space-y-3">
        <p className="text-[14px] font-bold text-[#B8C4BC]">{t.common.sidebarStatusTitle}</p>

        <div className="flex items-center justify-between gap-2 text-[14px]">
          <span className="text-[#D4DCD6]">{t.common.sidebarConnectionLabel}</span>
          <span
            className={`font-bold ${
              effectiveOffline
                ? 'text-[#E69793]'
                : networkMode === 'weak'
                  ? 'text-[#E6BA73]'
                  : 'text-[#9AC0A4]'
            }`}
          >
            {connectionLabel}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 text-[14px]">
          <span className="text-[#D4DCD6]">{t.common.sidebarWaitingLabel}</span>
          <span className="font-mono font-bold text-white tabular-nums">{pendingCount}</span>
        </div>

        <div className="border-t border-[#38463D] pt-2.5 text-[14px] font-semibold text-[#9AC0A4]">
          {t.common.sidebarOfflineReady}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F3F2ED] text-[#202923]">
      {/* Fixed Deep Charcoal Left Sidebar on Desktop (lg+) */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-72 lg:flex-col border-r border-[#171E19]">
        {sidebarContent(false)}
      </aside>

      {/* Mobile & Tablet Top Charcoal Bar with Menu Button */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#171E19] bg-[#202923] px-4 text-white lg:hidden">
        <button
          type="button"
          onClick={() => handleNavigate('overview', t.common.brandFull)}
          className="truncate text-left text-[18px] font-bold text-white cursor-pointer"
        >
          {t.common.brandFull}
        </button>

        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(true);
            speakOnTap(t.common.menuBtn);
          }}
          className="min-h-[44px] shrink-0 rounded-xl bg-[#526B59] px-5 py-2 text-[16px] font-bold text-white hover:bg-[#425848] whitespace-nowrap cursor-pointer"
        >
          {t.common.menuBtn}
        </button>
      </header>

      {/* Mobile & Tablet Slide-Over Sidebar Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={t.common.menuBtn}
        >
          <div className="w-80 max-w-[85vw] h-full shadow-2xl">{sidebarContent(true)}</div>
          <div
            className="flex-1 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Main Content Shell (Offset by Sidebar Width on Desktop) */}
      <div className="flex min-h-screen flex-col lg:pl-72">
        {/* Clean Pure White Top Header Bar: Language Switcher + Voice Talkback + Connection Mode */}
        <div className="border-b border-[#E3E5DF] bg-white">
          <div className="mx-auto max-w-6xl space-y-3 px-4 py-3.5 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                className="flex flex-wrap items-center gap-2"
                role="group"
                aria-label={t.common.languageBarLabel}
              >
                <span className="mr-1 text-[14px] font-bold text-[#718477]">
                  {t.common.languageBarLabel}:
                </span>
                {SUPPORTED_LANGUAGES.map((option) => {
                  const active = lang === option.code;
                  return (
                    <button
                      key={option.code}
                      type="button"
                      onClick={() => changeLanguage(option.code)}
                      aria-pressed={active}
                      className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-[15px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'border-[#202923] bg-[#202923] text-white'
                          : 'border-[#E3E5DF] bg-[#F3F2ED] text-[#202923] hover:bg-[#E7E9E2]'
                      }`}
                    >
                      {option.nativeLabel}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={toggleTalkback}
                aria-pressed={talkbackOn}
                className={`min-h-[46px] rounded-xl border-2 px-4 py-2 text-[15px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  talkbackOn
                    ? 'border-[#526B59] bg-[#526B59] text-white hover:bg-[#425848]'
                    : 'border-[#202923] bg-white text-[#202923] hover:bg-[#F3F2ED]'
                }`}
              >
                {talkbackOn ? t.common.voiceTalkbackOn : t.common.voiceTalkbackOff}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E3E5DF] pt-3">
              <div className="flex flex-wrap items-center gap-3 text-[14px]">
                <span
                  className={`rounded-lg border px-3 py-1.5 font-bold ${
                    effectiveOffline
                      ? 'border-[#E3B8B5] bg-[#FBF2F1] text-[#A94D48]'
                      : networkMode === 'weak'
                        ? 'border-[#E7CFA7] bg-[#FDF7EE] text-[#8F6325]'
                        : 'border-[#C3D3C7] bg-[#EDF3EE] text-[#354B3C]'
                  }`}
                >
                  {effectiveOffline
                    ? t.common.bannerOffline
                    : networkMode === 'weak'
                      ? t.common.bannerWeak
                      : t.common.bannerOnline}
                </span>
                <span className="font-mono text-[14px] font-bold text-[#202923] tabular-nums">
                  {t.common.waitingToSendCount}: {pendingCount}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div
                  className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#E3E5DF] bg-[#F3F2ED] p-1"
                  role="group"
                  aria-label={t.common.sidebarConnectionLabel}
                >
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
                        onClick={() => handleChangeNetworkMode(m.id)}
                        className={`min-h-[40px] rounded-lg px-3.5 py-1.5 text-[14px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? m.id === 'offline'
                              ? 'bg-[#A94D48] text-white'
                              : m.id === 'weak'
                                ? 'bg-[#C18B42] text-white'
                                : 'bg-[#526B59] text-white'
                            : 'text-[#202923] hover:bg-white'
                        }`}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>

                <PWAInstallButton variant="toolbar" />
              </div>
            </div>
          </div>
        </div>

        {/* Main Workspace Canvas */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {activeView === 'overview' && (
            <OverviewDashboard
              reports={reports}
              nodes={nodes}
              links={links}
              networkMode={networkMode}
              browserOnline={browserOnline}
              checkedSafetyIds={checkedSafetyIds}
              onToggleSafetyCheck={handleToggleSafetyCheck}
              onNavigate={(view) => {
                const labels: Record<ActiveView, string> = {
                  overview: t.common.navOverview,
                  volunteer: t.common.navVolunteer,
                  outbox: t.common.navOutbox,
                  network: t.common.navNetwork,
                  coordinator: t.common.navManager,
                };
                handleNavigate(view, labels[view]);
              }}
              onResetDemo={handleResetDemo}
            />
          )}

          {activeView === 'volunteer' && (
            <VolunteerPortal
              reports={reports}
              nodes={nodes}
              links={links}
              networkMode={networkMode}
              browserOnline={browserOnline}
              checkedSafetyIds={checkedSafetyIds}
              volunteerBadgeId={volunteerBadgeId}
              onChangeVolunteerBadgeId={setVolunteerBadgeId}
              onToggleSafetyCheck={handleToggleSafetyCheck}
              onSubmitReport={handleSubmitReport}
              onOpenNetworkMap={() => handleNavigate('network', t.common.navNetwork)}
              onOpenSavedReports={() => handleNavigate('outbox', t.common.navOutbox)}
            />
          )}

          {activeView === 'outbox' && (
            <SavedReportsUpdates
              reports={reports}
              fieldUpdates={visibleFieldUpdates}
              pendingFieldUpdatesCount={pendingFieldUpdates.length}
              hasVolunteerConnection={hasVolunteerConnection}
              onRetryReport={handleRetryReport}
              onSyncAllPending={handleSyncAllPending}
              onGoToSendForm={() => handleNavigate('volunteer', t.common.navVolunteer)}
            />
          )}

          {activeView === 'network' && (
            <MeshCommSimulator
              nodes={nodes}
              links={links}
              networkMode={networkMode}
              browserOnline={browserOnline}
              simConditions={simConditions}
              logs={deliveryLogs}
              reports={reports}
              activeTransit={activeTransit}
              onChangeNetworkMode={handleChangeNetworkMode}
              onChangeSimConditions={setSimConditions}
              onToggleNode={handleToggleNode}
              onToggleLink={handleToggleLink}
              onResetNetwork={handleResetNetwork}
              onSendTestMessage={handleSendTestMessage}
              onSimulateTamperedMessage={handleSimulateTamperedMessage}
              onSimulateClockMismatch={handleSimulateClockMismatch}
              onGoToVolunteerForm={() => handleNavigate('volunteer', t.common.navVolunteer)}
            />
          )}

          {activeView === 'coordinator' && (
            <CommandResponseHub
              reports={reports}
              managerUnlocked={managerUnlocked}
              dismissedTamperIds={dismissedTamperIds}
              onUnlockManager={handleUnlockManager}
              onLockManager={handleLockManager}
              onDismissTamperAlert={handleDismissTamperAlert}
              onAssignUnit={handleAssignUnit}
              onUpdateDispatchStatus={handleUpdateDispatchStatus}
            />
          )}
        </main>
      </div>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border border-[#344038] bg-[#202923] px-5 py-3.5 text-[15px] font-bold text-white shadow-xl"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <AppContent />
    </I18nProvider>
  );
}

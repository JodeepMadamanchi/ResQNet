import React, {useCallback, useEffect, useRef, useState} from 'react';
import {CommandResponseHub} from './components/CommandResponseHub';
import {OverviewDashboard} from './components/OverviewDashboard';
import {PWAInstallButton} from './components/PWAInstallButton';
import {SavedReportsUpdates} from './components/SavedReportsUpdates';
import {VolunteerPortal} from './components/VolunteerPortal';
import {formatTemplate, I18nProvider, useI18n} from './contexts/I18nContext';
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
  generateReportId,
  loadCheckedSafetyIds,
  loadPendingFieldUpdates,
  loadReports,
  loadVisibleFieldUpdates,
  mergeFieldUpdates,
  reportToFieldUpdate,
  resetAllDemoData,
  saveCheckedSafetyIds,
  savePendingFieldUpdates,
  saveReports,
  saveVisibleFieldUpdates,
} from './lib/storage';
import {SUPPORTED_LANGUAGES} from './types/i18n';
import {
  DisasterReport,
  DispatchStatus,
  FieldUpdateItem,
  GeoCoordinates,
  UrgencyLevel,
  VoiceClipAttachment,
} from './types/resqnet';

export type ActiveView = 'overview' | 'volunteer' | 'outbox' | 'coordinator';

function AppContent() {
  const {lang, t, changeLanguage} = useI18n();
  const browserOnline = useOnlineStatus();
  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [reports, setReports] = useState<DisasterReport[]>(() => loadReports());
  const [checkedSafetyIds, setCheckedSafetyIds] = useState<string[]>(() =>
    loadCheckedSafetyIds(),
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
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const inFlightIdsRef = useRef<Set<string>>(new Set());
  const prevBrowserOnlineRef = useRef<boolean>(browserOnline);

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
    saveCheckedSafetyIds(checkedSafetyIds);
  }, [checkedSafetyIds]);

  useEffect(() => {
    saveVisibleFieldUpdates(visibleFieldUpdates);
  }, [visibleFieldUpdates]);

  useEffect(() => {
    savePendingFieldUpdates(pendingFieldUpdates);
  }, [pendingFieldUpdates]);

  useEffect(() => {
    saveVolunteerBadge(volunteerBadgeId);
  }, [volunteerBadgeId]);

  const hasVolunteerConnection = browserOnline;

  useEffect(() => {
    if (prevBrowserOnlineRef.current === browserOnline) return;
    prevBrowserOnlineRef.current = browserOnline;
    if (browserOnline) {
      showToast(t.speech.modeChangedOnline);
    } else {
      showToast(t.speech.modeChangedOffline);
    }
  }, [browserOnline, showToast, t.speech.modeChangedOffline, t.speech.modeChangedOnline]);

  const pushFieldUpdate = useCallback(
    (item: FieldUpdateItem) => {
      if (browserOnline) {
        setVisibleFieldUpdates((prev) => mergeFieldUpdates(prev, [item]));
      } else {
        setPendingFieldUpdates((prev) => mergeFieldUpdates(prev, [item]));
      }
    },
    [browserOnline],
  );

  useEffect(() => {
    if (!hasVolunteerConnection || pendingFieldUpdates.length === 0) return;

    const timer = setTimeout(() => {
      const count = pendingFieldUpdates.length;
      setVisibleFieldUpdates((prev) => mergeFieldUpdates(prev, pendingFieldUpdates));
      setPendingFieldUpdates([]);
      showToast(formatTemplate(t.fieldUpdates.syncedNowToast, {count}));
    }, 450);

    return () => clearTimeout(timer);
  }, [hasVolunteerConnection, pendingFieldUpdates, showToast, t]);

  const dispatchDirectly = useCallback(
    (
      report: DisasterReport,
      options: {
        isAutoForward?: boolean;
        isInitialSubmit?: boolean;
      } = {},
    ) => {
      if (inFlightIdsRef.current.has(report.id)) return;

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

      const deviceOnline =
        browserOnline && (typeof navigator === 'undefined' || navigator.onLine);

      if (!deviceOnline) {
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
        return;
      }

      inFlightIdsRef.current.add(report.id);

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

      setTimeout(() => {
        inFlightIdsRef.current.delete(report.id);

        const receivedTimestamp = new Date().toISOString();

        if (!verifyReportSeal(report)) {
          setReports((prev) =>
            prev.map((r) =>
              r.id === report.id
                ? {
                    ...r,
                    syncStatus: 'Failed',
                    tamperDetected: true,
                    tamperedAt: receivedTimestamp,
                    lastAttemptAt: receivedTimestamp,
                  }
                : r,
            ),
          );
          showToast(t.security.tamperBlockedToast);
          return;
        }

        const channel = options.isAutoForward ? 'Auto-Forward' : 'Direct';
        const clockMismatch =
          report.clockMismatch || detectClockMismatch(report.createdAt, receivedTimestamp);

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
              deliveryChannel: channel,
              lastAttemptAt: receivedTimestamp,
              clockMismatch,
            };
          }),
        );

        pushFieldUpdate(
          reportToFieldUpdate(
            {
              ...report,
              syncStatus: 'Sent',
              receivedAt: report.receivedAt ?? receivedTimestamp,
              deliveryChannel: channel,
              lastAttemptAt: receivedTimestamp,
              clockMismatch,
            },
            'delivered',
            receivedTimestamp,
          ),
        );

        showToast(formatTemplate(t.speech.reportDirectToast, {id: report.id}));
      }, 450);
    },
    [reports, browserOnline, pushFieldUpdate, showToast, t],
  );

  useEffect(() => {
    if (!browserOnline) return;

    const pending = reports.filter(
      (r) => r.syncStatus === 'Pending' && !r.tamperDetected && !inFlightIdsRef.current.has(r.id),
    );
    if (pending.length === 0) return;

    const timer = setTimeout(() => {
      pending.forEach((r) => {
        dispatchDirectly(r, {isAutoForward: true});
      });
    }, 350);

    return () => clearTimeout(timer);
  }, [reports, browserOnline, dispatchDirectly]);

  const handleNavigate = (view: ActiveView) => {
    setActiveView(view);
    setMobileMenuOpen(false);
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
      deliveryChannel: 'Direct',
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
      dispatchDirectly(newReport, {isAutoForward: false, isInitialSubmit: true});
    }, 50);

    return {report: newReport};
  };

  const handleRetryReport = (id: string) => {
    const target = reports.find((r) => r.id === id);
    if (!target || target.tamperDetected) return;
    dispatchDirectly(target, {isAutoForward: false});
  };

  const handleSyncAllPending = () => {
    const waiting = reports.filter(
      (r) => !r.tamperDetected && (r.syncStatus === 'Pending' || r.syncStatus === 'Failed'),
    );
    if (waiting.length === 0) return;
    waiting.forEach((r) => dispatchDirectly(r, {isAutoForward: false}));
  };

  const handleUnlockManager = (passcode: string): boolean => {
    if (passcode.trim() === MANAGER_PASSCODE) {
      setManagerUnlocked(true);
      showToast(t.security.unlockedStatusBadge);
      return true;
    }
    return false;
  };

  const handleLockManager = () => {
    setManagerUnlocked(false);
  };

  const handleDismissTamperAlert = (reportId: string) => {
    setDismissedTamperIds((prev) => (prev.includes(reportId) ? prev : [...prev, reportId]));
  };

  const handleAssignUnit = (reportId: string, unit: string) => {
    if (!managerUnlocked) {
      showToast(t.security.controlsLockedBanner);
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
  };

  const handleUpdateDispatchStatus = (reportId: string, status: DispatchStatus) => {
    if (!managerUnlocked) {
      showToast(t.security.controlsLockedBanner);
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
    showToast(formatTemplate(t.speech.statusUpdated, {id: reportId, status: localizedStatus}));
  };

  const handleToggleSafetyCheck = (id: string) => {
    setCheckedSafetyIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleResetDemo = () => {
    const fresh = resetAllDemoData();
    setReports(fresh.reports);
    setVisibleFieldUpdates(fresh.visibleUpdates);
    setPendingFieldUpdates(fresh.pendingUpdates);
    setDismissedTamperIds([]);
    setCheckedSafetyIds([]);
    showToast(t.speech.demoRestoredToast);
  };

  const pendingCount = reports.filter(
    (r) =>
      !r.tamperDetected &&
      (r.syncStatus === 'Pending' || r.syncStatus === 'Failed' || r.syncStatus === 'Sending'),
  ).length;
  const effectiveOffline = !browserOnline;

  const navItems: {id: ActiveView; label: string}[] = [
    {id: 'overview', label: t.common.navOverview},
    {id: 'volunteer', label: t.common.navVolunteer},
    {id: 'outbox', label: t.common.navOutbox},
    {id: 'coordinator', label: t.common.navManager},
  ];

  const connectionLabel = effectiveOffline ? t.common.statusOffline : t.common.statusOnline;

  const sidebarContent = (isMobileDrawer: boolean) => (
    <div className="flex h-full flex-col justify-between bg-[#202923] text-white p-5">
      <div>
        <div className="flex items-start justify-between gap-3 border-b border-[#344038] pb-5">
          <button
            type="button"
            onClick={() => handleNavigate('overview')}
            className="text-left cursor-pointer"
          >
            <span className="block text-[20px] font-bold leading-snug text-white">
              {t.common.brandFull}
            </span>
          </button>
          {isMobileDrawer && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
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
                onClick={() => handleNavigate(item.id)}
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
            className={`rounded-md px-2.5 py-0.5 text-[14px] font-bold text-white ${
              effectiveOffline ? 'bg-[#A94D48]' : 'bg-[#526B59]'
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
          onClick={() => handleNavigate('overview')}
          className="truncate text-left text-[18px] font-bold text-white cursor-pointer"
        >
          {t.common.brandFull}
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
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
        {/* Clean Pure White Top Header Bar: Language Switcher + Connection Status */}
        <div className="border-b border-[#E3E5DF] bg-white">
          <div className="mx-auto max-w-6xl space-y-3 px-4 py-3.5 sm:px-6 lg:px-8">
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

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E3E5DF] pt-3">
              <div className="flex flex-wrap items-center gap-3 text-[14px]">
                <span
                  className={`rounded-lg px-3 py-1.5 font-bold text-white ${
                    effectiveOffline ? 'bg-[#A94D48]' : 'bg-[#526B59]'
                  }`}
                >
                  {connectionLabel}
                </span>
                <span className="font-mono text-[14px] font-bold text-[#202923] tabular-nums">
                  {t.common.waitingToSendCount}: {pendingCount}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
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
              browserOnline={browserOnline}
              checkedSafetyIds={checkedSafetyIds}
              onToggleSafetyCheck={handleToggleSafetyCheck}
              onNavigate={(view) => handleNavigate(view)}
              onResetDemo={handleResetDemo}
            />
          )}

          {activeView === 'volunteer' && (
            <VolunteerPortal
              reports={reports}
              browserOnline={browserOnline}
              checkedSafetyIds={checkedSafetyIds}
              volunteerBadgeId={volunteerBadgeId}
              onChangeVolunteerBadgeId={setVolunteerBadgeId}
              onToggleSafetyCheck={handleToggleSafetyCheck}
              onSubmitReport={handleSubmitReport}
              onOpenSavedReports={() => handleNavigate('outbox')}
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
              onGoToSendForm={() => handleNavigate('volunteer')}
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

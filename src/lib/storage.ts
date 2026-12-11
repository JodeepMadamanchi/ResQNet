import {INITIAL_REPORTS} from '../data/safetyAndZones';
import {
  DisasterReport,
  DispatchStatus,
  FieldUpdateItem,
  PriorityEvaluation,
  UrgencyLevel,
} from '../types/resqnet';
import {
  clearRateLimitHistory,
  computeReportSeal,
  DEFAULT_VOLUNTEER_BADGE,
  detectClockMismatch,
} from './security';

const REPORTS_KEY = 'resqnet_reports_v5';
const CHECKLIST_KEY = 'resqnet_safety_checked_v5';
const VISIBLE_UPDATES_KEY = 'resqnet_visible_updates_v5';
const PENDING_UPDATES_KEY = 'resqnet_pending_updates_v5';

export const STALE_THRESHOLD_MINUTES = 15;

export function generateReportId(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  const year = new Date().getFullYear();
  return `RQ-${year}-${num}`;
}

/**
 * Ensures no duplicate Report IDs ever exist in state or storage.
 */
export function deduplicateReports(reports: DisasterReport[]): DisasterReport[] {
  const seen = new Map<string, DisasterReport>();
  for (const r of reports) {
    if (!seen.has(r.id)) {
      seen.set(r.id, r);
    }
  }
  return Array.from(seen.values());
}

/**
 * Smart Priority Scoring:
 * Urgency Level + Number of People Affected + Age of Report (older waiting reports rise higher)
 */
export function calculatePriorityScore(
  report: DisasterReport,
  nowMs: number = Date.now(),
): PriorityEvaluation {
  const urgencyPointsMap: Record<UrgencyLevel, number> = {
    Low: 15,
    Medium: 30,
    High: 50,
    Critical: 75,
  };
  const urgencyPoints = urgencyPointsMap[report.urgency];
  const peoplePoints = Math.min(40, Math.max(1, report.peopleAffected) * 2);

  const ageMinutes = Math.max(
    0,
    Math.floor((nowMs - new Date(report.createdAt).getTime()) / 60000),
  );
  // Older waiting reports gradually climb (+1 point every 2 minutes, capped at +45)
  const agePoints =
    report.dispatchStatus === 'Resolved' ? 0 : Math.min(45, Math.floor(ageMinutes / 2));

  const score = urgencyPoints + peoplePoints + agePoints;

  let label: UrgencyLevel = 'Low';
  if (score >= 95) label = 'Critical';
  else if (score >= 68) label = 'High';
  else if (score >= 40) label = 'Medium';

  const ageText = ageMinutes > 0 ? `waiting ${ageMinutes}m` : 'just written';
  const peopleText = `${report.peopleAffected} ${report.peopleAffected === 1 ? 'person' : 'people'}`;
  const explanation =
    report.dispatchStatus === 'Resolved'
      ? `Urgency (${report.urgency}, +${urgencyPoints}) + ${peopleText} (+${peoplePoints}) · Help finished.`
      : `Urgency (${report.urgency}, +${urgencyPoints}) + ${peopleText} (+${peoplePoints}) + ${ageText} (+${agePoints}).`;

  return {
    score,
    label,
    explanation,
    urgencyPoints,
    peoplePoints,
    agePoints,
    ageMinutes,
  };
}

export function isReportStale(
  report: DisasterReport,
  nowMs: number = Date.now(),
): boolean {
  if (report.dispatchStatus === 'Resolved') return false;
  const referenceIso = report.statusUpdatedAt ?? report.createdAt;
  const minutesSinceUpdate = (nowMs - new Date(referenceIso).getTime()) / 60000;
  return minutesSinceUpdate >= STALE_THRESHOLD_MINUTES;
}

export function getMinutesAgo(iso: string, nowMs: number = Date.now()): number {
  return Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 60000));
}

const SAMPLE_BADGES_BY_ID: Record<string, string> = {
  'RQ-2026-4108': 'Volunteer #101 — Ravi',
  'RQ-2026-4119': 'Volunteer #102 — Priya',
  'RQ-2026-4125': 'Volunteer #103 — Kiran',
  'RQ-2026-4132': 'Volunteer #101 — Ravi',
};

function hydrateReportSecurity(report: DisasterReport): DisasterReport {
  const badge = report.volunteerBadgeId || SAMPLE_BADGES_BY_ID[report.id] || DEFAULT_VOLUNTEER_BADGE;
  const withBadge: DisasterReport = {
    ...report,
    volunteerBadgeId: badge,
  };
  const seal = report.securitySeal || computeReportSeal(withBadge);
  const clockMismatch =
    report.clockMismatch ??
    detectClockMismatch(withBadge.createdAt, withBadge.receivedAt ?? withBadge.lastAttemptAt);

  return {
    ...withBadge,
    securitySeal: seal,
    clockMismatch,
  };
}

export function loadReports(): DisasterReport[] {
  try {
    const raw = localStorage.getItem(REPORTS_KEY);
    if (!raw) {
      const seeded = INITIAL_REPORTS.map(hydrateReportSecurity);
      localStorage.setItem(REPORTS_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as DisasterReport[];
    return Array.isArray(parsed)
      ? deduplicateReports(parsed).map(hydrateReportSecurity)
      : INITIAL_REPORTS.map(hydrateReportSecurity);
  } catch {
    return INITIAL_REPORTS.map(hydrateReportSecurity);
  }
}

export function saveReports(reports: DisasterReport[]): void {
  try {
    localStorage.setItem(REPORTS_KEY, JSON.stringify(deduplicateReports(reports)));
  } catch {
    // ignore storage quota errors
  }
}

export function loadCheckedSafetyIds(): string[] {
  try {
    const raw = localStorage.getItem(CHECKLIST_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function saveCheckedSafetyIds(ids: string[]): void {
  try {
    localStorage.setItem(CHECKLIST_KEY, JSON.stringify(ids));
  } catch {
    // ignore
  }
}


export function reportToFieldUpdate(
  report: DisasterReport,
  updateKind: FieldUpdateItem['updateKind'] = 'delivered',
  updatedAt?: string,
): FieldUpdateItem {
  return {
    reportId: report.id,
    volunteerBadgeId: report.volunteerBadgeId ?? SAMPLE_BADGES_BY_ID[report.id] ?? DEFAULT_VOLUNTEER_BADGE,
    title: report.title,
    description: report.description,
    locationText: report.locationText,
    zoneId: report.zoneId,
    peopleAffected: report.peopleAffected,
    urgency: report.urgency,
    dispatchStatus: report.dispatchStatus,
    assignedUnit: report.assignedUnit,
    voiceClip: report.voiceClip,
    securitySeal: report.securitySeal,
    clockMismatch: report.clockMismatch,
    updatedAt: updatedAt ?? report.statusUpdatedAt ?? report.receivedAt ?? report.createdAt,
    updateKind,
  };
}

export function buildInitialFieldUpdates(): FieldUpdateItem[] {
  return INITIAL_REPORTS.filter((r) => r.syncStatus === 'Sent')
    .map((r) => hydrateReportSecurity(r))
    .map((r) => reportToFieldUpdate(r, r.assignedUnit ? 'assigned' : 'delivered'))
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export function mergeFieldUpdates(
  existing: FieldUpdateItem[],
  incoming: FieldUpdateItem[],
): FieldUpdateItem[] {
  const byId = new Map<string, FieldUpdateItem>();
  for (const item of existing) {
    byId.set(item.reportId, item);
  }
  for (const item of incoming) {
    const prev = byId.get(item.reportId);
    if (!prev || new Date(item.updatedAt).getTime() >= new Date(prev.updatedAt).getTime()) {
      byId.set(item.reportId, item);
    }
  }
  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );
}

export function loadVisibleFieldUpdates(): FieldUpdateItem[] {
  try {
    const raw = localStorage.getItem(VISIBLE_UPDATES_KEY);
    if (!raw) {
      const initial = buildInitialFieldUpdates();
      localStorage.setItem(VISIBLE_UPDATES_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as FieldUpdateItem[];
    return Array.isArray(parsed) ? parsed : buildInitialFieldUpdates();
  } catch {
    return buildInitialFieldUpdates();
  }
}

export function saveVisibleFieldUpdates(updates: FieldUpdateItem[]): void {
  try {
    localStorage.setItem(VISIBLE_UPDATES_KEY, JSON.stringify(updates.slice(0, 40)));
  } catch {
    // ignore storage errors
  }
}

export function loadPendingFieldUpdates(): FieldUpdateItem[] {
  try {
    const raw = localStorage.getItem(PENDING_UPDATES_KEY);
    const parsed = raw ? (JSON.parse(raw) as FieldUpdateItem[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePendingFieldUpdates(updates: FieldUpdateItem[]): void {
  try {
    localStorage.setItem(PENDING_UPDATES_KEY, JSON.stringify(updates.slice(0, 40)));
  } catch {
    // ignore storage errors
  }
}

export function resetAllDemoData() {
  const seededReports = INITIAL_REPORTS.map(hydrateReportSecurity);
  const initialUpdates = buildInitialFieldUpdates();
  clearRateLimitHistory();
  saveReports(seededReports);
  saveCheckedSafetyIds([]);
  saveVisibleFieldUpdates(initialUpdates);
  savePendingFieldUpdates([]);
  return {
    reports: seededReports,
    visibleUpdates: initialUpdates,
    pendingUpdates: [] as FieldUpdateItem[],
  };
}

export function buildSmsPayload(report: DisasterReport): string {
  const created = new Date(report.createdAt).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const coords = report.coordinates
    ? ` (${report.coordinates.lat.toFixed(4)}, ${report.coordinates.lng.toFixed(4)})`
    : '';
  return [
    `RESQNET HELP [${report.urgency.toUpperCase()}]`,
    `Report ID: ${report.id}`,
    `Emergency: ${report.title}`,
    `Place: ${report.locationText}${coords}`,
    `People needing help: ${report.peopleAffected}`,
    `Time: ${created}`,
    `Details: ${report.description}`,
  ].join('\n');
}

export function buildSmsHref(report: DisasterReport, recipient = '112'): string {
  const body = encodeURIComponent(buildSmsPayload(report));
  const isIOS =
    typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);
  return isIOS ? `sms:${recipient}&body=${body}` : `sms:${recipient}?body=${body}`;
}

export function formatReportTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function getDispatchBadgeOrder(status: DispatchStatus): number {
  if (status === 'Unassigned') return 0;
  if (status === 'Assigned') return 1;
  if (status === 'In Progress') return 2;
  return 3;
}

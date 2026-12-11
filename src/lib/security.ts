import {DisasterReport} from '../types/resqnet';

export const DEFAULT_VOLUNTEER_BADGE = 'Volunteer #101 — Ravi';
export const VOLUNTEER_PIN = '1111';
export const MANAGER_PASSCODE = '1234';
export const SPAM_WINDOW_MS = 10_000;
export const SPAM_MAX_REPORTS = 3;
export const CLOCK_DRIFT_TOLERANCE_MS = 120_000; // 2 minutes

const VOLUNTEER_BADGE_KEY = 'resqnet_volunteer_badge_v5';
const RATE_LOG_KEY = 'resqnet_badge_rate_log_v5';

/**
 * Deterministic offline tamper-evident seal computed from immutable report fields + voice attachment.
 */
export function computeReportSeal(report: {
  id: string;
  volunteerBadgeId?: string;
  title: string;
  description: string;
  locationText: string;
  urgency: string;
  peopleAffected: number;
  createdAt: string;
  voiceClip?: {dataUrl: string; durationSec: number};
}): string {
  const voiceSig = report.voiceClip
    ? `${report.voiceClip.durationSec}:${report.voiceClip.dataUrl.length}:${report.voiceClip.dataUrl.slice(0, 32)}`
    : 'none';

  const canonical = [
    'RESQNET-SEAL-V1',
    report.id,
    report.volunteerBadgeId ?? DEFAULT_VOLUNTEER_BADGE,
    report.title,
    report.description,
    report.locationText,
    report.urgency,
    String(report.peopleAffected),
    report.createdAt,
    voiceSig,
  ].join('|');

  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < canonical.length; i++) {
    const code = canonical.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }

  const part1 = (h1 >>> 0).toString(16).toUpperCase().padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).toUpperCase().padStart(8, '0');
  return `SEAL-${part1.slice(0, 4)}-${part2.slice(0, 4)}`;
}

export function verifyReportSeal(report: DisasterReport): boolean {
  if (report.tamperDetected) return false;
  if (!report.securitySeal) return false;
  return report.securitySeal === computeReportSeal(report);
}

export function detectClockMismatch(
  createdAtIso: string,
  receivedAtIso?: string,
  nowMs: number = Date.now(),
): boolean {
  const createdMs = new Date(createdAtIso).getTime();
  if (!Number.isFinite(createdMs)) return true;

  // Created in the future beyond normal 2-minute tolerance
  if (createdMs > nowMs + CLOCK_DRIFT_TOLERANCE_MS) {
    return true;
  }

  if (receivedAtIso) {
    const receivedMs = new Date(receivedAtIso).getTime();
    if (Number.isFinite(receivedMs) && createdMs > receivedMs + CLOCK_DRIFT_TOLERANCE_MS) {
      return true;
    }
  }

  // Also flag implausibly old timestamps (> 30 days old)
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
  if (createdMs < nowMs - thirtyDaysMs) {
    return true;
  }

  return false;
}

export function loadVolunteerBadge(): string {
  try {
    const saved = localStorage.getItem(VOLUNTEER_BADGE_KEY);
    return saved && saved.trim() ? saved.trim() : DEFAULT_VOLUNTEER_BADGE;
  } catch {
    return DEFAULT_VOLUNTEER_BADGE;
  }
}

export function saveVolunteerBadge(badge: string): void {
  try {
    localStorage.setItem(VOLUNTEER_BADGE_KEY, badge.trim() || DEFAULT_VOLUNTEER_BADGE);
  } catch {
    // ignore
  }
}

function loadRateLog(): Record<string, number[]> {
  try {
    const raw = localStorage.getItem(RATE_LOG_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number[]>) : {};
  } catch {
    return {};
  }
}

function saveRateLog(log: Record<string, number[]>): void {
  try {
    localStorage.setItem(RATE_LOG_KEY, JSON.stringify(log));
  } catch {
    // ignore
  }
}

/**
 * Checks if a Volunteer Badge has exceeded 3 submissions within the last 10 seconds.
 * Returns { allowed: true } and records the timestamp if allowed, or { allowed: false, waitSec }.
 */
export function checkAndRecordBadgeRateLimit(
  badgeId: string,
  nowMs: number = Date.now(),
): {allowed: boolean; waitSec: number} {
  const key = (badgeId.trim() || DEFAULT_VOLUNTEER_BADGE).toLowerCase();
  const log = loadRateLog();
  const recent = (log[key] ?? []).filter((ts) => nowMs - ts < SPAM_WINDOW_MS);

  if (recent.length >= SPAM_MAX_REPORTS) {
    const oldestRecent = Math.min(...recent);
    const waitMs = Math.max(1000, SPAM_WINDOW_MS - (nowMs - oldestRecent));
    return {allowed: false, waitSec: Math.ceil(waitMs / 1000)};
  }

  log[key] = [...recent, nowMs];
  saveRateLog(log);
  return {allowed: true, waitSec: 0};
}

export function clearRateLimitHistory(): void {
  try {
    localStorage.removeItem(RATE_LOG_KEY);
  } catch {
    // ignore
  }
}

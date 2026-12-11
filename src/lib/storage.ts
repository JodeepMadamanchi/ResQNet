import {
  INITIAL_MESH_NODES,
  INITIAL_REPORTS,
} from '../data/safetyAndZones';
import {
  DisasterReport,
  DispatchStatus,
  MeshHopLog,
  MeshNode,
  NetworkSimMode,
} from '../types/resqnet';

const REPORTS_KEY = 'resqnet_reports_v1';
const NET_MODE_KEY = 'resqnet_network_mode_v1';
const CHECKLIST_KEY = 'resqnet_safety_checked_v1';
const MESH_NODES_KEY = 'resqnet_mesh_nodes_v1';
const MESH_LOGS_KEY = 'resqnet_mesh_logs_v1';

export function generateReportId(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  const year = new Date().getFullYear();
  return `RQ-${year}-${num}`;
}

export function loadReports(): DisasterReport[] {
  try {
    const raw = localStorage.getItem(REPORTS_KEY);
    if (!raw) {
      localStorage.setItem(REPORTS_KEY, JSON.stringify(INITIAL_REPORTS));
      return INITIAL_REPORTS;
    }
    const parsed = JSON.parse(raw) as DisasterReport[];
    return Array.isArray(parsed) ? parsed : INITIAL_REPORTS;
  } catch {
    return INITIAL_REPORTS;
  }
}

export function saveReports(reports: DisasterReport[]): void {
  try {
    localStorage.setItem(REPORTS_KEY, JSON.stringify(reports));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadNetworkMode(): NetworkSimMode {
  try {
    const saved = localStorage.getItem(NET_MODE_KEY) as NetworkSimMode | null;
    if (saved === 'online' || saved === 'weak' || saved === 'offline') {
      return saved;
    }
    return 'online';
  } catch {
    return 'online';
  }
}

export function saveNetworkMode(mode: NetworkSimMode): void {
  try {
    localStorage.setItem(NET_MODE_KEY, mode);
  } catch {
    // ignore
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

export function loadMeshNodes(): MeshNode[] {
  try {
    const raw = localStorage.getItem(MESH_NODES_KEY);
    if (!raw) {
      localStorage.setItem(MESH_NODES_KEY, JSON.stringify(INITIAL_MESH_NODES));
      return INITIAL_MESH_NODES;
    }
    return JSON.parse(raw) as MeshNode[];
  } catch {
    return INITIAL_MESH_NODES;
  }
}

export function saveMeshNodes(nodes: MeshNode[]): void {
  try {
    localStorage.setItem(MESH_NODES_KEY, JSON.stringify(nodes));
  } catch {
    // ignore
  }
}

export function loadMeshLogs(): MeshHopLog[] {
  try {
    const raw = localStorage.getItem(MESH_LOGS_KEY);
    return raw ? (JSON.parse(raw) as MeshHopLog[]) : [];
  } catch {
    return [];
  }
}

export function saveMeshLogs(logs: MeshHopLog[]): void {
  try {
    localStorage.setItem(MESH_LOGS_KEY, JSON.stringify(logs.slice(0, 25)));
  } catch {
    // ignore
  }
}

export function resetDemoData(): {
  reports: DisasterReport[];
  nodes: MeshNode[];
  logs: MeshHopLog[];
} {
  saveReports(INITIAL_REPORTS);
  saveMeshNodes(INITIAL_MESH_NODES);
  saveMeshLogs([]);
  saveCheckedSafetyIds([]);
  return {
    reports: INITIAL_REPORTS,
    nodes: INITIAL_MESH_NODES,
    logs: [],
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
    `RESQNET SOS [${report.urgency.toUpperCase()}]`,
    `ID: ${report.id}`,
    `Title: ${report.title}`,
    `Location: ${report.locationText}${coords}`,
    `Affected: ${report.peopleAffected} people`,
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
  if (status === 'Dispatched') return 1;
  return 2;
}

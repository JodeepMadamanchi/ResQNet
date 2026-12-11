export type UrgencyLevel = 'Low' | 'Medium' | 'High' | 'Critical';

export type SyncStatus = 'Pending' | 'Sent' | 'Failed';

export type DispatchStatus = 'Unassigned' | 'Dispatched' | 'Resolved';

export type NetworkSimMode = 'online' | 'weak' | 'offline';

export type MeshProtocol = 'cellular' | 'lora-mesh' | 'dtn-carry';

export type DeliveryChannel = 'Direct IP' | 'Auto-Sync' | 'SMS Fallback' | 'Mesh Relay';

export interface GeoCoordinates {
  lat: number;
  lng: number;
  accuracy?: number;
}

export interface DisasterReport {
  id: string;
  title: string;
  description: string;
  locationText: string;
  zoneId: string;
  coordinates?: GeoCoordinates;
  urgency: UrgencyLevel;
  peopleAffected: number;
  createdAt: string;
  syncStatus: SyncStatus;
  dispatchStatus: DispatchStatus;
  assignedUnit?: string;
  deliveryChannel: DeliveryChannel;
  lastAttemptAt?: string;
  retryCount: number;
  isLocalSubmission: boolean;
}

export interface SafetyChecklistItem {
  id: string;
  category: string;
  title: string;
  detail: string;
  priority: 'Immediate' | 'Important';
}

export interface EmergencyHelpline {
  id: string;
  agency: string;
  number: string;
  coverage: string;
  availableOfflineSms: boolean;
}

export interface FloodZoneOption {
  id: string;
  label: string;
  sector: string;
  x: number; // 0-100 SVG coordinate for tactical map
  y: number; // 0-100 SVG coordinate for tactical map
}

export interface MeshNode {
  id: string;
  label: string;
  role: 'volunteer' | 'tower' | 'repeater' | 'drone' | 'gateway' | 'hq';
  x: number; // percentage 0-100 on canvas
  y: number; // percentage 0-100 on canvas
  online: boolean;
  batteryPct: number;
  range: number; // percentage radius on canvas
}

export interface MeshHopLog {
  id: string;
  timestamp: string;
  reportId: string;
  protocol: MeshProtocol;
  path: string[];
  delivered: boolean;
  latencyMs: number;
  rssiDbm: number;
  note: string;
}

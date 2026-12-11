export type UrgencyLevel = 'Low' | 'Medium' | 'High' | 'Critical';

export type SyncStatus = 'Pending' | 'Sending' | 'Sent' | 'Failed';

export type DispatchStatus = 'Unassigned' | 'Assigned' | 'In Progress' | 'Resolved';

export type DeliveryChannel = 'Direct' | 'Auto-Forward' | 'SMS Backup';

export interface GeoCoordinates {
  lat: number;
  lng: number;
  accuracy?: number;
}

export interface VoiceClipAttachment {
  dataUrl: string;
  mimeType: string;
  durationSec: number;
  transcript?: string;
  recordedAt: string;
}

export interface DisasterReport {
  id: string;
  volunteerBadgeId?: string;
  title: string;
  description: string;
  locationText: string;
  zoneId: string;
  coordinates?: GeoCoordinates;
  urgency: UrgencyLevel;
  peopleAffected: number;
  createdAt: string;
  receivedAt?: string;
  statusUpdatedAt?: string;
  syncStatus: SyncStatus;
  dispatchStatus: DispatchStatus;
  assignedUnit?: string;
  deliveryChannel: DeliveryChannel;
  lastAttemptAt?: string;
  retryCount: number;
  duplicateAttempts?: number;
  isLocalSubmission: boolean;
  voiceClip?: VoiceClipAttachment;
  securitySeal?: string;
  tamperDetected?: boolean;
  tamperedAt?: string;
  clockMismatch?: boolean;
}

export interface FieldUpdateItem {
  reportId: string;
  volunteerBadgeId?: string;
  title: string;
  description: string;
  locationText: string;
  zoneId: string;
  peopleAffected: number;
  urgency: UrgencyLevel;
  dispatchStatus: DispatchStatus;
  assignedUnit?: string;
  voiceClip?: VoiceClipAttachment;
  securitySeal?: string;
  clockMismatch?: boolean;
  updatedAt: string;
  updateKind: 'delivered' | 'assigned' | 'status';
}

export interface PriorityEvaluation {
  score: number;
  label: UrgencyLevel;
  explanation: string;
  urgencyPoints: number;
  peoplePoints: number;
  agePoints: number;
  ageMinutes: number;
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
  dialNumbers?: {display: string; tel: string}[];
  coverage: string;
  availableOfflineSms: boolean;
}

export interface FloodZoneOption {
  id: string;
  label: string;
  sector: string;
  x: number;
  y: number;
}

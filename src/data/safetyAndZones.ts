import {
  DisasterReport,
  EmergencyHelpline,
  FloodZoneOption,
  MeshNode,
  SafetyChecklistItem,
} from '../types/resqnet';

export const FLOOD_ZONES: FloodZoneOption[] = [
  {id: 'sector-4', label: 'Sector 4 · Riverside Ward', sector: 'North Bank', x: 24, y: 28},
  {id: 'bridge-12', label: 'Bridge 12 · North Crossing', sector: 'River Crossing', x: 48, y: 24},
  {id: 'old-mill', label: 'Old Mill Relief Shelter', sector: 'High Ground East', x: 76, y: 32},
  {id: 'station-road', label: 'Station Road Underpass', sector: 'Central Basin', x: 42, y: 54},
  {id: 'harbor-ward', label: 'Harbor Ward · Dock 3', sector: 'South Delta', x: 28, y: 76},
  {id: 'greenfield', label: 'Greenfield School Evacuation Point', sector: 'South Ridge', x: 72, y: 72},
  {id: 'custom', label: 'Custom / Unlisted Location', sector: 'Field Coordinate', x: 52, y: 46},
];

export const QUICK_EMERGENCY_PRESETS = [
  {
    title: 'Family trapped on rooftop',
    urgency: 'Critical' as const,
    people: 5,
    description: 'Water level above ground floor doors. Adults and children waiting on roof with flashlight.',
  },
  {
    title: 'Roadway washed out / blocked',
    urgency: 'High' as const,
    people: 12,
    description: 'Fast-moving runoff has cut vehicle access. Ambulances need alternate high-ground route.',
  },
  {
    title: 'Medical evacuation needed',
    urgency: 'Critical' as const,
    people: 2,
    description: 'Elderly patient requiring oxygen and insulin transport before generator fuel runs out.',
  },
  {
    title: 'Power line down in standing water',
    urgency: 'High' as const,
    people: 8,
    description: 'Transformer pole tilted near flooded intersection. Street taped off; utility shutoff requested.',
  },
];

export const EMERGENCY_HELPLINES: EmergencyHelpline[] = [
  {
    id: 'national-112',
    agency: 'Unified Emergency Rescue (Police / Fire / Med)',
    number: '112',
    coverage: '24/7 Priority Dispatch & SMS SOS',
    availableOfflineSms: true,
  },
  {
    id: 'flood-control',
    agency: 'State Flood & River Control Room',
    number: '1070',
    coverage: 'Dam release alerts & boat dispatch',
    availableOfflineSms: true,
  },
  {
    id: 'ndrf-boat',
    agency: 'Swiftwater & Boat Rescue Desk',
    number: '1078',
    coverage: 'High-water evacuation & airlift coordination',
    availableOfflineSms: false,
  },
  {
    id: 'ambulance',
    agency: 'Emergency Medical Ambulance',
    number: '108',
    coverage: 'Trauma, dialysis, and maternity transfer',
    availableOfflineSms: false,
  },
];

export const FLOOD_SAFETY_INSTRUCTIONS: SafetyChecklistItem[] = [
  {
    id: 'safe-1',
    category: 'Immediate Survival',
    title: 'Move to the highest solid level immediately',
    detail:
      'Never stay in basements or ground-floor rooms as water rises. Avoid closed attics without roof access or a way out.',
    priority: 'Immediate',
  },
  {
    id: 'safe-2',
    category: 'Electrical & Gas',
    title: 'Cut main breaker and gas valve if dry and safe',
    detail:
      'Do not touch electrical panels while standing in water. Stay at least 10 meters clear of downed lines or submerged transformers.',
    priority: 'Immediate',
  },
  {
    id: 'safe-3',
    category: 'Water & Movement',
    title: 'Do not walk or drive through moving floodwater',
    detail:
      '15 cm of fast water can knock an adult down; 30 cm can float a vehicle. Use a sturdy pole to check depth only when evacuating.',
    priority: 'Immediate',
  },
  {
    id: 'safe-4',
    category: 'Signaling & Battery',
    title: 'Switch phone to Low Power Mode and signal visibly',
    detail:
      'Dim screen brightness, keep SMS ready for intermittent cell bursts, and hang a bright cloth or flash light at windows/rooftops.',
    priority: 'Important',
  },
  {
    id: 'safe-5',
    category: 'Hygiene & First Aid',
    title: 'Ration sealed drinking water and protect open wounds',
    detail:
      'Treat all floodwater as contaminated. Cover cuts with clean waterproof dressings and collect rainwater only in clean containers.',
    priority: 'Important',
  },
];

export const INITIAL_REPORTS: DisasterReport[] = [
  {
    id: 'RQ-2026-4108',
    title: 'Levee seepage near Bridge 12 approach',
    description:
      'Water overflowing culvert onto north lane. Two delivery vans stranded; occupants moved onto concrete parapet.',
    locationText: 'Bridge 12 · North Crossing (28.6448, 77.2167)',
    zoneId: 'bridge-12',
    coordinates: {lat: 28.6448, lng: 77.2167},
    urgency: 'High',
    peopleAffected: 4,
    createdAt: new Date(Date.now() - 1000 * 60 * 42).toISOString(),
    syncStatus: 'Sent',
    dispatchStatus: 'Dispatched',
    assignedUnit: 'Swiftwater Unit 2',
    deliveryChannel: 'Direct IP',
    lastAttemptAt: new Date(Date.now() - 1000 * 60 * 41).toISOString(),
    retryCount: 0,
    isLocalSubmission: false,
  },
  {
    id: 'RQ-2026-4119',
    title: 'Clinic backup generator at 20% fuel',
    description:
      'Lower floor flooded 40 cm. Four patients on oxygen concentrators need boat evacuation to Old Mill Shelter.',
    locationText: 'Sector 4 · Riverside Ward Clinic',
    zoneId: 'sector-4',
    coordinates: {lat: 28.6382, lng: 77.2094},
    urgency: 'Critical',
    peopleAffected: 9,
    createdAt: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
    syncStatus: 'Sent',
    dispatchStatus: 'Unassigned',
    deliveryChannel: 'Mesh Relay',
    lastAttemptAt: new Date(Date.now() - 1000 * 60 * 17).toISOString(),
    retryCount: 1,
    isLocalSubmission: false,
  },
  {
    id: 'RQ-2026-4125',
    title: 'Shelter drinking water stock running low',
    description:
      '75 evacuees arrived over the last hour. Need 200L potable water canisters and infant formula at main hall.',
    locationText: 'Old Mill Relief Shelter',
    zoneId: 'old-mill',
    coordinates: {lat: 28.6491, lng: 77.2345},
    urgency: 'Medium',
    peopleAffected: 75,
    createdAt: new Date(Date.now() - 1000 * 60 * 9).toISOString(),
    syncStatus: 'Sent',
    dispatchStatus: 'Unassigned',
    deliveryChannel: 'Auto-Sync',
    lastAttemptAt: new Date(Date.now() - 1000 * 60 * 8).toISOString(),
    retryCount: 0,
    isLocalSubmission: false,
  },
];

export const INITIAL_MESH_NODES: MeshNode[] = [
  {
    id: 'vol-field',
    label: 'Volunteer Device',
    role: 'volunteer',
    x: 14,
    y: 74,
    online: true,
    batteryPct: 68,
    range: 34,
  },
  {
    id: 'cell-tower',
    label: '4G Cell Tower North',
    role: 'tower',
    x: 42,
    y: 20,
    online: false, // Demonstrates blackout scenario cleanly!
    batteryPct: 0,
    range: 48,
  },
  {
    id: 'repeater-a',
    label: 'Solar Mesh Repeater A',
    role: 'repeater',
    x: 34,
    y: 58,
    online: true,
    batteryPct: 91,
    range: 36,
  },
  {
    id: 'repeater-b',
    label: 'Bridge Roof Repeater B',
    role: 'repeater',
    x: 56,
    y: 44,
    online: true,
    batteryPct: 84,
    range: 35,
  },
  {
    id: 'drone-relay',
    label: 'UAV Tether Relay',
    role: 'drone',
    x: 68,
    y: 70,
    online: true,
    batteryPct: 77,
    range: 38,
  },
  {
    id: 'shelter-gw',
    label: 'Shelter LoRa Gateway',
    role: 'gateway',
    x: 78,
    y: 34,
    online: true,
    batteryPct: 95,
    range: 36,
  },
  {
    id: 'command-hq',
    label: 'Command HQ',
    role: 'hq',
    x: 88,
    y: 52,
    online: true,
    batteryPct: 100,
    range: 36,
  },
];

export const RESCUE_UNITS = [
  'Boat Team Alpha',
  'Swiftwater Unit 2',
  'MedEvac Heli-1',
  'Utility & Line Crew',
  'Shelter Logistics Van',
];

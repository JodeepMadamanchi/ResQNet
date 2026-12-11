import {
  DisasterReport,
  EmergencyHelpline,
  FloodZoneOption,
  NetworkLink,
  NetworkNode,
  SafetyChecklistItem,
} from '../types/resqnet';

export const FLOOD_ZONES: FloodZoneOption[] = [
  {id: 'sector-4', label: 'Riverside Village (North)', sector: 'North Bank', x: 24, y: 28},
  {id: 'bridge-12', label: 'Main River Bridge', sector: 'River Crossing', x: 48, y: 24},
  {id: 'old-mill', label: 'Old Mill Relief Camp', sector: 'High Ground', x: 76, y: 32},
  {id: 'station-road', label: 'Market Road Underpass', sector: 'Town Center', x: 42, y: 54},
  {id: 'harbor-ward', label: 'South Farms & Boats', sector: 'South Delta', x: 28, y: 76},
  {id: 'greenfield', label: 'Village School Shelter', sector: 'East Hill', x: 72, y: 72},
  {id: 'custom', label: 'Other Location (Type Below)', sector: 'Custom Spot', x: 52, y: 46},
];

export const QUICK_EMERGENCY_PRESETS = [
  {
    title: 'Family stuck on house roof',
    urgency: 'Critical' as const,
    people: 5,
    description:
      'Water entered ground floor. Family is safe on the roof waving a cloth and needs a rescue boat.',
  },
  {
    title: 'Main road flooded and blocked',
    urgency: 'High' as const,
    people: 12,
    description:
      'Fast water washed over the road. Cars and tractors cannot pass; use the upper hill road.',
  },
  {
    title: 'Sick person needs hospital boat',
    urgency: 'Critical' as const,
    people: 2,
    description:
      'Elderly person needs medicine and oxygen transport before nightfall.',
  },
  {
    title: 'Fallen electric pole in water',
    urgency: 'High' as const,
    people: 8,
    description:
      'Electric pole fell near the crossing. People told to stay away; power needs to be shut off.',
  },
];

export const EMERGENCY_HELPLINES: EmergencyHelpline[] = [
  {
    id: 'national-112',
    agency: 'Main Emergency Help (Police / Fire / Rescue)',
    number: '112',
    coverage: 'Works 24/7 for calls and emergency SMS text',
    availableOfflineSms: true,
  },
  {
    id: 'flood-control',
    agency: 'Flood Control & Boat Rescue Room',
    number: '1070',
    coverage: 'Water level alerts and boat dispatch',
    availableOfflineSms: true,
  },
  {
    id: 'ndrf-boat',
    agency: 'Disaster Rescue Team',
    number: '1078',
    coverage: 'Roof rescue and relief camp support',
    availableOfflineSms: false,
  },
  {
    id: 'ambulance',
    agency: 'Medical Ambulance',
    number: '108',
    coverage: 'Emergency medical care and hospital transport',
    availableOfflineSms: false,
  },
];

export const FLOOD_SAFETY_INSTRUCTIONS: SafetyChecklistItem[] = [
  {
    id: 'safe-1',
    category: 'Right Now',
    title: 'Go to higher ground or an upper floor',
    detail:
      'Do not stay in low rooms if water is rising. Move up to a strong roof or high floor where rescuers can see you.',
    priority: 'Immediate',
  },
  {
    id: 'safe-2',
    category: 'Power Safety',
    title: 'Turn off main electricity switch if dry',
    detail:
      'Never touch switches while standing in water. Stay far away from fallen wires or flooded electric poles.',
    priority: 'Immediate',
  },
  {
    id: 'safe-3',
    category: 'Walking & Driving',
    title: 'Do not walk or drive into moving water',
    detail:
      'Even knee-deep fast water can sweep people and vehicles away. Wait for rescue or take dry high paths only.',
    priority: 'Immediate',
  },
  {
    id: 'safe-4',
    category: 'Phone & Signals',
    title: 'Save phone battery and wave bright cloth',
    detail:
      'Lower screen brightness to save battery. Hang a bright cloth or shine a torch from the roof so boats spot you.',
    priority: 'Important',
  },
  {
    id: 'safe-5',
    category: 'Water & Health',
    title: 'Drink only sealed or boiled water',
    detail:
      'Keep floodwater away from cuts and food. Use clean rainwater or bottled water only.',
    priority: 'Important',
  },
];

export const INITIAL_NETWORK_NODES: NetworkNode[] = [
  {
    id: 'node-a',
    shortLabel: 'Volunteer A',
    label: 'Volunteer Phone A',
    role: 'volunteer',
    x: 16,
    y: 26,
    online: true,
  },
  {
    id: 'node-b',
    shortLabel: 'Volunteer B',
    label: 'Volunteer Phone B',
    role: 'volunteer',
    x: 16,
    y: 74,
    online: true,
  },
  {
    id: 'node-c',
    shortLabel: 'Helper C',
    label: 'Helper Station C',
    role: 'relay',
    x: 50,
    y: 22,
    online: true,
  },
  {
    id: 'node-d',
    shortLabel: 'Helper D',
    label: 'Helper Station D',
    role: 'relay',
    x: 50,
    y: 78,
    online: true,
  },
  {
    id: 'node-e',
    shortLabel: 'Rescue E',
    label: 'Rescue Manager Center E',
    role: 'hq',
    x: 84,
    y: 50,
    online: true,
  },
];

export const INITIAL_NETWORK_LINKS: NetworkLink[] = [
  {id: 'a-e', from: 'node-a', to: 'node-e', label: 'Direct Line A -> E', online: true},
  {id: 'b-e', from: 'node-b', to: 'node-e', label: 'Direct Line B -> E', online: true},
  {id: 'a-c', from: 'node-a', to: 'node-c', label: 'A -> Helper C', online: true},
  {id: 'c-e', from: 'node-c', to: 'node-e', label: 'Helper C -> E', online: true},
  {id: 'b-d', from: 'node-b', to: 'node-d', label: 'B -> Helper D', online: true},
  {id: 'd-e', from: 'node-d', to: 'node-e', label: 'Helper D -> E', online: true},
  {id: 'c-d', from: 'node-c', to: 'node-d', label: 'Helper C <-> D', online: true},
];

export const RESCUE_UNITS = [
  'Boat Rescue Team 1',
  'Medical Unit',
  'Food & Water Squad',
  'Swiftwater Boat 2',
  'Electric Safety Crew',
];

export const INITIAL_REPORTS: DisasterReport[] = [
  {
    id: 'RQ-2026-4108',
    title: 'Water rising near Main River Bridge',
    description:
      'Water crossed onto the north road. Two vans stopped safely on the higher bridge ramp.',
    locationText: 'Main River Bridge',
    zoneId: 'bridge-12',
    coordinates: {lat: 28.6448, lng: 77.2167},
    urgency: 'High',
    peopleAffected: 4,
    createdAt: new Date(Date.now() - 1000 * 60 * 44).toISOString(),
    receivedAt: new Date(Date.now() - 1000 * 60 * 43).toISOString(),
    statusUpdatedAt: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
    syncStatus: 'Sent',
    dispatchStatus: 'In Progress',
    assignedUnit: 'Boat Rescue Team 1',
    sourceNodeId: 'node-a',
    routePath: ['Volunteer Phone A', 'Rescue Manager Center E'],
    deliveryChannel: 'Direct Line',
    lastAttemptAt: new Date(Date.now() - 1000 * 60 * 43).toISOString(),
    retryCount: 0,
    duplicateAttempts: 0,
    isLocalSubmission: false,
  },
  {
    id: 'RQ-2026-4119',
    title: 'Village clinic needs boat evacuation',
    description:
      'Water entered the lower clinic room. Patients on breathing support need boat transport to Old Mill Camp.',
    locationText: 'Riverside Village (North)',
    zoneId: 'sector-4',
    coordinates: {lat: 28.6382, lng: 77.2094},
    urgency: 'Critical',
    peopleAffected: 9,
    createdAt: new Date(Date.now() - 1000 * 60 * 28).toISOString(),
    receivedAt: new Date(Date.now() - 1000 * 60 * 16).toISOString(),
    statusUpdatedAt: new Date(Date.now() - 1000 * 60 * 28).toISOString(),
    syncStatus: 'Sent',
    dispatchStatus: 'Unassigned',
    sourceNodeId: 'node-b',
    routePath: ['Volunteer Phone B', 'Helper Station D', 'Rescue Manager Center E'],
    deliveryChannel: 'Relay Detour',
    lastAttemptAt: new Date(Date.now() - 1000 * 60 * 16).toISOString(),
    retryCount: 1,
    duplicateAttempts: 1,
    isLocalSubmission: false,
  },
  {
    id: 'RQ-2026-4125',
    title: 'Relief camp needs clean drinking water',
    description:
      '75 people arrived at Old Mill Camp. Need clean water bottles and baby milk packets.',
    locationText: 'Old Mill Relief Camp',
    zoneId: 'old-mill',
    coordinates: {lat: 28.6491, lng: 77.2345},
    urgency: 'Medium',
    peopleAffected: 75,
    createdAt: new Date(Date.now() - 1000 * 60 * 21).toISOString(),
    receivedAt: new Date(Date.now() - 1000 * 60 * 8).toISOString(),
    statusUpdatedAt: new Date(Date.now() - 1000 * 60 * 21).toISOString(),
    syncStatus: 'Sent',
    dispatchStatus: 'Unassigned',
    sourceNodeId: 'node-a',
    routePath: ['Volunteer Phone A', 'Helper Station C', 'Rescue Manager Center E'],
    deliveryChannel: 'Auto-Forward',
    lastAttemptAt: new Date(Date.now() - 1000 * 60 * 8).toISOString(),
    retryCount: 0,
    duplicateAttempts: 0,
    isLocalSubmission: false,
  },
  {
    id: 'RQ-2026-4132',
    title: 'Elderly residents waiting on school roof',
    description:
      'Water reached the front steps at Village School. Four elderly people moved to the upper terrace and need boat pickup.',
    locationText: 'Village School Shelter',
    zoneId: 'greenfield',
    coordinates: {lat: 28.6311, lng: 77.2412},
    urgency: 'High',
    peopleAffected: 6,
    createdAt: new Date(Date.now() - 1000 * 60 * 11).toISOString(),
    statusUpdatedAt: new Date(Date.now() - 1000 * 60 * 11).toISOString(),
    syncStatus: 'Failed',
    dispatchStatus: 'Unassigned',
    sourceNodeId: 'node-b',
    routePath: ['Volunteer Phone B', 'Rescue Manager Center E'],
    deliveryChannel: 'Direct Line',
    lastAttemptAt: new Date(Date.now() - 1000 * 60 * 10).toISOString(),
    retryCount: 1,
    duplicateAttempts: 0,
    isLocalSubmission: true,
  },
];

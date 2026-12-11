import {AppTranslations} from '../types/i18n';

const ENGLISH_NODE_MAP: Record<string, 'node-a' | 'node-b' | 'node-c' | 'node-d' | 'node-e'> = {
  'Volunteer Phone A': 'node-a',
  'Volunteer Phone B': 'node-b',
  'Helper Station C': 'node-c',
  'Helper Station D': 'node-d',
  'Rescue Manager Center E': 'node-e',
};

export function localizeRoutePath(path: string[] | undefined, t: AppTranslations): string[] {
  if (!path) return [];
  return path.map((item) => {
    const matchedId = ENGLISH_NODE_MAP[item];
    if (matchedId) {
      return t.network.nodeLabels[matchedId]?.full ?? item;
    }
    return item;
  });
}

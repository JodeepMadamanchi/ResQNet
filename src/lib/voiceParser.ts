import {FLOOD_ZONES} from '../data/safetyAndZones';
import {AppTranslations} from '../types/i18n';
import {UrgencyLevel} from '../types/resqnet';

export interface ParsedEmergencyFields {
  title: string;
  description: string;
  zoneId: string;
  locationText: string;
  shouldTriggerGps: boolean;
  urgency: UrgencyLevel;
  peopleAffected: number;
}

const ENGLISH_NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  hundred: 100,
  dozen: 12,
  couple: 2,
};

const REGIONAL_NUMBER_WORDS: Record<string, number> = {
  // Hindi
  एक: 1,
  दो: 2,
  तीन: 3,
  चार: 4,
  पांच: 5,
  पाँच: 5,
  छह: 6,
  सात: 7,
  आठ: 8,
  नौ: 9,
  दस: 10,
  ग्यारह: 11,
  बारह: 12,
  पंद्रह: 15,
  बीस: 20,
  पच्चीस: 25,
  तीस: 30,
  चालीस: 40,
  पचास: 50,
  सौ: 100,
  // Kannada
  ಒಂದು: 1,
  ಎರಡು: 2,
  ಮೂರು: 3,
  ನಾಲ್ಕು: 4,
  ಐದು: 5,
  ಆರು: 6,
  ಏಳು: 7,
  ಎಂಟು: 8,
  ಒಂಬತ್ತು: 9,
  ಹತ್ತು: 10,
  ಹನ್ನೆರಡು: 12,
  ಹದಿನೈದು: 15,
  ಇಪ್ಪತ್ತು: 20,
  ಮೂವತ್ತು: 30,
  ಐವತ್ತು: 50,
  // Telugu
  ఒక: 1,
  ఒకరు: 1,
  ఇద్దరు: 2,
  రెండు: 2,
  ముగ్గురు: 3,
  మూడు: 3,
  నలుగురు: 4,
  నాలుగు: 4,
  ఐదుగురు: 5,
  ఐదు: 5,
  ఆరు: 6,
  ఏడు: 7,
  ఎనిమిది: 8,
  తొమ్మిది: 9,
  పది: 10,
  పన్నెండు: 12,
  పదిహేను: 15,
  ఇరవై: 20,
  ముప్పై: 30,
  యాభై: 50,
  // Tamil
  ஒன்று: 1,
  ஒருவர்: 1,
  இரண்டு: 2,
  இருவர்: 2,
  மூன்று: 3,
  நான்கு: 4,
  ஐந்து: 5,
  ஆறு: 6,
  ஏழு: 7,
  எட்டு: 8,
  ஒன்பது: 9,
  பத்து: 10,
  பன்னிரண்டு: 12,
  பதினைந்து: 15,
  இருபது: 20,
  முப்பது: 30,
  ஐம்பது: 50,
};

const ZONE_KEYWORDS: {zoneId: string; keywords: string[]}[] = [
  {
    zoneId: 'sector-4',
    keywords: ['riverside', 'north bank', 'नदी किनारे', 'ನದಿ ದಂಡೆ', 'నది ఒడ్డు', 'ஆற்றங்கரை'],
  },
  {
    zoneId: 'bridge-12',
    keywords: ['river bridge', 'main bridge', 'bridge', 'पुल', 'ಸೇತುವೆ', 'వంతెన', 'பாலம்'],
  },
  {
    zoneId: 'old-mill',
    keywords: ['old mill', 'relief camp', 'mill', 'मिल', 'शिविर', 'ಮಿಲ್', 'మిల్లు', 'மில்'],
  },
  {
    zoneId: 'station-road',
    keywords: ['market road', 'underpass', 'market', 'बाज़ार', 'ಮಾರುಕಟ್ಟೆ', 'మార్కెట్', 'மார்க்கெட்'],
  },
  {
    zoneId: 'harbor-ward',
    keywords: ['south farm', 'farms', 'harbor', 'boat dock', 'खेत', 'ದಕ್ಷಿಣ ತೋಟ', 'పొలాలు', 'வயல்கள்'],
  },
  {
    zoneId: 'greenfield',
    keywords: ['village school', 'school shelter', 'school', 'स्कूल', 'ಶಾಲೆ', 'పాఠశాల', 'பள்ளி'],
  },
];

function extractPeopleCount(raw: string): number {
  const normalized = raw.toLowerCase();

  // Check digit numbers first (skip obvious years like 2024..2030)
  const digitMatches = normalized.match(/\b\d{1,3}\b/g);
  if (digitMatches) {
    for (const m of digitMatches) {
      const val = parseInt(m, 10);
      if (val >= 1 && val <= 500) {
        return val;
      }
    }
  }

  // Check English compound number words e.g. "twenty five" or "twenty-five"
  const tokens = normalized
    .replace(/[-,.;!?]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  for (let i = 0; i < tokens.length; i++) {
    const word = tokens[i];
    const baseVal = ENGLISH_NUMBER_WORDS[word];
    if (baseVal !== undefined) {
      const nextWord = tokens[i + 1];
      const nextVal = nextWord ? ENGLISH_NUMBER_WORDS[nextWord] : undefined;
      if (baseVal >= 20 && baseVal < 100 && nextVal !== undefined && nextVal < 10) {
        return baseVal + nextVal;
      }
      return baseVal;
    }

    const regVal = REGIONAL_NUMBER_WORDS[word];
    if (regVal !== undefined) {
      return regVal;
    }
  }

  // Heuristic if "family" is mentioned without number
  if (/(family|परिवार|ಕುಟುಂಬ|కుటుంబం|குடும்பம்)/i.test(normalized)) {
    return 4;
  }

  return 2;
}

function extractLocation(
  raw: string,
  t: AppTranslations,
): {zoneId: string; locationText: string; shouldTriggerGps: boolean} {
  const lower = raw.toLowerCase();

  for (const entry of ZONE_KEYWORDS) {
    if (entry.keywords.some((kw) => lower.includes(kw.toLowerCase()))) {
      const zoneLabel = t.volunteer.zones[entry.zoneId]?.label ?? entry.zoneId;
      return {zoneId: entry.zoneId, locationText: zoneLabel, shouldTriggerGps: false};
    }
  }

  // English preposition extraction: "near ...", "at ...", "in ...", "... village/road/street/temple"
  const engPlaceMatch =
    raw.match(
      /\b(?:near|at|in|by|opposite|behind)\s+(?:the\s+)?([A-Za-z0-9\s]{3,32}?)(?=\s+(?:and|with|because|where|people|urgent|needs?|need|are|is|water|flood)|[,.!?]|$)/i,
    ) ??
    raw.match(
      /\b([A-Za-z][A-Za-z0-9\s]{2,26}\s+(?:village|street|road|bridge|school|temple|camp|clinic|hospital|colony|ward|chowk|nagar))\b/i,
    );

  if (engPlaceMatch && engPlaceMatch[1]) {
    const place = engPlaceMatch[1].trim();
    if (place.length >= 3 && !/^(help|water|danger|people|emergency)$/i.test(place)) {
      return {zoneId: 'custom', locationText: place, shouldTriggerGps: false};
    }
  }

  // Regional landmark phrase heuristics (Hindi/Kannada/Telugu/Tamil common place nouns)
  const regionalMatch = raw.match(
    /([^\s,.!?]+\s+(?:गांव|रोड|मंदिर|मोहल्ला|ग्राम|ರಸ್ತೆ|ದೇವಸ್ಥಾನ|ಗ್ರಾಮ|గ్రామం|రోడ్డు|గుడి|கிராமம்|தெரு|கோவில்))/,
  );
  if (regionalMatch && regionalMatch[1]) {
    return {zoneId: 'custom', locationText: regionalMatch[1].trim(), shouldTriggerGps: false};
  }

  // Also check if any FLOOD_ZONES English label matches directly
  for (const z of FLOOD_ZONES) {
    if (z.id !== 'custom' && lower.includes(z.label.toLowerCase())) {
      return {
        zoneId: z.id,
        locationText: t.volunteer.zones[z.id]?.label ?? z.label,
        shouldTriggerGps: false,
      };
    }
  }

  return {zoneId: 'custom', locationText: '', shouldTriggerGps: true};
}

function detectUrgency(raw: string): UrgencyLevel {
  const lower = raw.toLowerCase();

  const criticalHits = [
    'critical',
    'urgent',
    'trapped',
    'stuck',
    'rising water',
    'severe',
    'bleeding',
    'drowning',
    'danger',
    'roof',
    'oxygen',
    'chest pain',
    'unconscious',
    'emergency',
    'अति गंभीर',
    'तुरंत',
    'खतरा',
    'फंसे',
    'फंसा',
    'खून',
    'छत',
    'ತುರ್ತು',
    'ಅಪಾಯ',
    'ಸಿಲುಕಿ',
    'ರಕ್ತ',
    'అత్యవసరం',
    'ప్రమాదం',
    'చిక్కు',
    'రక్తం',
    'அவசரம்',
    'ஆபத்து',
    'சிக்கி',
    'ரத்தம்',
  ];

  const highHits = [
    'flood',
    'flooded',
    'blocked',
    'injured',
    'hurt',
    'hospital',
    'medicine',
    'electric',
    'wire',
    'pole',
    'boat',
    'बाढ़',
    'बंद',
    'चोट',
    'अस्पताल',
    'बिजली',
    'नाव',
    'ಪ್ರವಾಹ',
    'ಬಂದ್',
    'ಗಾಯ',
    'ಆಸ್ಪತ್ರೆ',
    'ದೋಣಿ',
    'వరద',
    'గాయం',
    'ఆసుపత్రి',
    'పడవ',
    'வெள்ளம்',
    'காயம்',
    'மருத்துவ',
    'படகு',
  ];

  const lowHits = ['low', 'minor', 'small check', 'कम', 'छोटा', 'ಕಡಿಮೆ', 'తక్కువ', 'குறைவு'];

  if (criticalHits.some((k) => lower.includes(k))) {
    return 'Critical';
  }
  if (highHits.some((k) => lower.includes(k))) {
    return 'High';
  }
  if (lowHits.some((k) => lower.includes(k))) {
    return 'Low';
  }
  return 'Medium';
}

function detectTitle(raw: string, t: AppTranslations): string {
  const lower = raw.toLowerCase();
  const titles = t.voiceForm.autoTitles;

  if (/(trapped|stuck|roof|terrace|फंसे|फंसा|छत|ಸಿಲುಕಿ|ಮಹಡಿ|చిక్కు|పైకప్పు|சிக்கி|மாடி)/i.test(lower)) {
    return titles.trapped;
  }
  if (
    /(medical|injured|hurt|bleeding|sick|hospital|oxygen|medicine|बीमार|चोट|खून|अस्पताल|दवाई|ಅನಾರೋಗ್ಯ|ಗಾಯ|ಆಸ್ಪತ್ರೆ|రోగి|గాయం|ఆసుపత్రి|மருத்துவ|காயம்)/i.test(
      lower,
    )
  ) {
    return titles.medical;
  }
  if (/(electric|wire|pole|shock|बिजली|खंभा|तार|ವಿದ್ಯುತ್|ಕಂಬ|కరెంట్|స్తంభం|மின்சாரம்|மின்கம்பம்)/i.test(lower)) {
    return titles.electric;
  }
  if (/(road|blocked|washed|bridge|सड़क|बंद|पुल|ರಸ್ತೆ|ಬಂದ್|సడక్|రోడ్డు|మూసి|சாலை)/i.test(lower)) {
    return titles.roadBlocked;
  }
  if (/(food|drinking water|milk|hungry|thirsty|खाना|पीने|दूध|ಆಹಾರ|ಕುಡಿಯುವ|ఆహారం|తాగునీరు|உணவு|குடிநீர்)/i.test(lower)) {
    return titles.foodWater;
  }
  if (/(flood|water|rising|river|boat|बाढ़|पानी|नदी|नाव|ಪ್ರವಾಹ|ನೀರು|ದೋಣಿ|వరద|నీరు|పడవ|வெள்ளம்|தண்ணீர்|படகு)/i.test(lower)) {
    return titles.flood;
  }

  const trimmed = raw.trim();
  if (trimmed.length <= 58) return trimmed;
  return `${trimmed.slice(0, 55).trim()}...`;
}

export function parseEmergencyTranscript(
  transcript: string,
  t: AppTranslations,
): ParsedEmergencyFields {
  const cleaned = transcript.trim();
  const title = detectTitle(cleaned, t);
  const {zoneId, locationText, shouldTriggerGps} = extractLocation(cleaned, t);
  const urgency = detectUrgency(cleaned);
  const peopleAffected = extractPeopleCount(cleaned);

  return {
    title,
    description: cleaned,
    zoneId,
    locationText,
    shouldTriggerGps,
    urgency,
    peopleAffected,
  };
}

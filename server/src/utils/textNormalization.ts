const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of',
  'with', 'by', 'from', 'is', 'was', 'are', 'were', 'be', 'been', 'it', 'its',
  'my', 'lost', 'found', 'item', 'near', 'around', 'some', 'very', 'this', 'that'
]);

const COLOR_ALIASES: Record<string, string> = {
  grey: 'gray',
  charcoal: 'gray',
  graphite: 'gray',
  silver: 'silver',
  metallic: 'silver',
  navy: 'blue',
  cobalt: 'blue',
  royal: 'blue',
  sky: 'blue',
  teal: 'blue',
  crimson: 'red',
  maroon: 'red',
  burgundy: 'red',
  scarlet: 'red',
  olive: 'green',
  emerald: 'green',
  mint: 'green',
  forest: 'green',
  ivory: 'white',
  cream: 'white',
  beige: 'tan',
  khaki: 'tan',
  camel: 'brown',
  espresso: 'brown',
  chocolate: 'brown',
  obsidian: 'black',
  matte: 'black',
  jet: 'black',
  rose: 'pink',
  magenta: 'pink',
  lavender: 'purple',
  violet: 'purple',
  amber: 'yellow',
  gold: 'yellow'
};

export const CAMPUS_ZONES = [
  'Main Library',
  'Engineering Block',
  'Science Complex',
  'Student Center',
  'Cafeteria & Dining Hall',
  'Sports & Recreation Center',
  'Hostel / Residence Halls',
  'Auditorium & Arts Wing',
  'Parking & Transit Hub',
  'Campus Security & Admin Building'
] as const;

export const ADJACENT_ZONES: Record<string, readonly string[]> = {
  'Main Library': ['Student Center', 'Engineering Block', 'Science Complex'],
  'Engineering Block': ['Main Library', 'Science Complex', 'Parking & Transit Hub'],
  'Science Complex': ['Engineering Block', 'Main Library', 'Cafeteria & Dining Hall'],
  'Student Center': ['Main Library', 'Cafeteria & Dining Hall', 'Auditorium & Arts Wing'],
  'Cafeteria & Dining Hall': ['Student Center', 'Hostel / Residence Halls', 'Science Complex'],
  'Sports & Recreation Center': ['Hostel / Residence Halls', 'Parking & Transit Hub'],
  'Hostel / Residence Halls': ['Cafeteria & Dining Hall', 'Sports & Recreation Center'],
  'Auditorium & Arts Wing': ['Student Center', 'Campus Security & Admin Building'],
  'Parking & Transit Hub': ['Engineering Block', 'Sports & Recreation Center', 'Campus Security & Admin Building'],
  'Campus Security & Admin Building': ['Auditorium & Arts Wing', 'Parking & Transit Hub', 'Main Library']
};

export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenize(input: string): string[] {
  const normalized = normalizeText(input);
  if (!normalized) return [];
  return normalized
    .split(' ')
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}

export function normalizeIdentifier(input?: string | null): string {
  if (!input) return '';
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

export function normalizeColor(input?: string | null): { raw: string; family: string } {
  if (!input) return { raw: '', family: '' };
  const cleaned = normalizeText(input);
  if (!cleaned) return { raw: '', family: '' };
  const words = cleaned.split(' ');
  const primaryWord = words[words.length - 1] ?? cleaned;
  const family = COLOR_ALIASES[primaryWord] ?? COLOR_ALIASES[cleaned] ?? primaryWord;
  return { raw: cleaned, family };
}

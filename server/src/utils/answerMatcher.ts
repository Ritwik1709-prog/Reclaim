import { normalizeVerificationAnswer } from './crypto.js';

export type AnswerMatchType = 'exact' | 'semantic' | 'fuzzy' | 'none';

export interface AnswerEvaluationResult {
  matched: boolean;
  matchType: AnswerMatchType;
  confidence: number;
}

const ABSENCE_PHRASES = new Set([
  'none',
  'nothing',
  'nil',
  'na',
  'n a',
  'zero',
  'no',
  'blank',
  'empty',
  'plain',
  'not any',
  'nothing was there',
  'nothing is there',
  'there was nothing',
  'there is nothing',
  'there were none',
  'no sticker',
  'no stickers',
  'none at all',
  'nothing at all',
  'nothing on it',
  'no mark',
  'no marks',
  'nothing inside',
  'without',
  'unmarked',
  'clean',
  'not applicable'
]);

const PHRASE_SYNONYMS: ReadonlyArray<[RegExp, string]> = [
  [/\bdark blue\b/g, 'navy'],
  [/\bnavy blue\b/g, 'navy'],
  [/\bdark red\b/g, 'maroon'],
  [/\bburgundy\b/g, 'maroon'],
  [/\bcrimson\b/g, 'maroon'],
  [/\boff white\b/g, 'cream'],
  [/\bivory\b/g, 'cream'],
  [/\blight blue\b/g, 'skyblue'],
  [/\bsky blue\b/g, 'skyblue']
];

const WORD_ALIASES: Record<string, string> = {
  grey: 'gray',
  golden: 'gold',
  violet: 'purple',
  tan: 'beige',
  khaki: 'beige',
  zero: '0',
  one: '1',
  two: '2',
  three: '3',
  four: '4',
  five: '5',
  six: '6',
  seven: '7',
  eight: '8',
  nine: '9',
  ten: '10'
};

const FILLER_WORDS = new Set([
  'a',
  'an',
  'the',
  'is',
  'was',
  'were',
  'are',
  'there',
  'it',
  'its',
  'on',
  'in',
  'at',
  'of',
  'with',
  'has',
  'had',
  'have',
  'my',
  'some',
  'just',
  'only',
  'sticker',
  'stickers',
  'mark',
  'marks',
  'color',
  'colour'
]);

function applyCanonicalConcepts(normalized: string): string {
  if (!normalized) return '';
  if (ABSENCE_PHRASES.has(normalized)) {
    return '__NONE__';
  }

  let out = normalized;
  for (const [pattern, replacement] of PHRASE_SYNONYMS) {
    out = out.replace(pattern, replacement);
  }

  const tokens = out.split(' ').map((tok) => WORD_ALIASES[tok] ?? tok);
  const joined = tokens.join(' ').trim();
  if (ABSENCE_PHRASES.has(joined)) {
    return '__NONE__';
  }
  const stripped = tokens.filter((tok) => tok.length > 0 && !FILLER_WORDS.has(tok)).join(' ');
  if (stripped && ABSENCE_PHRASES.has(stripped)) {
    return '__NONE__';
  }
  return joined;
}

function extractMeaningfulTokens(canonicalized: string): string[] {
  if (!canonicalized || canonicalized === '__NONE__') return [];
  return canonicalized
    .split(' ')
    .filter((tok) => tok.length > 0 && !FILLER_WORDS.has(tok));
}

function isPureNumeric(text: string): boolean {
  const compact = text.replace(/\s+/g, '');
  return compact.length > 0 && /^\d+$/.test(compact);
}

/**
 * Optimal String Alignment (Damerau-Levenshtein) distance treating adjacent character
 * transpositions (e.g. "orion" vs "oroin") as 1 edit alongside insert/delete/substitute.
 */
function damerauLevenshteinDistance(a: string, b: string): number {
  const n = a.length;
  const m = b.length;
  if (n === 0) return m;
  if (m === 0) return n;

  const dp: number[][] = Array.from({ length: n + 1 }, () => Array<number>(m + 1).fill(0));
  for (let i = 0; i <= n; i++) dp[i]![0] = i;
  for (let j = 0; j <= m; j++) dp[0]![j] = j;

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(
        dp[i - 1]![j]! + 1,
        dp[i]![j - 1]! + 1,
        dp[i - 1]![j - 1]! + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, dp[i - 2]![j - 2]! + 1);
      }
      dp[i]![j] = best;
    }
  }

  return dp[n]![m]!;
}

function tokenPairFuzzyMatch(a: string, b: string): number {
  if (a === b) return 1.0;
  // Never fuzzy-match pure numbers, mixed digit tokens, or very short tokens (<= 3 chars)
  if (a.length <= 3 || b.length <= 3 || /\d/.test(a) || /\d/.test(b)) {
    return 0;
  }

  const maxLen = Math.max(a.length, b.length);
  const dist = damerauLevenshteinDistance(a, b);
  const maxAllowed = maxLen <= 7 ? 1 : 2;
  if (dist <= maxAllowed) {
    return Number(Math.max(0.75, 1 - dist / maxLen).toFixed(2));
  }
  const sim = 1 - dist / maxLen;
  if (sim >= 0.8) {
    return Number(sim.toFixed(2));
  }
  return 0;
}

/**
 * Deterministic multi-stage confidential verification answer evaluator.
 * Preserves strict exactness on numeric codes/PINs while handling absence synonyms,
 * colour/number aliases, filler phrasing, and minor typos safely on the server.
 */
export function evaluateVerificationAnswer(
  expectedRaw: string,
  submittedRaw: string
): AnswerEvaluationResult {
  const normExpected = normalizeVerificationAnswer(expectedRaw);
  const normSubmitted = normalizeVerificationAnswer(submittedRaw);

  if (!normExpected || !normSubmitted) {
    return { matched: false, matchType: 'none', confidence: 0 };
  }

  // Step 1: Exact normalized equality
  if (normExpected === normSubmitted) {
    return { matched: true, matchType: 'exact', confidence: 1.0 };
  }

  // Strict numeric PIN/code guard: unequal pure numeric answers never fuzzy-match
  if (isPureNumeric(normExpected) && isPureNumeric(normSubmitted)) {
    return { matched: false, matchType: 'none', confidence: 0 };
  }

  // Step 2: Canonical synonym & absence/negation groups
  const canonExpected = applyCanonicalConcepts(normExpected);
  const canonSubmitted = applyCanonicalConcepts(normSubmitted);

  if (canonExpected === canonSubmitted) {
    return { matched: true, matchType: 'semantic', confidence: 0.95 };
  }

  if (canonExpected === '__NONE__' || canonSubmitted === '__NONE__') {
    return { matched: false, matchType: 'none', confidence: 0 };
  }

  // Step 3: Filler-word stripping & token containment
  const meaningfulExpected = extractMeaningfulTokens(canonExpected);
  const meaningfulSubmitted = extractMeaningfulTokens(canonSubmitted);

  if (meaningfulExpected.length === 0 || meaningfulSubmitted.length === 0) {
    return { matched: false, matchType: 'none', confidence: 0 };
  }

  const setExpected = new Set(meaningfulExpected);
  const setSubmitted = new Set(meaningfulSubmitted);

  if (setExpected.size === setSubmitted.size && [...setExpected].every((t) => setSubmitted.has(t))) {
    return { matched: true, matchType: 'semantic', confidence: 0.95 };
  }

  const [shorter, longer] =
    setExpected.size <= setSubmitted.size
      ? [setExpected, setSubmitted]
      : [setSubmitted, setExpected];

  if ([...shorter].every((tok) => longer.has(tok))) {
    return { matched: true, matchType: 'semantic', confidence: 0.9 };
  }

  // Step 4: Typo tolerance (Damerau-Levenshtein distance) on meaningful words
  const shorterList = [...shorter];
  const longerList = [...longer];
  let totalConfidence = 0;
  let allTokensFuzzyMatched = true;

  for (const sTok of shorterList) {
    let bestScore = 0;
    for (const lTok of longerList) {
      const score = tokenPairFuzzyMatch(sTok, lTok);
      if (score > bestScore) bestScore = score;
    }
    if (bestScore === 0) {
      allTokensFuzzyMatched = false;
      break;
    }
    totalConfidence += bestScore;
  }

  if (allTokensFuzzyMatched && shorterList.length > 0) {
    const avg = Number(Math.min(0.89, totalConfidence / shorterList.length).toFixed(2));
    return { matched: true, matchType: 'fuzzy', confidence: avg };
  }

  // Overall normalized phrase similarity (>= 0.80) when both multi-char phrases lack digits
  const phraseA = meaningfulExpected.join(' ');
  const phraseB = meaningfulSubmitted.join(' ');
  if (
    phraseA.length >= 4 &&
    phraseB.length >= 4 &&
    !/\d/.test(phraseA) &&
    !/\d/.test(phraseB)
  ) {
    const maxLen = Math.max(phraseA.length, phraseB.length);
    const dist = damerauLevenshteinDistance(phraseA, phraseB);
    const similarity = 1 - dist / maxLen;
    if (similarity >= 0.8) {
      return {
        matched: true,
        matchType: 'fuzzy',
        confidence: Number(Math.min(0.89, similarity).toFixed(2))
      };
    }
  }

  return { matched: false, matchType: 'none', confidence: 0 };
}

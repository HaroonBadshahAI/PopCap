export interface ParsedToken {
  text: string;
  cleanText: string;
  syllables: number;
  pauseAfterSec: number;
  isSentenceEnd: boolean;
  isClauseEnd: boolean;
  lineBreakAfter: boolean;
}

export interface ParsedPhrase {
  tokens: ParsedToken[];
  totalWeight: number;
  pauseAfterSec: number;
}

/**
 * Deterministic phonetic syllable count estimator for Latin-script words and numbers.
 * Zero AI/ML dependencies.
 */
export function estimateSyllables(rawWord: string): number {
  const cleaned = rawWord
    .toLowerCase()
    .replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');

  if (!cleaned) return 1;

  // Numeric tokens (e.g. "90" -> 2, "2026" -> 4)
  if (/^\d+$/.test(cleaned)) {
    return Math.max(1, Math.min(6, cleaned.length));
  }

  // Short acronyms in uppercase in original text (e.g. "DSP", "SRT")
  const alphaOnly = rawWord.replace(/[^A-Za-z]/g, '');
  if (
    alphaOnly.length >= 2 &&
    alphaOnly.length <= 4 &&
    alphaOnly === alphaOnly.toUpperCase() &&
    !/^[AEIOU]+$/.test(alphaOnly)
  ) {
    return alphaOnly.length;
  }

  let word = cleaned.replace(/[^a-z]/g, '');
  if (word.length <= 3) return 1;

  let extraSyllables = 0;
  // Syllabic "-le" at word end (e.g. "simple", "table", "subtitle")
  if (/[bcdfghjklmnpqrstvwxz]le$/.test(word)) {
    word = word.slice(0, -2);
    extraSyllables += 1;
  } else {
    // Strip silent suffixes before counting vowel nuclei
    word = word.replace(/(?:[^aeiouy]es|ed|[^aeiouy]e)$/, '');
  }

  word = word.replace(/^y/, '');
  const vowelMatches = word.match(/[aeiouy]{1,2}/g);
  const count = (vowelMatches ? vowelMatches.length : 0) + extraSyllables;

  return Math.max(1, count);
}

export function getPunctuationPauseSec(token: string, lineBreakAfter: boolean): {
  pauseAfterSec: number;
  isSentenceEnd: boolean;
  isClauseEnd: boolean;
} {
  const trimmed = token.trim();
  const endsSentence = /[.!?…]["')\]]*$/.test(trimmed);
  const endsClause = /[,;:—–-]["')\]]*$/.test(trimmed);

  let pauseAfterSec = 0;
  if (endsSentence) {
    pauseAfterSec = 0.34;
  } else if (endsClause) {
    pauseAfterSec = 0.18;
  }

  if (lineBreakAfter) {
    pauseAfterSec = Math.max(pauseAfterSec, 0.38);
  }

  return {
    pauseAfterSec,
    isSentenceEnd: endsSentence || lineBreakAfter,
    isClauseEnd: endsClause,
  };
}

export function parseScriptToTokens(scriptText: string): ParsedToken[] {
  const normalized = scriptText.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const lines = normalized.split('\n');
  const tokens: ParsedToken[] = [];

  lines.forEach((line, lineIdx) => {
    const rawWords = line
      .trim()
      .split(/\s+/)
      .filter((w) => w.length > 0);

    rawWords.forEach((raw, wordIdx) => {
      const isLastOnLine = wordIdx === rawWords.length - 1;
      const lineBreakAfter = isLastOnLine && lineIdx < lines.length - 1;
      const { pauseAfterSec, isSentenceEnd, isClauseEnd } = getPunctuationPauseSec(
        raw,
        lineBreakAfter
      );

      tokens.push({
        text: raw,
        cleanText: raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') || raw,
        syllables: estimateSyllables(raw),
        pauseAfterSec,
        isSentenceEnd,
        isClauseEnd,
        lineBreakAfter,
      });
    });
  });

  return tokens;
}

/**
 * Groups tokens into natural spoken phrases at sentence/clause boundaries
 * so DP acoustic alignment maps phrases cleanly onto voiceover islands.
 */
export function parseScriptToPhrases(scriptText: string): ParsedPhrase[] {
  const tokens = parseScriptToTokens(scriptText);
  if (tokens.length === 0) return [];

  const phrases: ParsedPhrase[] = [];
  let current: ParsedToken[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    current.push(tok);

    const shouldBreak =
      tok.isSentenceEnd ||
      (tok.isClauseEnd && current.length >= 10) ||
      current.length >= 16 ||
      i === tokens.length - 1;

    if (shouldBreak && current.length > 0) {
      const totalWeight = current.reduce(
        (sum, t) => sum + t.syllables * 0.78 + Math.min(10, t.cleanText.length) * 0.08,
        0
      );
      phrases.push({
        tokens: current,
        totalWeight: Math.max(1, totalWeight),
        pauseAfterSec: tok.pauseAfterSec,
      });
      current = [];
    }
  }

  return phrases;
}

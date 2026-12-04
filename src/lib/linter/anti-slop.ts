import type { LintIssue, LintReport } from "@/lib/types";

export interface LintOptions {
  lockedFacts: string[];
  secretKeyword?: string | null;
  minWords?: number;
  maxWords?: number;
}

const TABOO_AI_WORDS: readonly string[] = [
  "leverage",
  "robust",
  "delve",
  "tapestry",
  "testament",
  "utilize",
  "facilitate",
  "seamlessly",
  "seamless",
  "elevate",
  "resonate",
  "game-changer",
  "supercharge",
  "unlock",
  "furthermore",
  "moreover",
  "synergy",
  "holistic",
  "streamline",
  "cutting-edge",
];

const BANNED_UPWORK_PHRASES: readonly string[] = [
  "i hope this finds you well",
  "i am an expert",
  "i'm an expert",
  "i am writing to",
  "hi, i saw your job",
  "dear hiring manager",
  "in today's fast-paced",
  "in conclusion, i am confident",
  "i can help with that",
  "i'd love to help",
  "i would love to help",
  "hi, my name is",
  "years of experience",
];

const EXTERNAL_CONTACT_PATTERNS: ReadonlyArray<{
  label: string;
  regex: RegExp;
}> = [
  {
    label: "External booking/meeting link",
    regex: /\b(?:https?:\/\/)?(?:www\.)?(?:calendly\.com|zoom\.us|meet\.google\.com|cal\.com|wa\.me|t\.me)\S*/i,
  },
  {
    label: "External email address",
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
  },
  {
    label: "Off-platform contact mention",
    regex: /\b(?:whatsapp|telegram)\s*(?:me|at|:)\b/i,
  },
];

const NOT_JUST_ITS_REGEX = /\bit['’]?s not just\b[^.!?\n]{1,100}\bit['’]?s\b/gi;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function countWords(text: string): number {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  return tokens.length;
}

function splitSentences(text: string): string[] {
  const normalized = text
    .replace(/\r\n/g, "\n")
    .replace(/(\d)\.(\d)/g, "$1__DECIMAL__$2")
    .replace(/\be\.g\./gi, "eg__ABBR__")
    .replace(/\bi\.e\./gi, "ie__ABBR__");

  const lines = normalized
    .split(/\n+/)
    .map((line) => line.replace(/^\s*[-*•]\s+/, "").trim())
    .filter(Boolean);

  const sentences: string[] = [];
  for (const line of lines) {
    const parts = line
      .split(/(?<=[.!?])\s+/)
      .map((part) =>
        part
          .replace(/__DECIMAL__/g, ".")
          .replace(/eg__ABBR__/g, "e.g.")
          .replace(/ie__ABBR__/g, "i.e.")
          .trim(),
      )
      .filter((part) => countWords(part) > 0);
    sentences.push(...parts);
  }

  return sentences;
}

function runFactCheck(
  text: string,
  lockedFacts: string[],
  issues: LintIssue[],
): { preserved: number; total: number } {
  const uniqueFacts = Array.from(
    new Set(lockedFacts.map((fact) => fact.trim()).filter(Boolean)),
  );
  let preserved = 0;

  for (const fact of uniqueFacts) {
    if (text.includes(fact)) {
      preserved += 1;
    } else {
      issues.push({
        gate: "fact_check",
        severity: "error",
        message: `Locked fact missing or altered: "${fact}" must appear verbatim.`,
        snippet: fact,
      });
    }
  }

  return { preserved, total: uniqueFacts.length };
}

function stripLeadingSecretKeyword(
  trimmedText: string,
  secretKeyword?: string | null,
): string {
  if (!secretKeyword || !secretKeyword.trim()) {
    return trimmedText;
  }
  const kw = secretKeyword.trim();
  if (trimmedText.toLowerCase().startsWith(kw.toLowerCase())) {
    return trimmedText
      .slice(kw.length)
      .replace(/^[\s:,\-—]+/, "")
      .trim();
  }
  return trimmedText;
}

function runBannedScan(
  text: string,
  secretKeyword: string | null | undefined,
  issues: LintIssue[],
): string[] {
  const matches: string[] = [];

  for (const word of TABOO_AI_WORDS) {
    const regex = new RegExp(`\\b${escapeRegExp(word)}\\b`, "i");
    const found = text.match(regex);
    if (found) {
      matches.push(found[0]);
      issues.push({
        gate: "banned_scan",
        severity: "error",
        message: `Taboo AI word detected: "${found[0]}". Replace with a concrete verb or plain phrasing.`,
        snippet: found[0],
      });
    }
  }

  const lowerText = text.toLowerCase();
  for (const phrase of BANNED_UPWORK_PHRASES) {
    if (lowerText.includes(phrase)) {
      matches.push(phrase);
      issues.push({
        gate: "banned_scan",
        severity: "error",
        message: `Banned Upwork opener/cliché detected: "${phrase}".`,
        snippet: phrase,
      });
    }
  }

  const pitchText = stripLeadingSecretKeyword(text.trim(), secretKeyword);
  const firstLine = pitchText.split(/\r?\n/)[0]?.trim() ?? "";
  if (/^(?:I\s|I['’]m\b)/.test(firstLine)) {
    const openerSnippet = firstLine.slice(0, 40);
    matches.push("First-line 'I' opener");
    issues.push({
      gate: "banned_scan",
      severity: "error",
      message: "Line 1 must not start with \"I \" or \"I'm\". Open with the client's bottleneck or proof.",
      snippet: openerSnippet,
    });
  }

  const notJustMatches = text.match(NOT_JUST_ITS_REGEX);
  if (notJustMatches) {
    for (const snippet of notJustMatches) {
      matches.push(snippet);
      issues.push({
        gate: "banned_scan",
        severity: "error",
        message: "Banned template structure detected: \"It's not just ... it's ...\".",
        snippet,
      });
    }
  }

  const emDashCount = (text.match(/—/g) ?? []).length;
  if (emDashCount >= 2) {
    matches.push(`em-dash (×${emDashCount})`);
    issues.push({
      gate: "banned_scan",
      severity: "error",
      message: `Em-dash overuse detected (${emDashCount} occurrences). Use periods or commas instead.`,
      snippet: "—",
    });
  } else if (emDashCount === 1) {
    issues.push({
      gate: "banned_scan",
      severity: "warning",
      message: "Single em-dash detected. Prefer periods or commas for cleaner mobile rhythm.",
      snippet: "—",
    });
  }

  return matches;
}

function runReadabilityRhythm(
  text: string,
  issues: LintIssue[],
): {
  sentenceCount: number;
  minSentenceWords: number;
  maxSentenceWords: number;
  monotoneRunDetected: boolean;
  rhythmScore: number;
} {
  const sentences = splitSentences(text);
  const lengths = sentences.map((sentence) => countWords(sentence));
  const sentenceCount = lengths.length;

  if (sentenceCount === 0) {
    issues.push({
      gate: "readability_rhythm",
      severity: "error",
      message: "Draft has no readable sentences.",
    });
    return {
      sentenceCount: 0,
      minSentenceWords: 0,
      maxSentenceWords: 0,
      monotoneRunDetected: false,
      rhythmScore: 0,
    };
  }

  const minSentenceWords = Math.min(...lengths);
  const maxSentenceWords = Math.max(...lengths);
  const spread = maxSentenceWords - minSentenceWords;

  let monotoneRunDetected = false;
  let consecutiveMonotone = 0;
  for (const len of lengths) {
    if (len >= 14 && len <= 18) {
      consecutiveMonotone += 1;
      if (consecutiveMonotone >= 3) {
        monotoneRunDetected = true;
        break;
      }
    } else {
      consecutiveMonotone = 0;
    }
  }

  const mean = lengths.reduce((sum, n) => sum + n, 0) / sentenceCount;
  const variance =
    lengths.reduce((sum, n) => sum + (n - mean) ** 2, 0) / sentenceCount;
  const stdDev = Math.sqrt(variance);

  let score = 5.0;
  if (sentenceCount < 3) {
    score -= 1.2;
  }
  if (spread < 5) {
    score -= 1.2;
  } else if (spread < 8) {
    score -= 0.6;
  }
  if (sentenceCount >= 3) {
    if (stdDev < 2.5) {
      score -= 0.8;
    } else if (stdDev < 3.5) {
      score -= 0.3;
    }
  }
  if (monotoneRunDetected) {
    score -= 1.5;
  }

  const rhythmScore = Math.max(0, Math.min(5, Number(score.toFixed(2))));

  if (monotoneRunDetected) {
    issues.push({
      gate: "readability_rhythm",
      severity: "error",
      message: "Monotone rhythm detected: 3+ consecutive sentences fall in the 14–18 word band.",
    });
  }

  if (rhythmScore <= 4.0) {
    issues.push({
      gate: "readability_rhythm",
      severity: "error",
      message: `Rhythm score ${rhythmScore.toFixed(2)} is at or below 4.0. Mix short (5–10w) and longer (16–25w) sentences.`,
    });
  }

  return {
    sentenceCount,
    minSentenceWords,
    maxSentenceWords,
    monotoneRunDetected,
    rhythmScore,
  };
}

function runSecretKeywordCheck(
  text: string,
  secretKeyword: string | null | undefined,
  issues: LintIssue[],
): void {
  if (!secretKeyword || !secretKeyword.trim()) {
    return;
  }
  const kw = secretKeyword.trim();
  const trimmed = text.trim();
  if (!trimmed.toLowerCase().startsWith(kw.toLowerCase())) {
    issues.push({
      gate: "secret_keyword",
      severity: "error",
      message: `Required secret keyword "${kw}" must be placed at the very beginning of the proposal.`,
      snippet: kw,
    });
  }
}

function runTosSafetyScan(text: string, issues: LintIssue[]): void {
  for (const { label, regex } of EXTERNAL_CONTACT_PATTERNS) {
    const match = text.match(regex);
    if (match) {
      issues.push({
        gate: "tos_safety",
        severity: "error",
        message: `${label} detected ("${match[0]}"). Keep calls on Upwork's built-in calendar to avoid account suspension.`,
        snippet: match[0],
      });
    }
  }
}

function runLengthCheck(
  wordCount: number,
  minWords: number,
  maxWords: number,
  issues: LintIssue[],
): void {
  if (wordCount < minWords) {
    issues.push({
      gate: "length",
      severity: "warning",
      message: `Proposal is ${wordCount} words (below ${minWords}-word minimum of 100–200 word target).`,
    });
  } else if (wordCount > maxWords) {
    issues.push({
      gate: "length",
      severity: "warning",
      message: `Proposal is ${wordCount} words (above ${maxWords}-word ceiling of 100–200 word target).`,
    });
  }
}

export function lintProposal(text: string, options: LintOptions): LintReport {
  const issues: LintIssue[] = [];
  const minWords = options.minWords ?? 90;
  const maxWords = options.maxWords ?? 210;

  const factResult = runFactCheck(text, options.lockedFacts, issues);
  const bannedMatches = runBannedScan(text, options.secretKeyword, issues);
  const rhythm = runReadabilityRhythm(text, issues);
  runSecretKeywordCheck(text, options.secretKeyword, issues);
  runTosSafetyScan(text, issues);

  const wordCount = countWords(text);
  runLengthCheck(wordCount, minWords, maxWords, issues);

  const passed = issues.every((issue) => issue.severity !== "error");

  return {
    passed,
    wordCount,
    rhythmScore: rhythm.rhythmScore,
    sentenceCount: rhythm.sentenceCount,
    minSentenceWords: rhythm.minSentenceWords,
    maxSentenceWords: rhythm.maxSentenceWords,
    monotoneRunDetected: rhythm.monotoneRunDetected,
    lockedFactsPreserved: factResult.preserved,
    lockedFactsTotal: factResult.total,
    bannedMatches,
    issues,
  };
}

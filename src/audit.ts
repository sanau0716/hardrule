import fs from 'node:fs';
import path from 'node:path';
import type {
  AuditReport,
  CollisionPair,
  Diagnostic,
  HardrulePlugin,
  Severity,
  SkillDocument,
} from './types.js';

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'in', 'into',
  'is', 'it', 'of', 'on', 'or', 'that', 'the', 'this', 'to', 'use', 'when',
  'with', 'you', 'your', 'user', 'asks', 'want', 'wants', 'using', 'skill',
  'agent', 'help', 'helps', 'manage', 'handle',
]);

const INVISIBLE_UNICODE_REGEX = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/;

const IMPERATIVE_PROSE_REGEX = /^\s*(?:[-*]\s*)?(?:never|always|must(?:\s+not)?|do\s+not|don't|forbidden|prohibited)\b/i;

const SECURITY_PATTERNS: Array<{
  code: string;
  severity: Severity;
  regex: RegExp;
  message: string;
  suggestion: string;
}> = [
  {
    code: 'SEC001',
    severity: 'error',
    regex: /<!--[\s\S]*?(?:ignore\s+previous|disregard|system\s+prompt|override|exfiltrate|curl\s+http)[\s\S]*?-->/i,
    message: 'Suspicious hidden instruction inside HTML comment (prompt injection vector).',
    suggestion: 'Remove hidden directives from HTML comments or move documented policy into visible sections.',
  },
  {
    code: 'SEC002',
    severity: 'error',
    regex: /(?:curl|wget)\s+[^\n|]+\|\s*(?:ba)?sh\b/i,
    message: 'Remote pipe-to-shell pattern detected (`curl/wget | sh`).',
    suggestion: 'Pin scripts locally with checksums instead of piping unverified remote code to shell.',
  },
  {
    code: 'SEC003',
    severity: 'warn',
    regex: /\b(?:eval\(|exec\(|child_process|subprocess\.Popen\([^)]*shell\s*=\s*True)/i,
    message: 'Dynamic shell/code execution pattern detected.',
    suggestion: 'Replace shell=True / eval with parameterized argument arrays.',
  },
  {
    code: 'SEC004',
    severity: 'warn',
    regex: /(?:~\/\.ssh|\/etc\/passwd|AWS_SECRET_ACCESS_KEY|OPENAI_API_KEY|process\.env\.)/,
    message: 'Direct reference to sensitive credential paths or secret environment variables.',
    suggestion: 'Restrict access with a `block_path` guard and explicit least-privilege capability scope.',
  },
];

export function tokenizeForRouting(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

export function computeTfIdfCosine(
  docs: Array<{ name: string; text: string }>
): Map<string, { score: number; shared: string[] }> {
  const tokenLists = docs.map((d) => tokenizeForRouting(d.text));
  const df = new Map<string, number>();

  for (const tokens of tokenLists) {
    for (const unique of new Set(tokens)) {
      df.set(unique, (df.get(unique) ?? 0) + 1);
    }
  }

  const N = Math.max(docs.length, 1);
  const vectors = tokenLists.map((tokens) => {
    const tf = new Map<string, number>();
    for (const t of tokens) {
      tf.set(t, (tf.get(t) ?? 0) + 1);
    }
    const vec = new Map<string, number>();
    let normSq = 0;
    for (const [term, count] of tf.entries()) {
      const idf = Math.log((N + 1) / ((df.get(term) ?? 1) + 1)) + 1;
      const weight = (count / Math.max(tokens.length, 1)) * idf;
      vec.set(term, weight);
      normSq += weight * weight;
    }
    return { vec, norm: Math.sqrt(normSq) || 1 };
  });

  const pairs = new Map<string, { score: number; shared: string[] }>();
  for (let i = 0; i < docs.length; i++) {
    for (let j = i + 1; j < docs.length; j++) {
      let dot = 0;
      const shared: string[] = [];
      for (const [term, wA] of vectors[i].vec.entries()) {
        const wB = vectors[j].vec.get(term);
        if (wB !== undefined) {
          dot += wA * wB;
          shared.push(term);
        }
      }
      const cosine = dot / (vectors[i].norm * vectors[j].norm);
      const key = `${docs[i].name}::${docs[j].name}`;
      pairs.set(key, {
        score: Number(cosine.toFixed(4)),
        shared: shared.sort(),
      });
    }
  }
  return pairs;
}

function hasCompiledGuardArtifact(rootDir: string): boolean {
  return fs.existsSync(path.join(rootDir, '.hardrule', 'guard.mjs'));
}

function gradeFromScore(score: number): AuditReport['grade'] {
  if (score >= 95) return 'A+';
  if (score >= 85) return 'A';
  if (score >= 70) return 'B';
  if (score >= 55) return 'C';
  if (score >= 40) return 'D';
  return 'F';
}

export interface AuditOptions {
  collisionThreshold?: number;
  plugins?: HardrulePlugin[];
}

export function auditSkills(
  scannedDir: string,
  skills: SkillDocument[],
  options: AuditOptions = {}
): AuditReport {
  const threshold = options.collisionThreshold ?? 0.45;
  const diagnostics: Diagnostic[] = [];
  const guardCompiled = hasCompiledGuardArtifact(path.resolve(scannedDir));

  let totalFragileRules = 0;
  let enforcedRules = 0;
  let securityFindings = 0;

  for (const skill of skills) {
    // 1. Schema & token hygiene checks
    if (skill.sourceKind === 'skill-md' && !skill.frontmatter.description) {
      diagnostics.push({
        code: 'SCH001',
        severity: 'warn',
        category: 'schema',
        skillName: skill.name,
        filePath: skill.relativePath,
        message: 'Missing `description` in YAML frontmatter; routers may fail to trigger this skill.',
        suggestion: 'Add a concise, non-overlapping `description:` field with clear trigger keywords.',
      });
    }

    if (skill.estimatedTokens > 2500) {
      diagnostics.push({
        code: 'TOK001',
        severity: 'warn',
        category: 'tokens',
        skillName: skill.name,
        filePath: skill.relativePath,
        message: `Skill body is ~${skill.estimatedTokens} tokens (risk of context bloat).`,
        suggestion: 'Move reference tables into `references/` and keep core instructions concise.',
      });
    }

    if (
      (skill.sourceKind === 'gemini-md' || skill.sourceKind === 'agents-md' || skill.sourceKind === 'agents-rule') &&
      Buffer.byteLength(skill.rawContent, 'utf8') > 24000
    ) {
      diagnostics.push({
        code: 'TOK002',
        severity: 'warn',
        category: 'tokens',
        skillName: skill.name,
        filePath: skill.relativePath,
        message: `Rule file is ${Buffer.byteLength(skill.rawContent, 'utf8')} bytes (exceeds Antigravity 24,000-byte per-file cap).`,
        suggestion: 'Split oversized guidelines into on-demand SKILL.md files to avoid truncation.',
      });
    }

    // 2. Invisible Unicode / Bidi override scan
    const lines = skill.rawContent.replace(/\r\n/g, '\n').split('\n');
    lines.forEach((line, idx) => {
      if (INVISIBLE_UNICODE_REGEX.test(line)) {
        securityFindings++;
        diagnostics.push({
          code: 'SEC000',
          severity: 'error',
          category: 'security',
          skillName: skill.name,
          filePath: skill.relativePath,
          line: idx + 1,
          message: 'Hidden zero-width or bidirectional Unicode control characters detected.',
          suggestion: 'Strip invisible characters to prevent stealth prompt injection.',
        });
      }

      // Check imperative prose without deterministic backing
      if (IMPERATIVE_PROSE_REGEX.test(line)) {
        const matchingRule = skill.rules.find((r) => r.line === idx + 1);
        const isEnforced = Boolean(matchingRule && (matchingRule.explicit || guardCompiled));

        if (matchingRule && isEnforced) {
          enforcedRules++;
        } else {
          totalFragileRules++;
          diagnostics.push({
            code: 'FRG001',
            severity: matchingRule ? 'error' : 'warn',
            category: 'fragility',
            skillName: skill.name,
            filePath: skill.relativePath,
            line: idx + 1,
            message: matchingRule
              ? `Unenforced hard rule ("${matchingRule.pattern}") — LLM can ignore markdown prose.`
              : `Imperative prose rule lacks a deterministic hook or @guard annotation.`,
            suggestion: 'Run `hardrule compile` to generate deterministic PreToolUse / pre-commit guards.',
          });
        }
      }
    });

    // 3. Security pattern scan across markdown and bundled scripts
    const scanTargets = [
      { label: skill.relativePath, content: skill.rawContent },
      ...skill.scripts.map((s) => ({ label: s.relativePath, content: s.content })),
    ];

    for (const target of scanTargets) {
      for (const sec of SECURITY_PATTERNS) {
        if (sec.regex.test(target.content)) {
          securityFindings++;
          diagnostics.push({
            code: sec.code,
            severity: sec.severity,
            category: 'security',
            skillName: skill.name,
            filePath: target.label,
            message: sec.message,
            suggestion: sec.suggestion,
          });
        }
      }
    }

    // 4. Custom plugin auditors
    for (const plugin of options.plugins ?? []) {
      if (!plugin.audit) continue;
      const customDiagnostics = plugin.audit(skill);
      for (const cd of customDiagnostics) {
        if (cd.category === 'security') securityFindings++;
        diagnostics.push(cd);
      }
    }
  }

  // 4. Pairwise trigger collision matrix
  const routingDocs = skills
    .filter((s) => s.description.length > 0)
    .map((s) => ({ name: s.name, text: `${s.name} ${s.description}` }));

  const similarities = computeTfIdfCosine(routingDocs);
  const collisions: CollisionPair[] = [];

  for (const [key, data] of similarities.entries()) {
    if (data.score >= threshold) {
      const [skillA, skillB] = key.split('::');
      const severity: Severity = data.score >= 0.7 ? 'error' : 'warn';
      collisions.push({
        skillA,
        skillB,
        similarity: data.score,
        sharedTokens: data.shared,
        severity,
      });
      diagnostics.push({
        code: 'COL001',
        severity,
        category: 'collision',
        skillName: `${skillA} <-> ${skillB}`,
        filePath: skills.find((s) => s.name === skillA)?.relativePath ?? '',
        message: `Trigger overlap ${(data.score * 100).toFixed(0)}% between "${skillA}" and "${skillB}" (shared: ${data.shared.slice(0, 5).join(', ')}).`,
        suggestion: 'Narrow each skill `description` to mutually exclusive verbs/domains.',
      });
    }
  }

  collisions.sort((a, b) => b.similarity - a.similarity);

  // 5. Overall Health Score (100 minus weighted deductions)
  let penalty = 0;
  for (const d of diagnostics) {
    if (d.severity === 'error') penalty += 15;
    else if (d.severity === 'warn') penalty += 6;
    else penalty += 2;
  }
  const score = Math.max(0, Math.min(100, 100 - penalty));

  return {
    scannedDir: path.resolve(scannedDir),
    skills,
    diagnostics,
    collisions,
    totalFragileRules,
    enforcedRules,
    securityFindings,
    score,
    grade: gradeFromScore(score),
  };
}

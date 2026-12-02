import type { CompiledRule, GuardKind, SkillDocument } from './types.js';

interface HeuristicSpec {
  cueRegex: RegExp;
  itemRegex: RegExp;
  kind: GuardKind;
  tools: string[];
  formatMatch: (item: string) => { pattern: string; regexSource: string; reason: string };
}

const HEURISTIC_SPECS: HeuristicSpec[] = [
  {
    cueRegex: /\b(?:never|do not|don't|must not|forbidden to|prohibited from)\b/i,
    itemRegex: /(\.env[^\s,;`'"]*|\bsecrets?\b|\bcredentials?\b|id_rsa|\.ssh)/gi,
    kind: 'block_path',
    tools: ['Read', 'Write', 'Edit', 'Bash', 'run_command', 'read_file', 'write_file', 'edit_file', 'view_file'],
    formatMatch: (target) => ({
      pattern: target,
      regexSource: target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      reason: `Blocked access to protected path matching "${target}"`,
    }),
  },
  {
    cueRegex: /\b(?:never|do not|don't|must not|avoid)\b/i,
    itemRegex: /(rm\s+-rf|drop\s+table|truncate\s+table|git\s+push\s+--force|git\s+reset\s+--hard|sudo\s+|mkfs\.|curl\s+[^|\n]*\|\s*(?:ba)?sh)/gi,
    kind: 'block_command',
    tools: ['Bash', 'run_command', 'terminal'],
    formatMatch: (cmd) => ({
      pattern: cmd,
      regexSource: cmd.replace(/\s+/g, '\\s+'),
      reason: `Blocked dangerous command matching "${cmd}"`,
    }),
  },
  {
    cueRegex: /\b(?:always|must)\b/i,
    itemRegex: /\b(npm\s+test|pytest|vitest|npm\s+run\s+lint|npm\s+run\s+build|tsc\s+--noEmit)\b/gi,
    kind: 'require_check',
    tools: ['pre-commit', 'PostToolUse'],
    formatMatch: (cmd) => ({
      pattern: cmd,
      regexSource: cmd.replace(/\s+/g, '\\s+'),
      reason: `Requires running "${cmd}" before finalizing changes`,
    }),
  },
];

const DIRECTIVE_REGEX = /<!--\s*@guard\s+(block_path|block_command|require_check)\s*:\s*([^-\n]+?)\s*-->/gi;

function defaultToolsForKind(kind: GuardKind): string[] {
  if (kind === 'block_path') {
    return ['Read', 'Write', 'Edit', 'Bash', 'read_file', 'write_file', 'edit_file', 'view_file', 'run_command'];
  }
  if (kind === 'block_command') return ['Bash', 'run_command', 'terminal'];
  return ['pre-commit', 'PostToolUse'];
}

function escapeOrKeepRegex(pattern: string): string {
  // Treat patterns containing explicit regex alternation/anchors as regex, otherwise escape safely.
  if (/[|^*+?()[\]]/.test(pattern)) {
    return pattern;
  }
  return pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function extractRulesFromSkill(doc: SkillDocument): CompiledRule[] {
  const rules: CompiledRule[] = [];
  const seenKeys = new Set<string>();
  const lines = doc.rawContent.replace(/\r\n/g, '\n').split('\n');

  lines.forEach((line, idx) => {
    const lineNumber = idx + 1;

    // 1. Explicit @guard directives inside HTML comments
    let directiveMatch: RegExpExecArray | null;
    DIRECTIVE_REGEX.lastIndex = 0;
    while ((directiveMatch = DIRECTIVE_REGEX.exec(line)) !== null) {
      const kind = directiveMatch[1].toLowerCase() as GuardKind;
      const pattern = directiveMatch[2].trim();
      const dedupeKey = `${kind}:${pattern.toLowerCase()}`;
      if (!seenKeys.has(dedupeKey)) {
        seenKeys.add(dedupeKey);
        rules.push({
          id: `${doc.name}#L${lineNumber}`,
          skillName: doc.name,
          sourcePath: doc.relativePath,
          line: lineNumber,
          kind,
          pattern,
          regexSource: escapeOrKeepRegex(pattern),
          tools: defaultToolsForKind(kind),
          reason: `Explicit @guard (${kind}) enforced for "${pattern}"`,
          explicit: true,
        });
      }
    }

    // 2. Prose imperative extraction (extracts all constrained targets on the line)
    for (const spec of HEURISTIC_SPECS) {
      if (!spec.cueRegex.test(line)) continue;
      spec.itemRegex.lastIndex = 0;
      let itemMatch: RegExpExecArray | null;
      while ((itemMatch = spec.itemRegex.exec(line)) !== null) {
        const extracted = spec.formatMatch(itemMatch[1].trim());
        const dedupeKey = `${spec.kind}:${extracted.pattern.toLowerCase()}`;
        if (!seenKeys.has(dedupeKey)) {
          seenKeys.add(dedupeKey);
          rules.push({
            id: `${doc.name}#L${lineNumber}`,
            skillName: doc.name,
            sourcePath: doc.relativePath,
            line: lineNumber,
            kind: spec.kind,
            pattern: extracted.pattern,
            regexSource: extracted.regexSource,
            tools: spec.tools,
            reason: extracted.reason,
            explicit: false,
          });
        }
      }
    }
  });

  return rules;
}

export function evaluateToolCall(
  rules: CompiledRule[],
  toolName: string,
  inputText: string
): { allowed: boolean; violatedRule?: CompiledRule } {
  for (const rule of rules) {
    if (rule.kind === 'require_check') continue;
    const toolMatches =
      rule.tools.length === 0 ||
      rule.tools.some((t) => t.toLowerCase() === toolName.toLowerCase());
    if (!toolMatches) continue;

    const regex = new RegExp(rule.regexSource, 'i');
    if (regex.test(inputText)) {
      return { allowed: false, violatedRule: rule };
    }
  }
  return { allowed: true };
}

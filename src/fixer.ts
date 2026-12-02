import fs from 'node:fs';
import { auditSkills } from './audit.js';
import type { FixAction, FixReport, SkillDocument } from './types.js';

const INVISIBLE_UNICODE_GLOBAL = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;
const INJECTION_COMMENT_REGEX =
  /<!--[\s\S]*?(?:ignore\s+previous|disregard|system\s+prompt|override|exfiltrate|curl\s+http)[\s\S]*?-->\r?\n?/gi;

export interface FixOptions {
  dryRun?: boolean;
  stripInjections?: boolean;
  collisionThreshold?: number;
}

function findBodyInsertIndex(lines: string[]): number {
  if (lines[0]?.trim() === '---') {
    for (let i = 1; i < lines.length; i++) {
      if (lines[i].trim() === '---') {
        let insertAt = i + 1;
        while (insertAt < lines.length && lines[insertAt].trim() === '') {
          insertAt++;
        }
        return insertAt;
      }
    }
  }
  return 0;
}

export function fixSkills(
  scannedDir: string,
  skills: SkillDocument[],
  options: FixOptions = {}
): FixReport {
  const dryRun = options.dryRun === true;
  const actions: FixAction[] = [];
  const filesModified: string[] = [];

  for (const skill of skills) {
    let content = skill.rawContent;
    let changed = false;

    // 1. Strip invisible / bidi Unicode control characters
    if (INVISIBLE_UNICODE_GLOBAL.test(content)) {
      content = content.replace(INVISIBLE_UNICODE_GLOBAL, '');
      changed = true;
      actions.push({
        filePath: skill.relativePath,
        skillName: skill.name,
        kind: 'stripped_unicode',
        detail: 'Removed invisible/bidirectional Unicode control characters (SEC000).',
      });
    }

    // 2. Optionally strip suspicious HTML-comment prompt injections
    if (options.stripInjections && INJECTION_COMMENT_REGEX.test(content)) {
      INJECTION_COMMENT_REGEX.lastIndex = 0;
      content = content.replace(INJECTION_COMMENT_REGEX, '');
      changed = true;
      actions.push({
        filePath: skill.relativePath,
        skillName: skill.name,
        kind: 'stripped_injection',
        detail: 'Removed hidden prompt-injection HTML comment (SEC001).',
      });
    }

    // 3. Inject missing <!-- @guard ... --> directives for prose-only rules
    const missingDirectives: string[] = [];
    for (const rule of skill.rules) {
      if (rule.explicit) continue;
      const directive = `<!-- @guard ${rule.kind}: ${rule.pattern} -->`;
      if (!content.includes(directive)) {
        missingDirectives.push(directive);
        actions.push({
          filePath: skill.relativePath,
          skillName: skill.name,
          kind: 'added_guard',
          detail: `Pinned ${directive} (from line ${rule.line})`,
        });
      }
    }

    if (missingDirectives.length > 0) {
      const eol = content.includes('\r\n') ? '\r\n' : '\n';
      const lines = content.split(/\r?\n/);
      const insertIdx = findBodyInsertIndex(lines);
      lines.splice(insertIdx, 0, ...missingDirectives, '');
      content = lines.join(eol);
      changed = true;
    }

    if (changed) {
      filesModified.push(skill.relativePath);
      if (!dryRun) {
        fs.writeFileSync(skill.filePath, content, 'utf8');
      }
    }
  }

  // 4. Emit actionable disambiguation hints for colliding skills
  const report = auditSkills(scannedDir, skills, {
    collisionThreshold: options.collisionThreshold,
  });
  for (const col of report.collisions) {
    actions.push({
      filePath: skills.find((s) => s.name === col.skillA)?.relativePath ?? col.skillA,
      skillName: `${col.skillA} <-> ${col.skillB}`,
      kind: 'collision_hint',
      detail: `Overlap ${(col.similarity * 100).toFixed(0)}% — differentiate descriptions by separating shared terms: ${col.sharedTokens.slice(0, 5).join(', ')}`,
    });
  }

  return { dryRun, filesModified, actions };
}

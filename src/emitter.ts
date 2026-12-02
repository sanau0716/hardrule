import fs from 'node:fs';
import path from 'node:path';
import type { SkillDocument, TargetPlatform } from './types.js';

export interface BuildResult {
  outDir: string;
  targets: TargetPlatform[];
  filesWritten: string[];
}

const GEMINI_TOOL_MAP: Array<[RegExp, string]> = [
  [/\bBash\b/g, 'run_command'],
  [/\bRead\b/g, 'read_file'],
  [/\bWrite\b/g, 'write_file'],
  [/\bEdit\b/g, 'edit_file'],
];

const TOOL_TRANSLATIONS: Record<TargetPlatform, Array<[RegExp, string]>> = {
  claude: [
    [/\brun_command\b/g, 'Bash'],
    [/\bread_file\b/g, 'Read'],
    [/\bwrite_file\b/g, 'Write'],
    [/\bedit_file\b/g, 'Edit'],
  ],
  cursor: [
    [/\bBash\b/g, 'terminal'],
    [/\brun_command\b/g, 'terminal'],
  ],
  codex: [
    [/\bRead\b/g, 'read_file'],
  ],
  gemini: GEMINI_TOOL_MAP,
  antigravity: GEMINI_TOOL_MAP,
  copilot: [],
};

function translateBody(body: string, target: TargetPlatform): string {
  let output = body;
  for (const [pattern, replacement] of TOOL_TRANSLATIONS[target]) {
    output = output.replace(pattern, replacement);
  }
  return output.trim();
}

function sanitizeSkillSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'skill';
}

function emitPerSkillFiles(
  skills: SkillDocument[],
  targetDir: string,
  target: TargetPlatform,
  formatFile: (skill: SkillDocument, translatedBody: string) => { relPath: string; content: string }
): string[] {
  const written: string[] = [];
  for (const skill of skills) {
    const translated = translateBody(skill.body, target);
    const { relPath, content } = formatFile(skill, translated);
    const dest = path.join(targetDir, relPath);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, `${content.trim()}\n`, 'utf8');
    written.push(dest);
  }
  return written;
}

function emitBundledMarkdown(
  skills: SkillDocument[],
  destPath: string,
  target: TargetPlatform,
  header: string
): string[] {
  const sections = skills.map((skill) => {
    const translated = translateBody(skill.body, target);
    const guardNote =
      skill.rules.length > 0
        ? `\n> Deterministic guards enforced by \`hardrule\`: ${skill.rules.map((r) => `${r.kind}:${r.pattern}`).join(', ')}\n`
        : '';
    return `## Skill: ${skill.name}\n\n*Trigger:* ${skill.description || 'Manual / contextual'}\n${guardNote}\n${translated}`;
  });

  const content = `${header}\n\n${sections.join('\n\n---\n\n')}\n`;
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  fs.writeFileSync(destPath, content, 'utf8');
  return [destPath];
}

export function buildTargets(
  rootDir: string,
  skills: SkillDocument[],
  targets: TargetPlatform[] = ['claude', 'cursor', 'codex', 'gemini', 'copilot', 'antigravity'],
  outSubdir = 'dist-agents'
): BuildResult {
  const absOut = path.resolve(rootDir, outSubdir);
  const filesWritten: string[] = [];

  for (const target of targets) {
    if (target === 'claude') {
      filesWritten.push(
        ...emitPerSkillFiles(skills, path.join(absOut, 'claude', '.claude', 'skills'), target, (skill, body) => {
          const slug = sanitizeSkillSlug(skill.name);
          return {
            relPath: path.join(slug, 'SKILL.md'),
            content: `---\nname: ${skill.name}\ndescription: ${JSON.stringify(skill.description)}\n---\n\n${body}`,
          };
        })
      );
    } else if (target === 'gemini') {
      filesWritten.push(
        ...emitPerSkillFiles(skills, path.join(absOut, 'gemini', '.gemini', 'skills'), target, (skill, body) => {
          const slug = sanitizeSkillSlug(skill.name);
          return {
            relPath: path.join(slug, 'SKILL.md'),
            content: `---\nname: ${skill.name}\ndescription: ${JSON.stringify(skill.description)}\n---\n\n${body}`,
          };
        })
      );
    } else if (target === 'antigravity') {
      filesWritten.push(
        ...emitPerSkillFiles(
          skills,
          path.join(absOut, 'antigravity', '.agents', 'skills'),
          target,
          (skill, body) => {
            const slug = sanitizeSkillSlug(skill.name);
            return {
              relPath: path.join(slug, 'SKILL.md'),
              content: `---\nname: ${skill.name}\ndescription: ${JSON.stringify(skill.description)}\n---\n\n${body}`,
            };
          }
        )
      );
    } else if (target === 'cursor') {
      filesWritten.push(
        ...emitPerSkillFiles(skills, path.join(absOut, 'cursor', '.cursor', 'rules'), target, (skill, body) => {
          const slug = sanitizeSkillSlug(skill.name);
          const globs = skill.frontmatter.globs?.join(', ') ?? '**/*';
          const alwaysApply = skill.frontmatter.alwaysApply ?? false;
          return {
            relPath: `${slug}.mdc`,
            content: `---\ndescription: ${JSON.stringify(skill.description)}\nglobs: ${globs}\nalwaysApply: ${alwaysApply}\n---\n\n${body}`,
          };
        })
      );
    } else if (target === 'codex') {
      filesWritten.push(
        ...emitBundledMarkdown(
          skills,
          path.join(absOut, 'codex', 'AGENTS.md'),
          'codex',
          '<!-- Auto-generated by hardrule for OpenAI Codex -->\n# Repository Agent Skills'
        )
      );
    } else if (target === 'copilot') {
      filesWritten.push(
        ...emitBundledMarkdown(
          skills,
          path.join(absOut, 'copilot', '.github', 'copilot-instructions.md'),
          'copilot',
          '<!-- Auto-generated by hardrule for GitHub Copilot -->\n# Copilot Repository Instructions'
        )
      );
    }
  }

  return {
    outDir: absOut,
    targets,
    filesWritten,
  };
}

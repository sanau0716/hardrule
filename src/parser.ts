import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  BundledScript,
  Capability,
  SkillDocument,
  SkillFrontmatter,
} from './types.js';
import { extractRulesFromSkill } from './rules.js';

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'dist-agents',
  '.hardrule',
  '.skillc',
  '.next',
  '__pycache__',
  '.venv',
]);

const SCRIPT_EXTENSIONS = new Set(['.sh', '.bash', '.ps1', '.py', '.js', '.mjs', '.ts']);

export function sha256(content: string): string {
  return crypto.createHash('sha256').update(content, 'utf8').digest('hex');
}

function unquote(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

/**
 * Lightweight zero-dependency YAML frontmatter parser covering scalars,
 * multiline blocks (| and >), inline arrays, and bullet lists.
 */
export function parseFrontmatter(raw: string): { frontmatter: SkillFrontmatter; body: string } {
  const normalized = raw.replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) {
    return { frontmatter: { raw: {} }, body: normalized };
  }

  const endMarker = normalized.indexOf('\n---\n', 4);
  const altEnd = normalized.endsWith('\n---') ? normalized.length - 4 : -1;
  const closeIdx = endMarker !== -1 ? endMarker : altEnd;

  if (closeIdx === -1) {
    return { frontmatter: { raw: {} }, body: normalized };
  }

  const yamlBlock = normalized.slice(4, closeIdx);
  const body = normalized.slice(closeIdx + 5).replace(/^\n/, '');
  const lines = yamlBlock.split('\n');
  const rawMap: Record<string, unknown> = {};

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim() || line.trim().startsWith('#')) {
      i++;
      continue;
    }

    const match = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (!match) {
      i++;
      continue;
    }

    const [, key, restRaw] = match;
    const rest = restRaw.trim();

    // Multiline scalar block
    if (rest === '|' || rest === '>') {
      const blockLines: string[] = [];
      i++;
      while (i < lines.length && (/^\s+/.test(lines[i]) || lines[i].trim() === '')) {
        blockLines.push(lines[i].replace(/^\s{2}/, ''));
        i++;
      }
      rawMap[key] = blockLines.join(rest === '|' ? '\n' : ' ').trim();
      continue;
    }

    // Inline array: [a, b]
    if (rest.startsWith('[') && rest.endsWith(']')) {
      const inner = rest.slice(1, -1).trim();
      rawMap[key] = inner ? inner.split(',').map((item) => unquote(item)) : [];
      i++;
      continue;
    }

    // Bullet list on following lines
    if (rest === '') {
      const items: string[] = [];
      let j = i + 1;
      while (j < lines.length && /^\s*-\s+/.test(lines[j])) {
        items.push(unquote(lines[j].replace(/^\s*-\s+/, '')));
        j++;
      }
      if (items.length > 0) {
        rawMap[key] = items;
        i = j;
        continue;
      }
    }

    if (rest === 'true' || rest === 'false') {
      rawMap[key] = rest === 'true';
    } else {
      rawMap[key] = unquote(rest);
    }
    i++;
  }

  const frontmatter: SkillFrontmatter = {
    name: typeof rawMap.name === 'string' ? rawMap.name : undefined,
    description: typeof rawMap.description === 'string' ? rawMap.description : undefined,
    globs: Array.isArray(rawMap.globs) ? rawMap.globs.map(String) : undefined,
    alwaysApply: typeof rawMap.alwaysApply === 'boolean' ? rawMap.alwaysApply : undefined,
    tags: Array.isArray(rawMap.tags) ? rawMap.tags.map(String) : undefined,
    raw: rawMap,
  };

  return { frontmatter, body };
}

function classifySourceKind(filePath: string): SkillDocument['sourceKind'] | null {
  const base = path.basename(filePath);
  const lower = base.toLowerCase();
  const normalized = filePath.replace(/\\/g, '/').toLowerCase();
  if (lower === 'skill.md') return 'skill-md';
  if (lower === 'agents.md') return 'agents-md';
  if (lower === 'claude.md') return 'claude-md';
  if (lower === 'gemini.md') return 'gemini-md';
  if (lower === '.cursorrules' || lower.endsWith('.mdc')) return 'cursor-rule';
  if ((normalized.includes('/.agents/rules/') || normalized.includes('/.agent/rules/')) && lower.endsWith('.md')) {
    return 'agents-rule';
  }
  return null;
}

function collectBundledScripts(skillDir: string, rootDir: string): BundledScript[] {
  const scripts: BundledScript[] = [];

  const visit = (dir: string, depth: number): void => {
    if (depth > 2 || !fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'scripts' || entry.name === 'bin' || depth > 0) {
          visit(fullPath, depth + 1);
        }
      } else if (entry.isFile() && SCRIPT_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
        const content = fs.readFileSync(fullPath, 'utf8');
        scripts.push({
          relativePath: path.relative(rootDir, fullPath).replace(/\\/g, '/'),
          absolutePath: fullPath,
          content,
          sha256: sha256(content),
        });
      }
    }
  };

  visit(skillDir, 0);
  return scripts;
}

function inferCapabilities(body: string, scripts: BundledScript[]): Capability[] {
  const combined = `${body}\n${scripts.map((s) => s.content).join('\n')}`;
  const caps = new Set<Capability>();

  if (/\b(read_file|cat |head |tail |grep |rg |fs\.readFile)/i.test(combined)) caps.add('fs.read');
  if (/\b(write_file|edit_file|tee |sed -i|rm |mv |cp |fs\.writeFile|mkdir)/i.test(combined)) caps.add('fs.write');
  if (/\b(bash|sh |zsh|powershell|run_command|exec|spawn|npx |python |pytest|npm )/i.test(combined) || scripts.length > 0) {
    caps.add('exec');
  }
  if (/\b(curl |wget |fetch\(|https?:\/\/|axios)/i.test(combined)) caps.add('network');
  if (/\b(\.env|process\.env|os\.environ|API_KEY|SECRET|TOKEN)\b/i.test(combined)) caps.add('env');
  if (/\bgit\s+(commit|push|merge|rebase|checkout|branch|status)\b/i.test(combined)) caps.add('git');

  return [...caps];
}

function deriveSkillName(filePath: string, frontmatter: SkillFrontmatter, rootDir: string): string {
  if (frontmatter.name && frontmatter.name.trim()) {
    return frontmatter.name.trim();
  }
  const base = path.basename(filePath);
  if (base.toLowerCase() === 'skill.md') {
    const parent = path.basename(path.dirname(filePath));
    return parent && parent !== '.' ? parent : 'root-skill';
  }
  const rel = path.relative(rootDir, filePath).replace(/\\/g, '/');
  return rel.replace(/\.(md|mdc)$/i, '').replace(/^\./, '');
}

function deriveDescription(frontmatter: SkillFrontmatter, body: string): string {
  if (frontmatter.description && frontmatter.description.trim()) {
    return frontmatter.description.trim();
  }
  const firstParagraph = body
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l.length > 0 && !l.startsWith('#') && !l.startsWith('<!--'));
  return firstParagraph ?? '';
}

export function parseSkillFile(filePath: string, rootDir: string): SkillDocument | null {
  const sourceKind = classifySourceKind(filePath);
  if (!sourceKind) return null;

  const rawContent = fs.readFileSync(filePath, 'utf8');
  const { frontmatter, body } = parseFrontmatter(rawContent);
  const name = deriveSkillName(filePath, frontmatter, rootDir);
  const description = deriveDescription(frontmatter, body);
  const scripts = sourceKind === 'skill-md' ? collectBundledScripts(path.dirname(filePath), rootDir) : [];
  const relativePath = path.relative(rootDir, filePath).replace(/\\/g, '/');

  const doc: SkillDocument = {
    name,
    description,
    filePath,
    relativePath,
    rootDir,
    sourceKind,
    frontmatter,
    body,
    rawContent,
    sha256: sha256(rawContent),
    estimatedTokens: Math.ceil(rawContent.length / 4),
    scripts,
    capabilities: inferCapabilities(body, scripts),
    rules: [],
  };

  doc.rules = extractRulesFromSkill(doc);
  return doc;
}

export function discoverSkills(targetDir: string): SkillDocument[] {
  const absRoot = path.resolve(targetDir);
  if (!fs.existsSync(absRoot)) {
    throw new Error(`Target directory does not exist: ${absRoot}`);
  }

  const stat = fs.statSync(absRoot);
  if (stat.isFile()) {
    const parsed = parseSkillFile(absRoot, path.dirname(absRoot));
    return parsed ? [parsed] : [];
  }

  const foundFiles: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(entry.name)) continue;
        walk(path.join(dir, entry.name));
      } else if (entry.isFile()) {
        const fullPath = path.join(dir, entry.name);
        if (classifySourceKind(fullPath) !== null) {
          foundFiles.push(fullPath);
        }
      }
    }
  };

  walk(absRoot);
  foundFiles.sort();

  const docs: SkillDocument[] = [];
  for (const file of foundFiles) {
    const parsed = parseSkillFile(file, absRoot);
    if (parsed) docs.push(parsed);
  }
  return docs;
}

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { CompiledRule, GuardKind, HardruleConfig, HardrulePlugin } from './types.js';

export interface LoadedWorkspaceConfig {
  configPath?: string;
  config: HardruleConfig;
  plugins: HardrulePlugin[];
  extraRules: CompiledRule[];
}

function defaultToolsForKind(kind: GuardKind): string[] {
  if (kind === 'block_path') {
    return ['Read', 'Write', 'Edit', 'Bash', 'read_file', 'write_file', 'edit_file', 'view_file', 'run_command'];
  }
  if (kind === 'block_command') return ['Bash', 'run_command', 'terminal'];
  return ['pre-commit', 'PostToolUse'];
}

function toRegexSource(pattern: string): string {
  if (/[|^*+?()[\]]/.test(pattern)) return pattern;
  return pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeGuards(
  sourceLabel: string,
  guards: HardruleConfig['customGuards']
): CompiledRule[] {
  if (!guards) return [];
  return guards.map((g, idx) => ({
    id: g.id ?? `${sourceLabel}#G${idx + 1}`,
    skillName: sourceLabel,
    sourcePath: sourceLabel,
    line: 1,
    kind: g.kind,
    pattern: g.pattern,
    regexSource: toRegexSource(g.pattern),
    tools: g.tools && g.tools.length > 0 ? g.tools : defaultToolsForKind(g.kind),
    reason: g.reason ?? `Custom policy (${g.kind}) blocked "${g.pattern}"`,
    explicit: true,
  }));
}

export async function loadWorkspaceConfig(rootDir: string): Promise<LoadedWorkspaceConfig> {
  const absRoot = path.resolve(rootDir);
  const candidates = ['hardrule.config.json', '.hardrule.config.json'];
  const configPath = candidates
    .map((f) => path.join(absRoot, f))
    .find((p) => fs.existsSync(p));

  let config: HardruleConfig = {};
  if (configPath) {
    config = JSON.parse(fs.readFileSync(configPath, 'utf8')) as HardruleConfig;
  }

  const plugins: HardrulePlugin[] = [];
  const extraRules: CompiledRule[] = [
    ...normalizeGuards(configPath ? path.basename(configPath) : 'hardrule.config.json', config.customGuards),
  ];

  const pluginPaths = [...(config.plugins ?? [])];
  const defaultPluginPath = path.join(absRoot, 'hardrule.plugins.mjs');
  if (fs.existsSync(defaultPluginPath) && !pluginPaths.includes('./hardrule.plugins.mjs')) {
    pluginPaths.push('./hardrule.plugins.mjs');
  }

  for (const rel of pluginPaths) {
    const absPlugin = path.resolve(absRoot, rel);
    if (!fs.existsSync(absPlugin)) {
      throw new Error(`Configured hardrule plugin not found: ${absPlugin}`);
    }
    const mod = (await import(pathToFileURL(absPlugin).href)) as {
      default?: HardrulePlugin;
    } & Partial<HardrulePlugin>;
    const plugin: HardrulePlugin = mod.default ?? {
      name: mod.name ?? path.basename(absPlugin),
      audit: mod.audit,
      guards: mod.guards,
    };
    plugins.push(plugin);
    extraRules.push(...normalizeGuards(`plugin:${plugin.name}`, plugin.guards));
  }

  return { configPath, config, plugins, extraRules };
}

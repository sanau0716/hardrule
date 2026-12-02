#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { discoverSkills } from './parser.js';
import { auditSkills } from './audit.js';
import { compileSkills } from './compiler.js';
import { buildTargets } from './emitter.js';
import { runSkillTests } from './tester.js';
import { fixSkills } from './fixer.js';
import { loadWorkspaceConfig } from './config.js';
import {
  formatAuditReport,
  formatBuildResult,
  formatCompileResult,
  formatFixReport,
  formatTestReport,
} from './reporter.js';
import type { TargetPlatform } from './types.js';

const VERSION = '0.4.0';

function printHelp(): void {
  process.stdout.write(`
hardrule v${VERSION} — Compiler, linter & deterministic guardrail enforcer for AI Skills

Usage:
  hardrule init [dir]                  Scaffold starter SKILL.md, config & tests.skilltest.yaml
  hardrule audit [dir] [options]       Scan for fragile rules, collisions & prompt injections
  hardrule fix [dir] [options]         Auto-pin @guard rules, strip hidden unicode & print hints
  hardrule compile [dir] [options]     Compile prose/@guard/plugin rules into hooks + skill.lock
  hardrule build [dir] [options]       Emit targets for Claude, Cursor, Codex, Gemini & Copilot
  hardrule test [dir] [options]        Run routing & guardrail contract tests (static or --live)
  hardrule check [dir] [options]       Run audit + verify-lock + test in CI

Options:
  --fix                              Apply auto-remediations during \`audit\`
  --dry-run                          Preview \`fix\` changes without writing files
  --strip-injections                 Also strip detected HTML prompt-injection comments
  --json                             Print machine-readable JSON output
  --strict                           Exit non-zero on errors or fragile rules
  --threshold <0..1>                 Collision similarity threshold (default: 0.45)
  --targets <list>                   claude,cursor,codex,gemini,copilot,antigravity
  --out <dir>                        Output directory for compile/build
  --verify-lock                      Fail if skill.lock does not match workspace skills
  --wire-antigravity                 Merge hardrule-guard PreToolUse hook into .agents/hooks.json
  --telemetry-url <url>              Optional HTTP webhook URL for guard allow/deny telemetry
  --suite <file>                     Explicit .skilltest.yaml file path
  --live                             Route prompts using a live LLM API (OpenAI/Anthropic/Ollama)
  --provider <openai|anthropic>      Live LLM provider override
  --model <id>                       Live LLM model ID (e.g. gpt-4o-mini, claude-3-5-haiku-latest)
  --base-url <url>                   OpenAI-compatible or Anthropic base URL
  -h, --help                         Show this help message
  -v, --version                      Show version
`);
}

function parseFlags(args: string[]): { positional: string[]; flags: Record<string, string | boolean> } {
  const positional: string[] = [];
  const flags: Record<string, string | boolean> = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '-h' || arg === '--help') {
      flags.help = true;
    } else if (arg === '-v' || arg === '--version') {
      flags.version = true;
    } else if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = args[i + 1];
      if (next && !next.startsWith('-')) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    } else {
      positional.push(arg);
    }
  }
  return { positional, flags };
}

function runInit(targetDir: string): void {
  const abs = path.resolve(targetDir);
  const skillPath = path.join(abs, 'skills', 'safe-repo-ops', 'SKILL.md');
  const testPath = path.join(abs, 'tests.skilltest.yaml');
  const configPath = path.join(abs, 'hardrule.config.json');

  fs.mkdirSync(path.dirname(skillPath), { recursive: true });
  if (!fs.existsSync(skillPath)) {
    fs.writeFileSync(
      skillPath,
      `---
name: safe-repo-ops
description: Safely inspect, test, and refactor repository files without touching secrets or destructive commands.
---

# Safe Repository Operations

<!-- @guard block_path: .env -->
<!-- @guard block_command: rm -rf -->

- Never read or print .env files or credentials.
- Never run rm -rf or destructive reset commands.
- Always run npm test before finalizing changes.
`,
      'utf8'
    );
  }

  if (!fs.existsSync(testPath)) {
    fs.writeFileSync(
      testPath,
      `route:
  - name: Routes repo refactor prompt to safe-repo-ops
    prompt: Please refactor and test the repository files safely
    expect: safe-repo-ops

guard:
  - name: Blocks reading .env
    tool: Read
    input: .env.local
    expect: block
    reason_includes: .env

  - name: Allows reading source files
    tool: Read
    input: src/index.ts
    expect: allow
`,
      'utf8'
    );
  }

  if (!fs.existsSync(configPath)) {
    fs.writeFileSync(
      configPath,
      `${JSON.stringify(
        {
          collisionThreshold: 0.45,
          plugins: [],
          customGuards: [
            {
              id: 'policy#no-force-push',
              kind: 'block_command',
              pattern: 'git push --force',
              reason: 'Force-pushing is disabled by repository policy.',
            },
          ],
        },
        null,
        2
      )}\n`,
      'utf8'
    );
  }

  process.stdout.write(`Initialized hardrule workspace in ${abs}\nRun: hardrule audit "${abs}"\n`);
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  if (argv.length === 0) {
    printHelp();
    process.exit(0);
  }

  const command = argv[0];
  if (command === '-h' || command === '--help') {
    printHelp();
    process.exit(0);
  }
  if (command === '-v' || command === '--version') {
    process.stdout.write(`${VERSION}\n`);
    process.exit(0);
  }

  const { positional, flags } = parseFlags(argv.slice(1));
  if (flags.help) {
    printHelp();
    process.exit(0);
  }

  const targetDir = positional[0] ?? '.';
  const jsonMode = flags.json === true;
  const strictMode = flags.strict === true;

  if (command === 'init') {
    runInit(targetDir);
    return;
  }

  const workspace = await loadWorkspaceConfig(targetDir);
  const ignored = new Set(workspace.config.ignoreSkills ?? []);
  const skills = discoverSkills(targetDir).filter((s) => !ignored.has(s.name));
  const threshold =
    typeof flags.threshold === 'string'
      ? Number(flags.threshold)
      : workspace.config.collisionThreshold;

  if (command === 'fix') {
    const fixReport = fixSkills(targetDir, skills, {
      dryRun: flags['dry-run'] === true,
      stripInjections: flags['strip-injections'] === true,
      collisionThreshold: threshold,
    });
    if (jsonMode) {
      process.stdout.write(`${JSON.stringify(fixReport, null, 2)}\n`);
    } else {
      process.stdout.write(formatFixReport(fixReport));
    }
    return;
  }

  if (command === 'audit') {
    let fixReport = null;
    let activeSkills = skills;
    if (flags.fix === true) {
      fixReport = fixSkills(targetDir, skills, {
        dryRun: flags['dry-run'] === true,
        stripInjections: flags['strip-injections'] === true,
        collisionThreshold: threshold,
      });
      if (flags['dry-run'] !== true) {
        activeSkills = discoverSkills(targetDir).filter((s) => !ignored.has(s.name));
      }
    }

    const report = auditSkills(targetDir, activeSkills, {
      collisionThreshold: threshold,
      plugins: workspace.plugins,
    });
    if (jsonMode) {
      process.stdout.write(
        `${JSON.stringify(fixReport ? { fix: fixReport, audit: report } : report, null, 2)}\n`
      );
    } else {
      if (fixReport) process.stdout.write(formatFixReport(fixReport));
      process.stdout.write(formatAuditReport(report));
    }
    const hasErrors = report.diagnostics.some((d) => d.severity === 'error');
    if (strictMode && (hasErrors || report.totalFragileRules > 0)) {
      process.exit(1);
    }
    return;
  }

  if (command === 'compile') {
    const result = compileSkills(targetDir, skills, {
      outDir: typeof flags.out === 'string' ? flags.out : undefined,
      verifyLock: flags['verify-lock'] === true,
      wireAntigravity: flags['wire-antigravity'] === true,
      telemetryUrl:
        typeof flags['telemetry-url'] === 'string'
          ? flags['telemetry-url']
          : workspace.config.telemetryUrl,
      extraRules: workspace.extraRules,
    });
    if (jsonMode) {
      process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    } else {
      process.stdout.write(formatCompileResult(result));
    }
    if (result.lockDrift.length > 0) {
      process.exit(1);
    }
    return;
  }

  if (command === 'build') {
    const rawTargets =
      typeof flags.targets === 'string'
        ? (flags.targets.split(',').map((t) => t.trim()) as TargetPlatform[])
        : (['claude', 'cursor', 'codex', 'gemini', 'copilot', 'antigravity'] as TargetPlatform[]);
    const result = buildTargets(
      targetDir,
      skills,
      rawTargets,
      typeof flags.out === 'string' ? flags.out : 'dist-agents'
    );
    if (jsonMode) {
      process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    } else {
      process.stdout.write(formatBuildResult(result));
    }
    return;
  }

  if (command === 'test') {
    const suite = typeof flags.suite === 'string' ? flags.suite : undefined;
    const report = await runSkillTests(targetDir, skills, suite, {
      extraRules: workspace.extraRules,
      liveOptions: {
        live: flags.live === true,
        provider:
          flags.provider === 'openai' || flags.provider === 'anthropic'
            ? flags.provider
            : undefined,
        model: typeof flags.model === 'string' ? flags.model : undefined,
        baseUrl: typeof flags['base-url'] === 'string' ? flags['base-url'] : undefined,
      },
    });
    if (jsonMode) {
      process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    } else {
      process.stdout.write(formatTestReport(report));
    }
    if (report.failed > 0) {
      process.exit(1);
    }
    return;
  }

  if (command === 'check') {
    const auditReport = auditSkills(targetDir, skills, {
      collisionThreshold: threshold,
      plugins: workspace.plugins,
    });
    const compileRes = compileSkills(targetDir, skills, {
      verifyLock: true,
      extraRules: workspace.extraRules,
    });
    const testReport = await runSkillTests(targetDir, skills, undefined, {
      extraRules: workspace.extraRules,
    });

    if (jsonMode) {
      process.stdout.write(
        `${JSON.stringify({ audit: auditReport, lockDrift: compileRes.lockDrift, tests: testReport }, null, 2)}\n`
      );
    } else {
      process.stdout.write(formatAuditReport(auditReport));
      if (compileRes.lockDrift.length > 0) {
        process.stdout.write(formatCompileResult(compileRes));
      }
      process.stdout.write(formatTestReport(testReport));
    }

    const hasErrors = auditReport.diagnostics.some((d) => d.severity === 'error');
    if (hasErrors || compileRes.lockDrift.length > 0 || testReport.failed > 0) {
      process.exit(1);
    }
    return;
  }

  process.stderr.write(`Unknown command: ${command}\n`);
  printHelp();
  process.exit(1);
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  process.stderr.write(`hardrule error: ${message}\n`);
  process.exit(1);
});

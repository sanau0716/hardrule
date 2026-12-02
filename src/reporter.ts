import type { AuditReport, FixReport, TestSuiteReport } from './types.js';
import type { CompileResult } from './compiler.js';
import type { BuildResult } from './emitter.js';

const USE_COLOR = !process.env.NO_COLOR && process.stdout.isTTY !== false;

const c = {
  reset: USE_COLOR ? '\x1b[0m' : '',
  bold: USE_COLOR ? '\x1b[1m' : '',
  dim: USE_COLOR ? '\x1b[2m' : '',
  red: USE_COLOR ? '\x1b[31m' : '',
  green: USE_COLOR ? '\x1b[32m' : '',
  yellow: USE_COLOR ? '\x1b[33m' : '',
  cyan: USE_COLOR ? '\x1b[36m' : '',
  magenta: USE_COLOR ? '\x1b[35m' : '',
};

function gradeColor(grade: AuditReport['grade']): string {
  if (grade === 'A+' || grade === 'A') return c.green;
  if (grade === 'B' || grade === 'C') return c.yellow;
  return c.red;
}

export function formatAuditReport(report: AuditReport): string {
  const lines: string[] = [];
  const totalTokens = report.skills.reduce((acc, s) => acc + s.estimatedTokens, 0);

  lines.push('');
  lines.push(`${c.bold}${c.cyan}hardrule audit${c.reset} ${c.dim}${report.scannedDir}${c.reset}`);
  lines.push(`${c.dim}${'─'.repeat(64)}${c.reset}`);
  lines.push(
    `  Skills scanned : ${c.bold}${report.skills.length}${c.reset}  (${totalTokens.toLocaleString()} est. tokens)`
  );
  lines.push(
    `  Health Grade   : ${gradeColor(report.grade)}${c.bold}${report.grade}${c.reset} (${report.score}/100)`
  );
  lines.push(
    `  Fragile rules  : ${report.totalFragileRules > 0 ? c.red : c.green}${report.totalFragileRules} unenforced${c.reset} / ${c.green}${report.enforcedRules} guarded${c.reset}`
  );
  lines.push(
    `  Security flags : ${report.securityFindings > 0 ? c.red : c.green}${report.securityFindings}${c.reset}`
  );
  lines.push(
    `  Collisions     : ${report.collisions.length > 0 ? c.yellow : c.green}${report.collisions.length}${c.reset}`
  );

  if (report.collisions.length > 0) {
    lines.push('');
    lines.push(`${c.bold}Trigger Collision Matrix${c.reset}`);
    for (const col of report.collisions) {
      const pct = `${(col.similarity * 100).toFixed(0)}%`;
      const color = col.severity === 'error' ? c.red : c.yellow;
      lines.push(
        `  ${color}${pct.padStart(4)}${c.reset}  ${col.skillA} ${c.dim}<->${c.reset} ${col.skillB} ${c.dim}[${col.sharedTokens.slice(0, 4).join(', ')}]${c.reset}`
      );
    }
  }

  if (report.diagnostics.length > 0) {
    lines.push('');
    lines.push(`${c.bold}Diagnostics (${report.diagnostics.length})${c.reset}`);
    for (const d of report.diagnostics) {
      const badge =
        d.severity === 'error'
          ? `${c.red}ERR${c.reset}`
          : d.severity === 'warn'
          ? `${c.yellow}WRN${c.reset}`
          : `${c.cyan}INF${c.reset}`;
      const loc = d.line ? `${d.filePath}:${d.line}` : d.filePath;
      lines.push(`  [${badge}] ${c.bold}${d.code}${c.reset} ${c.dim}${loc}${c.reset}`);
      lines.push(`        ${d.message}`);
      if (d.suggestion) {
        lines.push(`        ${c.dim}fix: ${d.suggestion}${c.reset}`);
      }
    }
  } else {
    lines.push('');
    lines.push(`  ${c.green}All skills look clean, unambiguous, and guarded.${c.reset}`);
  }

  if (report.totalFragileRules > 0) {
    lines.push('');
    lines.push(
      `${c.cyan}Next:${c.reset} Run ${c.bold}hardrule compile${c.reset} to turn fragile prose rules into deterministic hooks + skill.lock.`
    );
  }
  lines.push('');
  return lines.join('\n');
}

export function formatCompileResult(result: CompileResult): string {
  const lines: string[] = [];
  lines.push('');
  lines.push(`${c.bold}${c.cyan}hardrule compile${c.reset}`);
  lines.push(`  Compiled rules : ${c.bold}${result.ruleCount}${c.reset}`);
  lines.push(`  Output dir     : ${c.dim}${result.outDir}${c.reset}`);
  for (const file of result.filesWritten) {
    lines.push(`  ${c.green}+${c.reset} ${file}`);
  }
  if (result.lockDrift.length > 0) {
    lines.push(`  ${c.red}Lockfile drift detected:${c.reset}`);
    for (const item of result.lockDrift) {
      lines.push(`    - ${item}`);
    }
  }
  lines.push('');
  return lines.join('\n');
}

export function formatBuildResult(result: BuildResult): string {
  const lines: string[] = [];
  lines.push('');
  lines.push(`${c.bold}${c.cyan}hardrule build${c.reset} ${c.dim}[${result.targets.join(', ')}]${c.reset}`);
  for (const file of result.filesWritten) {
    lines.push(`  ${c.green}+${c.reset} ${file}`);
  }
  lines.push('');
  return lines.join('\n');
}

export function formatFixReport(report: FixReport): string {
  const lines: string[] = [];
  lines.push('');
  lines.push(
    `${c.bold}${c.cyan}hardrule fix${c.reset}${report.dryRun ? ` ${c.yellow}(dry-run)${c.reset}` : ''}`
  );
  if (report.actions.length === 0) {
    lines.push(`  ${c.green}Nothing to fix — all skills are already pinned and clean.${c.reset}`);
    lines.push('');
    return lines.join('\n');
  }

  for (const action of report.actions) {
    const tag =
      action.kind === 'collision_hint'
        ? `${c.yellow}HINT${c.reset}`
        : action.kind === 'stripped_unicode' || action.kind === 'stripped_injection'
        ? `${c.magenta}CLEAN${c.reset}`
        : `${c.green}FIX${c.reset}`;
    lines.push(`  [${tag}] ${c.dim}${action.filePath}${c.reset} ${action.detail}`);
  }
  lines.push('');
  lines.push(
    `  Files ${report.dryRun ? 'would modify' : 'modified'}: ${c.bold}${report.filesModified.length}${c.reset}`
  );
  lines.push('');
  return lines.join('\n');
}

export function formatTestReport(report: TestSuiteReport): string {
  const lines: string[] = [];
  lines.push('');
  lines.push(`${c.bold}${c.cyan}hardrule test${c.reset} ${c.dim}[${report.mode}]${c.reset}`);
  if (report.total === 0) {
    lines.push(`  ${c.yellow}No *.skilltest.yaml suites found.${c.reset}`);
    lines.push('');
    return lines.join('\n');
  }

  for (const r of report.results) {
    const icon = r.passed ? `${c.green}PASS${c.reset}` : `${c.red}FAIL${c.reset}`;
    lines.push(`  [${icon}] (${r.kind}) ${c.bold}${r.name}${c.reset} ${c.dim}— ${r.detail}${c.reset}`);
  }

  const summaryColor = report.failed === 0 ? c.green : c.red;
  lines.push('');
  lines.push(
    `  Summary: ${summaryColor}${report.passed}/${report.total} passed${c.reset}${report.failed > 0 ? `, ${report.failed} failed` : ''}`
  );
  lines.push('');
  return lines.join('\n');
}

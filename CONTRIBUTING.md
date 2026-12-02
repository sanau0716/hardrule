# Contributing to `hardrule`

Contributions are welcome!

## Development Setup

```bash
npm install
npm test
```

## Architecture Overview

- `src/parser.ts` — Discovers and parses `SKILL.md`, `AGENTS.md`, `CLAUDE.md`, `.cursorrules`, and `.mdc` files.
- `src/rules.ts` — Extracts explicit `<!-- @guard ... -->` directives and imperative prose rules, and evaluates tool calls.
- `src/audit.ts` — Fragility linter, security scanner, and pairwise TF-IDF collision matrix.
- `src/fixer.ts` — Auto-remediation (`--fix` / `--dry-run`) for pinning `@guard` rules and stripping invisible Unicode.
- `src/compiler.ts` — Emits `.hardrule/guard.mjs`, `.hardrule/pre-commit.sh`, `.hardrule/claude-hooks.json`, and `skill.lock`.
- `src/emitter.ts` — Cross-agent target generator for Claude Code, Cursor, Codex, Gemini CLI, and Copilot.
- `src/tester.ts` — Zero-token and `--live` LLM routing & guardrail contract test runner.
- `src/config.ts` — Loads `hardrule.config.json` and ESM rule plugins.

## Pull Request Checklist

- Keep zero external runtime dependencies (`package.json` `dependencies` stays empty).
- Add unit tests in `test/hardrule.test.ts` covering any new rule, target, or CLI option.
- Ensure `npm test` passes completely before opening a PR.

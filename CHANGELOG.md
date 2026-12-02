# Changelog

All notable changes to this project will be documented in this file.

## [0.2.0] - 2026-12-02

### Added
- `hardrule` CLI, compiler, linter, and guardrail enforcer for `SKILL.md`, `AGENTS.md`, `CLAUDE.md`, `.cursorrules`, and `.mdc`.
- `hardrule audit` detecting unenforced imperative prose (`FRG001`), prompt-injection / Unicode vectors (`SEC000`–`SEC004`), token bloat (`TOK001`), and pairwise TF-IDF trigger collisions (`COL001`).
- `hardrule fix` and `hardrule audit --fix` (`--dry-run`, `--strip-injections`) for automatic `@guard` pinning, invisible Unicode removal, and trigger-collision disambiguation hints.
- `hardrule compile` generating `.hardrule/guard.mjs` (`PreToolUse`), `.hardrule/pre-commit.sh`, `.hardrule/claude-hooks.json`, and `skill.lock` with `--verify-lock` drift checks.
- `hardrule build` cross-agent emitter targeting Claude Code, Cursor, Codex, Gemini CLI, and GitHub Copilot.
- `hardrule test` zero-token and `--live` LLM routing & guardrail contract test runner for `.skilltest.yaml` / `.skilltest.json`.
- `hardrule.config.json` and JS/ESM custom rule plugin support (`hardrule.plugins.mjs`).

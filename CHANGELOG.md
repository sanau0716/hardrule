# Changelog

All notable changes to this project will be documented in this file.

## [0.4.0] - 2026-12-02

### Added
- Opt-in `--telemetry-url` flag (and `telemetryUrl` in `hardrule.config.json` / `HARDRULE_TELEMETRY_URL` env var) for `.hardrule/guard.mjs` to emit sanitized `allow`/`deny` events to Hardrule Cloud or any webhook endpoint with `HARDRULE_API_KEY` Bearer support.
- `.github/FUNDING.yml` and "For Teams & Enterprise" section in `README.md`.

## [0.3.0] - 2026-12-02

### Added
- Native **Antigravity** support: discovers `GEMINI.md` and `.agents/rules/*.md` files and warns (`TOK002`) when rule files exceed Antigravity's 24,000-byte cap.
- Dual-protocol `.hardrule/guard.mjs` supporting Antigravity `PreToolUse` (`toolCall` stdin $\rightarrow$ `{"decision":"deny"|"allow"}` stdout) alongside Claude Code's `tool_name`/exit-`2` protocol.
- `.hardrule/antigravity-hooks.json` output and `--wire-antigravity` flag on `hardrule compile` to safely merge `hardrule-guard` into `.agents/hooks.json`.
- `antigravity` target in `hardrule build` emitting `.agents/skills/<name>/SKILL.md` with Antigravity tool mappings.

## [0.2.0] - 2026-12-02

### Added
- `hardrule` CLI, compiler, linter, and guardrail enforcer for `SKILL.md`, `AGENTS.md`, `CLAUDE.md`, `.cursorrules`, and `.mdc`.
- `hardrule audit` detecting unenforced imperative prose (`FRG001`), prompt-injection / Unicode vectors (`SEC000`–`SEC004`), token bloat (`TOK001`), and pairwise TF-IDF trigger collisions (`COL001`).
- `hardrule fix` and `hardrule audit --fix` (`--dry-run`, `--strip-injections`) for automatic `@guard` pinning, invisible Unicode removal, and trigger-collision disambiguation hints.
- `hardrule compile` generating `.hardrule/guard.mjs` (`PreToolUse`), `.hardrule/pre-commit.sh`, `.hardrule/claude-hooks.json`, and `skill.lock` with `--verify-lock` drift checks.
- `hardrule build` cross-agent emitter targeting Claude Code, Cursor, Codex, Gemini CLI, and GitHub Copilot.
- `hardrule test` zero-token and `--live` LLM routing & guardrail contract test runner for `.skilltest.yaml` / `.skilltest.json`.
- `hardrule.config.json` and JS/ESM custom rule plugin support (`hardrule.plugins.mjs`).

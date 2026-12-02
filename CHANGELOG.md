# Changelog

All notable changes to this project will be documented in this file.

## [0.2.0] - 2026-12-02

### Added
- `skillc fix` and `skillc audit --fix` (`--dry-run`, `--strip-injections`) for automatic `@guard` pinning, invisible Unicode removal, and trigger-collision disambiguation hints.
- `skillc.config.json` and JS/ESM custom rule plugin support (`skillc.plugins.mjs`) for organization-level custom guards and static auditors.
- Live LLM routing harness (`skillc test --live`) supporting OpenAI-compatible endpoints (including local Ollama) and Anthropic Claude models.

## [0.1.0] - 2026-12-02

### Added
- Skill parser for `SKILL.md`, `AGENTS.md`, `CLAUDE.md`, `.cursorrules`, and `.mdc` files.
- Audit engine detecting unenforced imperative prose (`FRG001`), prompt-injection / Unicode vectors (`SEC000`–`SEC004`), token bloat (`TOK001`), and pairwise TF-IDF trigger collisions (`COL001`).
- Deterministic hook compiler (`skillc compile`) generating `.skillc/guard.mjs` (`PreToolUse`), `.skillc/pre-commit.sh`, `.skillc/claude-hooks.json`, and `skill.lock` with `--verify-lock` drift checks.
- Cross-agent emitter (`skillc build`) targeting Claude Code, Cursor, Codex, Gemini CLI, and GitHub Copilot.
- Zero-token contract test runner (`skillc test`) for `.skilltest.yaml` / `.skilltest.json`.

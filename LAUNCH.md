# `hardrule` Public Launch Kit

## 1. Benchmark Headline Stats (Verified — `BENCHMARK.md`)

Across **21 public GitHub AI skill repositories** (`1,877` `SKILL.md` / `AGENTS.md` / `.cursorrules` files scanned on `2026-12-02`—including `microsoft/skills`, `anthropics/skills`, `vercel-labs/agent-skills`, `mattpocock/skills`, `obra/superpowers`, `trailofbits/skills`, and `PatrickJS/awesome-cursorrules`):
- **86% (18/21 repos)** contain unenforceable safety/workflow prose (`2,399` fragile rules).
- **33% (7/21 repos)** have overlapping skill trigger descriptions (`243` colliding skill pairs).
- **67% (14/21 repos)** have oversized skill/rule files (`332` token or 24KB cap warnings).
- **57% (12/21 repos)** flagged credential/shell patterns (`120` security findings).

See [BENCHMARK.md](./BENCHMARK.md) for the full per-repo table.

---

## 2. GitHub Repository Settings (Applied)

- **URL:** https://github.com/sanau0716/hardrule
- **npm:** https://www.npmjs.com/package/hardrule (`npx hardrule audit .`)

---

## 3. Show HN Draft (Data-Backed)

**Title:**
> Show HN: Hardrule – I audited 1,877 public SKILL.md files and built a guardrail compiler

**Body:**
> Most AI coding agent setups put safety rules like *"Never read `.env`"* or *"Never run `rm -rf`"* in markdown prose (`SKILL.md`, `GEMINI.md`, `AGENTS.md`, `.cursorrules`). Under multi-step reasoning, models silently skip prose—and as repos grow, overlapping `description` frontmatter causes confused-deputy misroutes.
>
> To measure how widespread this is, I ran an audit across 21 popular public AI skill repos (`1,877` files total, including `anthropics/skills`, `vercel-labs/agent-skills`, `microsoft/skills`, `mattpocock/skills`, and `trailofbits/skills`):
> - **86%** of repos contained unenforceable imperative prose (`2,399` rules with no hook backing)
> - **33%** had overlapping skill triggers (`243` colliding pairs at ≥45% TF-IDF similarity)
> - **67%** had oversized skill/rule files risking context bloat or 24KB truncation
>
> So I built **`hardrule`**, a zero-runtime-dependency TypeScript CLI that treats agent instructions like compilable code:
>
> - `npx hardrule audit .` — Flags fragile prose (`FRG001`), computes a Trigger Collision Matrix (`COL001`), checks token/24KB limits (`TOK001`/`TOK002`), and scans for hidden HTML/Unicode injections (`SEC000`–`SEC004`).
> - `npx hardrule fix . --dry-run` — Pins `<!-- @guard ... -->` directives and strips invisible Unicode.
> - `npx hardrule compile .` — Compiles rules into a dual-protocol `PreToolUse` hook (`.hardrule/guard.mjs` for Claude Code + Antigravity), `.hardrule/pre-commit.sh`, and a SHA-256 `skill.lock` manifest.
> - `npx hardrule build .` — Compiles one source to Claude Code, Antigravity (`.agents/skills`), Cursor (`.mdc`), Codex (`AGENTS.md`), Gemini CLI, and Copilot.
> - `npx hardrule test .` — Runs `.skilltest.yaml` routing and guardrail contract tests at zero token cost (plus optional `--live` model evaluation).
>
> Repo: https://github.com/sanau0716/hardrule
> Benchmark methodology & table: https://github.com/sanau0716/hardrule/blob/main/BENCHMARK.md

---

## 4. X / Twitter Thread Draft

1. I audited **1,877** public `SKILL.md` / `AGENTS.md` / `.cursorrules` files across **21** popular GitHub repos. **86%** of repos had unenforceable safety prose (`2,399` rules models can silently skip) and **33%** had colliding skill triggers. So I built **`hardrule`** (`npx hardrule`). 🧵
2. Markdown is a suggestion, not a boundary. `npx hardrule audit .` scans any repo in 2 seconds with zero API keys—surfacing fragile prose rules, a pairwise Trigger Collision Matrix, and hidden HTML/Unicode prompt injections.
3. `npx hardrule compile .` turns those prose/`@guard` rules into deterministic `PreToolUse` hooks (`.hardrule/guard.mjs`) for Claude Code + Antigravity, git `pre-commit.sh`, and a cryptographic `skill.lock`.
4. Full benchmark + open-source CLI (`0` runtime deps, MIT): https://github.com/sanau0716/hardrule

---

## 5. Target "Awesome" Lists for PR Submission

| Repository | Stars | Entry Snippet to Add |
| :--- | ---: | :--- |
| `hesreallyhim/awesome-claude-code` | ~59.2k | `- [hardrule](https://github.com/sanau0716/hardrule) - Zero-dep compiler, linter, and \`PreToolUse\` guardrail enforcer for \`SKILL.md\`, \`CLAUDE.md\`, and \`AGENTS.md\` with trigger-collision checks and \`skill.lock\`.` |
| `PatrickJS/awesome-cursorrules` | ~41.2k | `- [hardrule](https://github.com/sanau0716/hardrule) - Linter, collision detector, and cross-agent compiler turning \`.cursorrules\` / \`SKILL.md\` prose into deterministic hooks and \`.mdc\` targets.` |
| `VoltAgent/awesome-agent-skills` | ~37.7k | `- [hardrule](https://github.com/sanau0716/hardrule) - Audit \`SKILL.md\` packs for fragile rules, trigger collisions, and prompt injections, and compile deterministic \`PreToolUse\` hooks + \`skill.lock\`.` |
| `heilcheng/awesome-agent-skills` | ~6.5k | `- [hardrule](https://github.com/sanau0716/hardrule) - Compiler, security scanner, and zero-token contract test runner (\`npx hardrule\`) for \`SKILL.md\` and \`AGENTS.md\`.` |
| `rohitg00/awesome-claude-code-toolkit` | ~2.9k | `- [hardrule](https://github.com/sanau0716/hardrule) - Compiles \`SKILL.md\` / \`CLAUDE.md\` safety rules into Claude Code \`PreToolUse\` hooks and checks for trigger overlap.` |
| `LLMSecurity/awesome-agent-skills-security` | ~300 | `- [hardrule](https://github.com/sanau0716/hardrule) - Static security & fragility compiler for \`SKILL.md\`: scans hidden injections/Unicode, emits \`skill.lock\`, and compiles deterministic \`PreToolUse\` hooks.` |

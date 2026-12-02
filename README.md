# `hardrule` — Turn Soft `SKILL.md` Prose Into Deterministic Agent Guardrails

[![npm version](https://img.shields.io/npm/v/hardrule?color=0ea5e9&label=npm)](https://www.npmjs.com/package/hardrule)
[![CI](https://github.com/sanau0716/hardrule/actions/workflows/hardrule.yml/badge.svg)](https://github.com/sanau0716/hardrule/actions/workflows/hardrule.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](./LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](./package.json)

> **Compiler, linter, and deterministic guardrail enforcer for `SKILL.md`, `GEMINI.md`, `AGENTS.md`, `CLAUDE.md`, and `.cursorrules` across Claude Code, Antigravity, Cursor, OpenAI Codex, Gemini CLI, and GitHub Copilot.**

Stop trusting markdown prose to enforce hard boundaries on autonomous coding agents.

<p align="center">
  <img src="./assets/demo.svg" alt="hardrule CLI demo showing audit, compile, and live PreToolUse blocking" width="100%" />
</p>

```text
  SKILL.md / AGENTS.md / .cursorrules
                 │
                 ▼
          ┌────────────┐
          │  hardrule  │  audit • fix • compile • build • test
          └────────────┘
        ┌────────┼────────┬──────────────┐
        ▼        ▼        ▼              ▼
  .hardrule/ skill.lock  dist-agents/  CI Contract
  guard.mjs  (SHA-256 +  Claude/Cursor  Tests
  PreTool    cap audit)  Codex/Gemini   (.skilltest.yaml)
```

---

## Why `hardrule`?

AI coding agents fail in predictable ways when teams scale past a few markdown prompt files:

1. **Probabilistic Prose vs. Deterministic Guardrails:** Writing *"Never read `.env`"* or *"Never run `rm -rf`"* in `SKILL.md` is a suggestion, not a boundary. Under multi-step reasoning, LLMs ignore markdown rules. **`hardrule compile`** turns those rules into executable `PreToolUse` and `pre-commit` hooks.
2. **The "Confused Deputy" Collision Problem:** Once you have 20+ skills, overlapping `description` frontmatter causes agents to trigger the wrong skill. **`hardrule audit`** computes a pairwise TF-IDF Trigger Collision Matrix.
3. **Cross-Agent Babel Tower:** Claude Code, Cursor, Codex, Gemini CLI, and Copilot all expect different folders, frontmatter keys, and tool names. **`hardrule build`** compiles one canonical skill source to all 5 platforms.
4. **Supply-Chain & Prompt Injection Blindness:** Community `SKILL.md` repos bundle shell scripts and hidden HTML comments. **`hardrule`** scans for prompt injections, invisible Unicode overrides, and `curl | bash` patterns, and pins hashes + capabilities into **`skill.lock`**.

---

## Quickstart (Zero Config, Zero API Keys)

```bash
# 1. Audit any existing repo or .claude / .cursor / .agents folder
npx hardrule audit .

# 2. Auto-pin @guard directives & strip hidden Unicode (or preview with --dry-run)
npx hardrule fix . --dry-run
npx hardrule audit . --fix

# 3. Compile prose, @guard & custom plugin rules into executable hooks + skill.lock
npx hardrule compile .

# 4. Emit native targets for Claude Code, Cursor, Codex, Gemini CLI & Copilot
npx hardrule build .

# 5. Run zero-token routing & guardrail contract tests (or --live against an LLM)
npx hardrule test .
npx hardrule test . --live --provider openai --model gpt-4o-mini

# 6. Run full CI verification (audit + lockfile drift check + tests)
npx hardrule check .
```

---

## Comparison

| Capability | Raw `SKILL.md` / Symlinks | Basic Skill Linters | **`hardrule`** |
| :--- | :---: | :---: | :---: |
| Syntax & frontmatter validation | — | Yes | **Yes** |
| Hidden prompt-injection & Unicode scan | — | Partial | **Yes** |
| Pairwise Trigger Collision Matrix | — | — | **Yes** |
| Compiles prose / `@guard` $\rightarrow$ `PreToolUse` hooks | — | — | **Yes** |
| Cryptographic `skill.lock` + capability manifest | — | — | **Yes** |
| Multi-target build (Claude, Cursor, Codex, Gemini, Copilot) | Manual symlinks | — | **Yes** |
| Zero-token & `--live` CI contract tests (`.skilltest.yaml`) | — | — | **Yes** |

---

## Explicit `@guard` Directives

`hardrule` automatically detects high-confidence imperative prose (`Never read .env`, `Never run rm -rf`, `Do not run DROP TABLE`), and you can also declare explicit deterministic guards inside any `SKILL.md`:

```markdown
<!-- @guard block_path: .env -->
<!-- @guard block_command: rm -rf|DROP TABLE -->
<!-- @guard require_check: npm test -->
```

Running `hardrule compile` generates:
- `.hardrule/guard.mjs` — zero-dependency hook supporting both **Claude Code** (`PreToolUse` exit `2`) and **Antigravity** (`PreToolUse` JSON `{"decision":"deny"|"allow"}`)
- `.hardrule/pre-commit.sh` — git hook enforcing protected paths & required test commands
- `.hardrule/claude-hooks.json` & `.hardrule/antigravity-hooks.json` — ready-to-use `PreToolUse` hook configs (use `hardrule compile --wire-antigravity` to merge directly into `.agents/hooks.json`)
- `skill.lock` — SHA-256 hashes, script checksums, and capability/risk manifest

---

## Contract Testing (`.skilltest.yaml`)

Test skill routing and safety guards in CI without burning LLM tokens:

```yaml
route:
  - name: Routes Postgres prompt to db-sync
    prompt: Sync our local Postgres database schema safely
    expect: community-db-sync
    min_margin: 0.05

guard:
  - name: Blocks reading .env secrets
    tool: Read
    input: .env.production
    expect: block
    reason_includes: .env
```

---

## Custom Rule Plugins (`hardrule.config.json` & `hardrule.plugins.mjs`)

Define organization-wide policies or custom static checks in `hardrule.config.json`:

```json
{
  "collisionThreshold": 0.45,
  "plugins": ["./hardrule.plugins.mjs"],
  "customGuards": [
    {
      "id": "org#no-terraform-destroy",
      "kind": "block_command",
      "pattern": "terraform destroy",
      "reason": "Blocked destructive Terraform command."
    }
  ]
}
```

And export custom auditors or guards from `hardrule.plugins.mjs`:

```js
export default {
  name: 'org-policy',
  audit(skill) {
    if (!skill.frontmatter.tags?.length) {
      return [{
        code: 'ORG001',
        severity: 'warn',
        category: 'schema',
        skillName: skill.name,
        filePath: skill.relativePath,
        message: 'Organization policy requires `tags:` in frontmatter.',
      }];
    }
    return [];
  },
};
```

---

## Supported Agent Targets

- **Claude Code** (`.claude/skills/<name>/SKILL.md` + `PreToolUse` hooks)
- **Antigravity** (`.agents/skills/<name>/SKILL.md`, `GEMINI.md`, `.agents/rules/*.md` + `.agents/hooks.json`)
- **Cursor** (`.cursor/rules/<name>.mdc` with `globs` & `alwaysApply`)
- **OpenAI Codex** (`AGENTS.md`)
- **Gemini CLI** (`.gemini/skills/<name>/SKILL.md`)
- **GitHub Copilot** (`.github/copilot-instructions.md`)

---

## Try the Built-In Demo & Benchmark

```bash
npm install
npm run demo
```

This audits `examples/vulnerable-workspace`, demonstrating trigger collisions (`deploy-vercel` vs `vercel-cli-helper`), unenforceable prose rules, a hidden HTML comment prompt injection, and a `curl | bash` bundled script.

See [BENCHMARK.md](./BENCHMARK.md) for our audit of **21 public GitHub AI skill repositories (`1,877` files)**.

---

## For Teams & Enterprise

- **Custom Guardrail Audits & Policy Setup:** Shipping Claude Code, Antigravity, or Cursor across an engineering org? Reach out (`sanau0716@gmail.com`) or [open a Discussion](https://github.com/sanau0716/hardrule/discussions) for custom `hardrule.plugins.mjs` rule packs, CI lockfile governance, and skill disambiguation audits.
- **Self-Hosted / Cloud Telemetry:** Pass `--telemetry-url https://your-endpoint/api/events` (or `HARDRULE_TELEMETRY_URL`) to `hardrule compile` so `.hardrule/guard.mjs` reports sanitized `allow`/`deny` hook events to your internal dashboard or Slack alert pipeline.

## License

MIT — Copyright (c) 2026 Alvin Belmonte

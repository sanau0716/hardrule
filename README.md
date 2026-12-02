# `skillc` — TypeScript for AI Skills

> **Compiler, linter, and deterministic guardrail enforcer for `SKILL.md`, `AGENTS.md`, `CLAUDE.md`, and `.cursorrules` across Claude Code, Cursor, OpenAI Codex, Gemini CLI, and GitHub Copilot.**

Stop shipping untested markdown prose to autonomous coding agents.

```text
  SKILL.md / AGENTS.md / .cursorrules
                 │
                 ▼
          ┌────────────┐
          │   skillc   │  audit • compile • build • test
          └────────────┘
        ┌────────┼────────┬──────────────┐
        ▼        ▼        ▼              ▼
   .skillc/  skill.lock  dist-agents/  CI Contract
   guard.mjs (SHA-256 +  Claude/Cursor  Tests
   PreTool   cap audit)  Codex/Gemini   (.skilltest.yaml)
```

---

## Why `skillc`?

AI coding agents fail in predictable ways when teams scale past a few markdown prompt files:

1. **Probabilistic Prose vs. Deterministic Guardrails:** Writing *"Never read `.env`"* or *"Never run `rm -rf`"* in `SKILL.md` is a suggestion, not a boundary. Under multi-step reasoning, LLMs ignore markdown rules. **`skillc compile`** turns those rules into executable `PreToolUse` and `pre-commit` hooks.
2. **The "Confused Deputy" Collision Problem:** Once you have 20+ skills, overlapping `description` frontmatter causes agents to trigger the wrong skill. **`skillc audit`** computes a pairwise TF-IDF Trigger Collision Matrix.
3. **Cross-Agent Babel Tower:** Claude Code, Cursor, Codex, Gemini CLI, and Copilot all expect different folders, frontmatter keys, and tool names. **`skillc build`** compiles one canonical skill source to all 5 platforms.
4. **Supply-Chain & Prompt Injection Blindness:** Community `SKILL.md` repos bundle shell scripts and hidden HTML comments. **`skillc`** scans for prompt injections, invisible Unicode overrides, and `curl | bash` patterns, and pins hashes + capabilities into **`skill.lock`**.

---

## Quickstart (Zero Config, Zero API Keys)

```bash
# 1. Audit any existing repo or .claude / .cursor / .agents folder
npx skillc audit .

# 2. Auto-pin @guard directives & strip hidden Unicode (or preview with --dry-run)
npx skillc fix . --dry-run
npx skillc audit . --fix

# 3. Compile prose, @guard & custom plugin rules into executable hooks + skill.lock
npx skillc compile .

# 4. Emit native targets for Claude Code, Cursor, Codex, Gemini CLI & Copilot
npx skillc build .

# 5. Run zero-token routing & guardrail contract tests (or --live against an LLM)
npx skillc test .
npx skillc test . --live --provider openai --model gpt-4o-mini

# 6. Run full CI verification (audit + lockfile drift check + tests)
npx skillc check .
```

---

## Comparison

| Capability | Raw `SKILL.md` / Symlinks | Basic Skill Linters | **`skillc`** |
| :--- | :---: | :---: | :---: |
| Syntax & frontmatter validation | — | Yes | **Yes** |
| Hidden prompt-injection & Unicode scan | — | Partial | **Yes** |
| Pairwise Trigger Collision Matrix | — | — | **Yes** |
| Compiles prose / `@guard` $\rightarrow$ `PreToolUse` hooks | — | — | **Yes** |
| Cryptographic `skill.lock` + capability manifest | — | — | **Yes** |
| Multi-target build (Claude, Cursor, Codex, Gemini, Copilot) | Manual symlinks | — | **Yes** |
| Zero-token CI contract tests (`.skilltest.yaml`) | — | — | **Yes** |

---

## Explicit `@guard` Directives

`skillc` automatically detects high-confidence imperative prose (`Never read .env`, `Never run rm -rf`, `Do not run DROP TABLE`), and you can also declare explicit deterministic guards inside any `SKILL.md`:

```markdown
<!-- @guard block_path: .env -->
<!-- @guard block_command: rm -rf|DROP TABLE -->
<!-- @guard require_check: npm test -->
```

Running `skillc compile` generates:
- `.skillc/guard.mjs` — zero-dependency hook compatible with Claude Code `PreToolUse` JSON stdin (exits with code `2` when blocked)
- `.skillc/pre-commit.sh` — git hook enforcing protected paths & required test commands
- `.skillc/claude-hooks.json` — ready-to-paste `PreToolUse` hook config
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

## Custom Rule Plugins (`skillc.config.json` & `skillc.plugins.mjs`)

Define organization-wide policies or custom static checks in `skillc.config.json`:

```json
{
  "collisionThreshold": 0.45,
  "plugins": ["./skillc.plugins.mjs"],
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

And export custom auditors or guards from `skillc.plugins.mjs`:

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
- **Cursor** (`.cursor/rules/<name>.mdc` with `globs` & `alwaysApply`)
- **OpenAI Codex** (`AGENTS.md`)
- **Gemini CLI / Antigravity** (`.gemini/skills/<name>/SKILL.md`)
- **GitHub Copilot** (`.github/copilot-instructions.md`)

---

## Try the Built-In Demo

```bash
npm install
npm run demo
```

This audits `examples/vulnerable-workspace`, demonstrating trigger collisions (`deploy-vercel` vs `vercel-cli-helper`), unenforceable prose rules, a hidden HTML comment prompt injection, and a `curl | bash` bundled script.

## License

MIT

# `skillc` Public Launch Kit

## 1. Name Availability Check (Verified)

| Surface | `skillc` | Notes & Uncontested Alternatives |
| :--- | :--- | :--- |
| **npm registry** | **Available** (`404`) | `skillc`, `skillc-cli`, `agent-skillc`, `skillarmor`, `hardrule`, `skillcheck` are available on npm. |
| **GitHub search** | **Contested namespace** | `inhere/skillc` (Go) and `govctl-org/skillc` already exist under other orgs. Publishing under `sanau0716/skillc` works cleanly, or you can adopt an uncontested brand on both GitHub & npm such as **`skillarmor`** or **`hardrule`**. |

---

## 2. GitHub Repository Settings (Copy-Paste)

**About Description (154 chars):**
> Compiler, linter & guardrail enforcer for SKILL.md, AGENTS.md, and .cursorrules — catch trigger collisions, compile deterministic hooks, and sync AI agents.

**Topics (18 tags):**
```text
ai-agents, coding-agent, agent-skills, skill-md, agents-md, claude-code,
cursor-rules, mcp, model-context-protocol, guardrails, prompt-injection,
llm-security, static-analysis, linter, compiler, developer-tools, cli,
spec-driven-development
```

---

## 3. Publish Commands (When Ready)

```powershell
# 1. Create GitHub repository & push main (via authenticated gh CLI)
gh repo create sanau0716/skillc --public --source=. --remote=origin --push

# 2. Tag initial release
git tag v0.2.0
git push origin v0.2.0

# 3. Publish to npm (run `npm login` first if not logged in)
npm publish --access public
```

---

## 4. Show HN Draft

**Title:**
> Show HN: Skillc – Compiler and deterministic guardrail enforcer for SKILL.md and AGENTS.md

**Body:**
> Most AI coding agent setups rely on prose instructions like *"Never read `.env`"* or *"Never run `rm -rf`"* inside `SKILL.md`, `AGENTS.md`, or `.cursorrules`. Under multi-step reasoning, models silently ignore markdown prose—and as repos grow past 20 skills, overlapping `description` triggers cause confused-deputy misroutes.
>
> I built **`skillc`**, a zero-runtime-dependency CLI that treats agent skills like real code:
>
> - `npx skillc audit .` — Flags unenforceable prose rules (`FRG001`), computes a pairwise TF-IDF Trigger Collision Matrix (`COL001`), and scans for hidden HTML prompt injections or invisible Unicode (`SEC000`–`SEC004`).
> - `npx skillc fix . --dry-run` — Pins `<!-- @guard ... -->` directives and strips invisible control characters.
> - `npx skillc compile .` — Compiles rules into executable `PreToolUse` (`guard.mjs`) and `pre-commit.sh` hooks plus a cryptographic `skill.lock` capability manifest.
> - `npx skillc build .` — Compiles one source into Claude Code, Cursor (`.mdc`), Codex (`AGENTS.md`), Gemini CLI, and GitHub Copilot formats.
> - `npx skillc test .` — Runs `.skilltest.yaml` routing and guardrail contract tests in CI at zero token cost (with optional `--live` model evaluation).
>
> Repo: https://github.com/sanau0716/skillc

---

## 5. X / Twitter Thread Draft

1. **Hook:** Your `SKILL.md` says *"Never touch `.env`"*. Your AI agent ignores it by step 6 because markdown is a suggestion, not a boundary. So I built **`skillc`** — TypeScript for AI Skills. `[15s GIF of skillc audit -> compile -> blocked rm -rf]`
2. **What `npx skillc audit` catches in 2 seconds:** Unenforced safety prose, overlapping skill triggers (confused deputy), hidden prompt injections in HTML comments, and unpinned `curl | bash` scripts.
3. **Compile prose into real hooks:** `skillc compile` outputs a zero-dep `PreToolUse` hook (`guard.mjs`) that exits `2` on forbidden actions + a SHA-256 `skill.lock` capability manifest.
4. **Write once, build everywhere:** `skillc build` compiles one skill directory to Claude Code, Cursor `.mdc`, Codex `AGENTS.md`, Gemini CLI, and Copilot. Open source (MIT): https://github.com/sanau0716/skillc

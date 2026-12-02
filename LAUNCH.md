# `hardrule` Public Launch Kit

## 1. Name Availability Check (Verified)

| Surface | `hardrule` | Notes |
| :--- | :--- | :--- |
| **npm registry** | **Available** (`404`) | `npx hardrule` is completely uncontested. |
| **GitHub search** | **Uncontested** | Zero competing `SKILL.md` / AI-agent guardrail repositories under `hardrule`. |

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

## 3. Rename & Publish Commands (When Ready)

```powershell
# 1. Rename existing GitHub repo from skillc -> hardrule (also updates remote URL if using gh)
gh repo rename hardrule --repo sanau0716/skillc --yes
git remote set-url origin https://github.com/sanau0716/hardrule.git

# 2. Push rebrand commit and release tag
git push origin main
git tag -f v0.2.0; git push -f origin v0.2.0

# 3. Set GitHub About description and SEO topics
gh repo edit sanau0716/hardrule --description "Compiler, linter & guardrail enforcer for SKILL.md, AGENTS.md, and .cursorrules — catch trigger collisions, compile deterministic hooks, and sync AI agents." --add-topic "ai-agents,coding-agent,agent-skills,skill-md,agents-md,claude-code,cursor-rules,mcp,model-context-protocol,guardrails,prompt-injection,llm-security,static-analysis,linter,compiler,developer-tools,cli,spec-driven-development"

# 4. Publish to npm (run `npm adduser` first if not logged in)
npm adduser
npm publish --access public
```

---

## 4. Show HN Draft

**Title:**
> Show HN: Hardrule – Compile SKILL.md and AGENTS.md prose into deterministic agent guardrails

**Body:**
> Most AI coding agent setups rely on soft prose instructions like *"Never read `.env`"* or *"Never run `rm -rf`"* inside `SKILL.md`, `AGENTS.md`, or `.cursorrules`. Under multi-step reasoning, models silently ignore markdown prose—and as repos grow past 20 skills, overlapping `description` triggers cause confused-deputy misroutes.
>
> I built **`hardrule`**, a zero-runtime-dependency CLI that treats agent skills like real code:
>
> - `npx hardrule audit .` — Flags unenforceable prose rules (`FRG001`), computes a pairwise TF-IDF Trigger Collision Matrix (`COL001`), and scans for hidden HTML prompt injections or invisible Unicode (`SEC000`–`SEC004`).
> - `npx hardrule fix . --dry-run` — Pins `<!-- @guard ... -->` directives and strips invisible control characters.
> - `npx hardrule compile .` — Compiles rules into executable `PreToolUse` (`guard.mjs`) and `pre-commit.sh` hooks plus a cryptographic `skill.lock` capability manifest.
> - `npx hardrule build .` — Compiles one source into Claude Code, Cursor (`.mdc`), Codex (`AGENTS.md`), Gemini CLI, and GitHub Copilot formats.
> - `npx hardrule test .` — Runs `.skilltest.yaml` routing and guardrail contract tests in CI at zero token cost (with optional `--live` model evaluation).
>
> Repo: https://github.com/sanau0716/hardrule

---

## 5. X / Twitter Thread Draft

1. **Hook:** Your `SKILL.md` says *"Never touch `.env`"*. Your AI agent ignores it by step 6 because markdown is a suggestion, not a boundary. So I built **`hardrule`** — turn soft AI rules into deterministic hooks. `[15s GIF of hardrule audit -> compile -> blocked rm -rf]`
2. **What `npx hardrule audit` catches in 2 seconds:** Unenforced safety prose, overlapping skill triggers (confused deputy), hidden prompt injections in HTML comments, and unpinned `curl | bash` scripts.
3. **Compile prose into real hooks:** `hardrule compile` outputs a zero-dep `PreToolUse` hook (`guard.mjs`) that exits `2` on forbidden actions + a SHA-256 `skill.lock` capability manifest.
4. **Write once, build everywhere:** `hardrule build` compiles one skill directory to Claude Code, Cursor `.mdc`, Codex `AGENTS.md`, Gemini CLI, and Copilot. Open source (MIT): https://github.com/sanau0716/hardrule

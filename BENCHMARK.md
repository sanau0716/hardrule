# State of Public AI Agent Skills (`hardrule` Benchmark)

We cloned and ran `hardrule audit <repo> --json` across **25 popular public AI skill repositories** on GitHub (`2026-12-02`).

- **23** cloned and scanned cleanly (`2` skipped: `gadievron/raptor` timed out on clone; `davila7/claude-code-templates` exceeded stdout buffer size).
- **21** contained discoverable `SKILL.md`, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, or `.cursorrules` files (`VoltAgent/awesome-agent-skills` and `hesreallyhim/awesome-claude-code` are link-only index READMEs).

## Key Findings Across 21 Skill Repositories (`1,877` Files)

| Metric | Count / Share |
| :--- | :--- |
| **Repositories with skill/rule files** | **21** (`1,877` files total) |
| **Repos with unenforced imperative prose (`FRG001`)** | **18 / 21 (86%)** — `2,399` fragile rules |
| **Repos with security / credential / shell flags (`SEC000`–`SEC004`)** | **12 / 21 (57%)** — `120` findings |
| **Repos with colliding skill triggers (`COL001`, ≥45% overlap)** | **7 / 21 (33%)** — `243` colliding pairs |
| **Repos with oversized context / 24KB cap warnings (`TOK001`–`TOK002`)** | **14 / 21 (67%)** — `332` warnings |

> Note: Security findings include legitimate security-training or offensive/defensive documentation skills that intentionally reference credential paths or shell commands, which is why `hardrule` compiles explicit least-privilege capabilities and `skill.lock` manifests rather than guessing intent blindly.

---

## Per-Repository Breakdown

| Repository | Skills | Fragile Rules | Security Flags | Collisions | Token/Size Warnings |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `ComposioHQ/awesome-claude-skills` | 864 | 1,561 | 2 | 15 (64%) | 15 |
| `PatrickJS/awesome-cursorrules` | 257 | 334 | 11 | 111 (79%) | 12 |
| `microsoft/skills` | 220 | 72 | 40 | 105 (100%) | 88 |
| `trailofbits/skills` | 102 | 63 | 9 | 0 | 54 |
| `SnailSploit/Claude-Red` | 79 | 35 | 43 | 0 | 66 |
| `bergside/awesome-design-skills` | 67 | 0 | 0 | 0 | 0 |
| `coreyhaines31/marketingskills` | 55 | 43 | 1 | 0 | 44 |
| `mattpocock/skills` | 42 | 10 | 0 | 2 (70%) | 3 |
| `rohitg00/awesome-claude-code-toolkit` | 41 | 32 | 5 | 1 (48%) | 0 |
| `Illyism/seo-skills` | 32 | 27 | 3 | 0 | 16 |
| `anthropics/skills` | 20 | 17 | 1 | 0 | 8 |
| `obra/superpowers` | 17 | 28 | 1 | 0 | 5 |
| `vercel-labs/agent-skills` | 16 | 31 | 3 | 7 (55%) | 10 |
| `Trystan-SA/product-engineer-skills` | 15 | 5 | 0 | 0 | 0 |
| `ciembor/agent-rules-books` | 14 | 0 | 0 | 0 | 0 |
| `elementalsouls/Claude-OSINT` | 10 | 56 | 1 | 0 | 8 |
| `sno-ai/mda` | 10 | 4 | 0 | 2 (100%) | 0 |
| `michaelshimeles/rstack` | 8 | 9 | 0 | 0 | 1 |
| `Railly/tinte` | 4 | 70 | 0 | 0 | 2 |
| `heilcheng/awesome-agent-skills` | 2 | 2 | 0 | 0 | 0 |
| `level09/enferno` | 2 | 0 | 0 | 0 | 0 |

## Reproduce Locally

```bash
git clone --depth 1 https://github.com/vercel-labs/agent-skills
npx hardrule audit ./agent-skills
```

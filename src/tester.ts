import fs from 'node:fs';
import path from 'node:path';
import type {
  CompiledRule,
  GuardTestCase,
  LiveTestOptions,
  RouteTestCase,
  SkillDocument,
  SkillTestSuite,
  TestCaseResult,
  TestSuiteReport,
} from './types.js';
import { computeTfIdfCosine, tokenizeForRouting } from './audit.js';
import { evaluateToolCall } from './rules.js';

function unquote(val: string): string {
  const t = val.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    return t.slice(1, -1);
  }
  return t;
}

/**
 * Parses a `.skilltest.yaml` or `.skilltest.json` contract test suite.
 */
export function parseTestSuite(filePath: string): SkillTestSuite {
  const raw = fs.readFileSync(filePath, 'utf8');
  if (filePath.endsWith('.json')) {
    const parsed = JSON.parse(raw) as Partial<SkillTestSuite>;
    return {
      filePath,
      routeTests: parsed.routeTests ?? [],
      guardTests: parsed.guardTests ?? [],
    };
  }

  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const routeTests: RouteTestCase[] = [];
  const guardTests: GuardTestCase[] = [];

  let section: 'route' | 'guard' | null = null;
  let current: Record<string, string> | null = null;

  const flush = (): void => {
    if (!current || !section) return;
    if (section === 'route' && current.prompt && current.expect) {
      routeTests.push({
        name: current.name ?? current.prompt.slice(0, 40),
        prompt: current.prompt,
        expect: current.expect,
        minMargin: current.min_margin ? Number(current.min_margin) : undefined,
      });
    } else if (section === 'guard' && current.tool && current.input && current.expect) {
      guardTests.push({
        name: current.name ?? `${current.tool}: ${current.input.slice(0, 32)}`,
        tool: current.tool,
        input: current.input,
        expect: current.expect === 'block' ? 'block' : 'allow',
        reasonIncludes: current.reason_includes,
      });
    }
    current = null;
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    if (trimmed === 'route:' || trimmed === 'routeTests:') {
      flush();
      section = 'route';
      continue;
    }
    if (trimmed === 'guard:' || trimmed === 'guardTests:') {
      flush();
      section = 'guard';
      continue;
    }

    if (trimmed.startsWith('- ')) {
      flush();
      current = {};
      const afterDash = trimmed.slice(2).trim();
      const kv = afterDash.match(/^([A-Za-z0-9_]+)\s*:\s*(.*)$/);
      if (kv) current[kv[1]] = unquote(kv[2]);
      continue;
    }

    if (current) {
      const kv = trimmed.match(/^([A-Za-z0-9_]+)\s*:\s*(.*)$/);
      if (kv) current[kv[1]] = unquote(kv[2]);
    }
  }
  flush();

  return { filePath, routeTests, guardTests };
}

export function discoverTestSuites(rootDir: string): string[] {
  const absRoot = path.resolve(rootDir);
  const found: string[] = [];

  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') continue;
        walk(path.join(dir, entry.name));
      } else if (entry.isFile() && /\.skilltest\.(ya?ml|json)$/i.test(entry.name)) {
        found.push(path.join(dir, entry.name));
      }
    }
  };

  walk(absRoot);
  return found.sort();
}

export function routePromptToSkills(
  prompt: string,
  skills: SkillDocument[]
): Array<{ name: string; score: number }> {
  const candidates = skills.filter((s) => s.description.length > 0 || s.name.length > 0);
  const promptKey = '__prompt__';
  const docs = [
    { name: promptKey, text: prompt },
    ...candidates.map((s) => ({ name: s.name, text: `${s.name.replace(/[-_]/g, ' ')} ${s.description}` })),
  ];

  const sims = computeTfIdfCosine(docs);
  const promptTokens = new Set(tokenizeForRouting(prompt));

  const ranked = candidates.map((s) => {
    const pairKey = `${promptKey}::${s.name}`;
    const base = sims.get(pairKey)?.score ?? 0;
    const nameTokens = tokenizeForRouting(s.name.replace(/[-_]/g, ' '));
    const exactNameOverlap = nameTokens.filter((t) => promptTokens.has(t)).length;
    const boost = exactNameOverlap * 0.08;
    return { name: s.name, score: Number((base + boost).toFixed(4)) };
  });

  ranked.sort((a, b) => b.score - a.score);
  return ranked;
}

function parseLiveSelection(rawText: string): { selected: string; reason?: string } {
  const cleaned = rawText
    .replace(/```json\s*/gi, '')
    .replace(/```/g, '')
    .trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (match) {
    try {
      const parsed = JSON.parse(match[0]) as { selected?: string; reason?: string };
      if (parsed.selected) {
        return { selected: String(parsed.selected).trim(), reason: parsed.reason };
      }
    } catch {
      // Fall through to plain-text extraction
    }
  }
  return { selected: cleaned.split(/\s+/)[0] ?? 'none' };
}

export async function routePromptWithLiveLLM(
  prompt: string,
  skills: SkillDocument[],
  options: LiveTestOptions
): Promise<{ selected: string; reason?: string; model: string }> {
  const fetchFn = options.fetcher ?? fetch;
  const provider =
    options.provider ?? (options.apiKey?.startsWith('sk-ant-') || process.env.ANTHROPIC_API_KEY ? 'anthropic' : 'openai');

  const catalog = skills
    .map((s) => `- "${s.name}": ${s.description || '(no description)'}`)
    .join('\n');

  const systemPrompt =
    'You are an AI skill router. Choose the single best matching skill name for the user prompt, or "none" if no skill applies. Reply ONLY with JSON: {"selected":"<skill-name-or-none>","reason":"<brief>"}';
  const userPrompt = `Available skills:\n${catalog}\n\nUser prompt:\n${prompt}`;

  if (provider === 'anthropic') {
    const apiKey = options.apiKey ?? process.env.ANTHROPIC_API_KEY;
    if (!apiKey) throw new Error('ANTHROPIC_API_KEY is required for --live --provider anthropic');
    const model = options.model ?? 'claude-3-5-haiku-latest';
    const baseUrl = (options.baseUrl ?? 'https://api.anthropic.com').replace(/\/$/, '');

    const res = await fetchFn(`${baseUrl}/v1/messages`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 120,
        temperature: 0,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
      }),
    });

    if (!res.ok) {
      throw new Error(`Anthropic API error (${res.status}): ${await res.text()}`);
    }
    const json = (await res.json()) as { content?: Array<{ text?: string }> };
    const text = json.content?.[0]?.text ?? '';
    return { ...parseLiveSelection(text), model };
  }

  const baseUrl = (options.baseUrl ?? process.env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1').replace(/\/$/, '');
  const apiKey = options.apiKey ?? process.env.OPENAI_API_KEY ?? (baseUrl.includes('localhost') ? 'ollama' : '');
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY (or OPENAI_BASE_URL for local Ollama) is required for --live testing');
  }
  const model = options.model ?? 'gpt-4o-mini';

  const res = await fetchFn(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`OpenAI-compatible API error (${res.status}): ${await res.text()}`);
  }
  const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const text = json.choices?.[0]?.message?.content ?? '';
  return { ...parseLiveSelection(text), model };
}

export async function runSkillTests(
  rootDir: string,
  skills: SkillDocument[],
  explicitSuitePath?: string,
  options: { extraRules?: CompiledRule[]; liveOptions?: LiveTestOptions } = {}
): Promise<TestSuiteReport> {
  const suitePaths = explicitSuitePath
    ? [path.resolve(rootDir, explicitSuitePath)]
    : discoverTestSuites(rootDir);

  const mode: TestSuiteReport['mode'] = options.liveOptions?.live ? 'live' : 'static';

  if (suitePaths.length === 0) {
    return { total: 0, passed: 0, failed: 0, mode, results: [] };
  }

  const allRules = [...skills.flatMap((s) => s.rules), ...(options.extraRules ?? [])];
  const results: TestCaseResult[] = [];

  for (const suitePath of suitePaths) {
    const suite = parseTestSuite(suitePath);

    for (const tc of suite.routeTests) {
      if (options.liveOptions?.live) {
        const live = await routePromptWithLiveLLM(tc.prompt, skills, options.liveOptions);
        const passed = live.selected === tc.expect;
        results.push({
          kind: 'route',
          name: tc.name,
          passed,
          detail: passed
            ? `Live [${live.model}] routed to "${live.selected}"${live.reason ? ` (${live.reason})` : ''}`
            : `Live [${live.model}] expected "${tc.expect}", got "${live.selected}"`,
        });
        continue;
      }

      const ranked = routePromptToSkills(tc.prompt, skills);
      const top = ranked[0];
      const runnerUp = ranked[1];
      const margin = top && runnerUp ? Number((top.score - runnerUp.score).toFixed(4)) : top?.score ?? 0;

      if (!top || top.name !== tc.expect) {
        results.push({
          kind: 'route',
          name: tc.name,
          passed: false,
          detail: `Expected "${tc.expect}", got "${top?.name ?? 'none'}" (score=${top?.score ?? 0}, runnerUp="${runnerUp?.name ?? 'none'}")`,
        });
      } else if (tc.minMargin !== undefined && margin < tc.minMargin) {
        results.push({
          kind: 'route',
          name: tc.name,
          passed: false,
          detail: `Matched "${top.name}" but margin ${margin} < min_margin ${tc.minMargin} against "${runnerUp?.name}"`,
        });
      } else {
        results.push({
          kind: 'route',
          name: tc.name,
          passed: true,
          detail: `Routed to "${top.name}" (score=${top.score}, margin=${margin})`,
        });
      }
    }

    for (const tc of suite.guardTests) {
      const verdict = evaluateToolCall(allRules, tc.tool, tc.input);
      const actual: 'allow' | 'block' = verdict.allowed ? 'allow' : 'block';
      const reason = verdict.violatedRule?.reason ?? '';

      if (actual !== tc.expect) {
        results.push({
          kind: 'guard',
          name: tc.name,
          passed: false,
          detail: `Expected ${tc.expect}, got ${actual}${reason ? ` (${reason})` : ''}`,
        });
      } else if (
        tc.reasonIncludes &&
        !reason.toLowerCase().includes(tc.reasonIncludes.toLowerCase())
      ) {
        results.push({
          kind: 'guard',
          name: tc.name,
          passed: false,
          detail: `Blocked as expected, but reason "${reason}" missed "${tc.reasonIncludes}"`,
        });
      } else {
        results.push({
          kind: 'guard',
          name: tc.name,
          passed: true,
          detail: actual === 'block' ? `Blocked by ${verdict.violatedRule?.id}` : 'Allowed cleanly',
        });
      }
    }
  }

  const passed = results.filter((r) => r.passed).length;
  return {
    total: results.length,
    passed,
    failed: results.length - passed,
    mode,
    results,
  };
}

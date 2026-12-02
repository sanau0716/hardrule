export type Severity = 'error' | 'warn' | 'info';

export type TargetPlatform = 'claude' | 'cursor' | 'codex' | 'gemini' | 'copilot' | 'antigravity';

export type GuardKind = 'block_path' | 'block_command' | 'require_check';

export type Capability = 'fs.read' | 'fs.write' | 'exec' | 'network' | 'env' | 'git';

export interface SkillFrontmatter {
  name?: string;
  description?: string;
  globs?: string[];
  alwaysApply?: boolean;
  tags?: string[];
  raw: Record<string, unknown>;
}

export interface BundledScript {
  relativePath: string;
  absolutePath: string;
  content: string;
  sha256: string;
}

export interface CompiledRule {
  id: string;
  skillName: string;
  sourcePath: string;
  line: number;
  kind: GuardKind;
  pattern: string;
  regexSource: string;
  tools: string[];
  reason: string;
  explicit: boolean;
}

export interface Diagnostic {
  code: string;
  severity: Severity;
  category: 'fragility' | 'security' | 'collision' | 'schema' | 'tokens';
  skillName: string;
  filePath: string;
  line?: number;
  message: string;
  suggestion?: string;
}

export interface CollisionPair {
  skillA: string;
  skillB: string;
  similarity: number;
  sharedTokens: string[];
  severity: Severity;
}

export interface SkillDocument {
  name: string;
  description: string;
  filePath: string;
  relativePath: string;
  rootDir: string;
  sourceKind: 'skill-md' | 'agents-md' | 'claude-md' | 'cursor-rule' | 'gemini-md' | 'agents-rule';
  frontmatter: SkillFrontmatter;
  body: string;
  rawContent: string;
  sha256: string;
  estimatedTokens: number;
  scripts: BundledScript[];
  capabilities: Capability[];
  rules: CompiledRule[];
}

export interface AuditReport {
  scannedDir: string;
  skills: SkillDocument[];
  diagnostics: Diagnostic[];
  collisions: CollisionPair[];
  totalFragileRules: number;
  enforcedRules: number;
  securityFindings: number;
  score: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
}

export interface SkillLockEntry {
  name: string;
  path: string;
  sha256: string;
  capabilities: Capability[];
  guards: Array<{
    id: string;
    kind: GuardKind;
    pattern: string;
    tools: string[];
  }>;
  scripts: Array<{
    path: string;
    sha256: string;
  }>;
  risk: 'low' | 'medium' | 'high';
}

export interface SkillLockFile {
  version: 1;
  generatedBy: string;
  skills: Record<string, SkillLockEntry>;
}

export interface RouteTestCase {
  name: string;
  prompt: string;
  expect: string;
  minMargin?: number;
}

export interface GuardTestCase {
  name: string;
  tool: string;
  input: string;
  expect: 'allow' | 'block';
  reasonIncludes?: string;
}

export interface SkillTestSuite {
  filePath: string;
  routeTests: RouteTestCase[];
  guardTests: GuardTestCase[];
}

export interface TestCaseResult {
  kind: 'route' | 'guard';
  name: string;
  passed: boolean;
  detail: string;
}

export interface TestSuiteReport {
  total: number;
  passed: number;
  failed: number;
  mode: 'static' | 'live';
  results: TestCaseResult[];
}

export interface HardruleConfig {
  collisionThreshold?: number;
  telemetryUrl?: string;
  plugins?: string[];
  customGuards?: Array<{
    id?: string;
    kind: GuardKind;
    pattern: string;
    tools?: string[];
    reason?: string;
  }>;
  ignoreSkills?: string[];
}

export interface HardrulePlugin {
  name: string;
  audit?: (skill: SkillDocument) => Diagnostic[];
  guards?: Array<{
    id?: string;
    kind: GuardKind;
    pattern: string;
    tools?: string[];
    reason?: string;
  }>;
}

export interface FixAction {
  filePath: string;
  skillName: string;
  kind: 'added_guard' | 'stripped_unicode' | 'stripped_injection' | 'collision_hint';
  detail: string;
}

export interface FixReport {
  dryRun: boolean;
  filesModified: string[];
  actions: FixAction[];
}

export interface LiveTestOptions {
  live?: boolean;
  provider?: 'openai' | 'anthropic';
  model?: string;
  baseUrl?: string;
  apiKey?: string;
  fetcher?: typeof fetch;
}

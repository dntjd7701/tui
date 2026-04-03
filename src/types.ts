export type EngineName = 'codex' | 'copilot';

export type TaskStatus =
  | 'queued'
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancel_requested'
  | 'cancelled';

export type RunMode = 'foreground' | 'background';

export type TaskRecord = {
  id: string;
  prompt: string;
  engine: EngineName;
  status: TaskStatus;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  workingDirectory: string;
  logFile: string;
  resultFile: string;
  workerPid?: number;
  enginePid?: number;
  exitCode?: number | null;
  lastError?: string;
};

export type EngineConfig = {
  command: string;
  interactiveDefaults: string[];
  execDefaults?: string[];
  execArgsTemplate?: string[];
  reviewDefaults?: string[];
  reviewArgsTemplate?: string[];
};

export type AppConfig = {
  activeEngine: EngineName;
  workingDirectory: string;
  compatibilityPreamble: string;
  engines: Record<EngineName, EngineConfig>;
};

export type EngineHealth = {
  engine: EngineName;
  available: boolean;
  checkedAt: string;
  message: string;
};

export type LatestTaskSummary = {
  id: string;
  engine: EngineName;
  status: TaskStatus;
  prompt: string;
  createdAt: string;
  resultPreview?: string;
  resultFile?: string;
};

export type HandoffDocument = {
  handoffId: string;
  createdAt: string;
  sourceEngine: EngineName;
  targetEngine: EngineName;
  workingDirectory: string;
  repositoryRoot?: string;
  gitBranch?: string;
  gitStatus: string[];
  note?: string;
  latestTask?: LatestTaskSummary;
};

export type ParsedArgs = {
  flags: Record<string, string | boolean>;
  positionals: string[];
};

export type ExecPlan = {
  engine: EngineName;
  mode: 'interactive' | 'exec' | 'review';
  command: string;
  args: string[];
  workingDirectory: string;
  prompt: string;
  notes: string[];
};

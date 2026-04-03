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
  status: TaskStatus;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  workingDirectory: string;
  logFile: string;
  resultFile: string;
  workerPid?: number;
  codexPid?: number;
  exitCode?: number | null;
  lastError?: string;
};

export type AppConfig = {
  workingDirectory: string;
  compatibilityPreamble: string;
  codex: {
    command: string;
    interactiveDefaults: string[];
    execDefaults: string[];
    reviewDefaults: string[];
  };
};

export type ParsedArgs = {
  flags: Record<string, string | boolean>;
  positionals: string[];
};

export type ExecPlan = {
  mode: 'interactive' | 'exec' | 'review';
  command: string;
  args: string[];
  workingDirectory: string;
  prompt: string;
  notes: string[];
};


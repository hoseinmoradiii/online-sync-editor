import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { spawn, spawnSync } from 'child_process';
import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { ExecuteCodeDto } from './dto/execute-code.dto';

export type SupportedLanguage =
  | 'javascript'
  | 'typescript'
  | 'python'
  | 'c'
  | 'cpp'
  | 'shell';

export interface RuntimeInfo {
  id: SupportedLanguage;
  label: string;
  available: boolean;
  version?: string;
}

export interface ExecutionResult {
  language: SupportedLanguage;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  executionTimeMs: number;
  timedOut: boolean;
  truncated: boolean;
  ranAt: string;
}

interface ProcessResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
  truncated: boolean;
}

const LANGUAGE_ALIASES: Record<string, SupportedLanguage> = {
  javascript: 'javascript',
  js: 'javascript',
  node: 'javascript',
  typescript: 'typescript',
  ts: 'typescript',
  python: 'python',
  python3: 'python',
  py: 'python',
  c: 'c',
  cpp: 'cpp',
  'c++': 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  shell: 'shell',
  sh: 'shell',
  bash: 'shell',
};

const DEFAULT_ENTRY_FILES: Record<SupportedLanguage, string> = {
  javascript: 'main.js',
  typescript: 'main.ts',
  python: 'main.py',
  c: 'main.c',
  cpp: 'main.cpp',
  shell: 'main.sh',
};

@Injectable()
export class ExecutionService {
  private readonly logger = new Logger(ExecutionService.name);
  private readonly timeoutMs: number;
  private readonly maxOutputBytes: number;
  private readonly maxConcurrent: number;
  private activeExecutions = 0;
  private runtimesCache: RuntimeInfo[] | null = null;

  constructor(private readonly configService: ConfigService) {
    const rawTimeout = parseInt(
      this.configService.get<string>('CODE_EXEC_TIMEOUT_MS', '5000'),
      10,
    );
    this.timeoutMs = Number.isFinite(rawTimeout)
      ? Math.min(Math.max(rawTimeout, 1000), 15_000)
      : 5000;

    const rawMaxOutput = parseInt(
      this.configService.get<string>('CODE_EXEC_MAX_OUTPUT', '65536'),
      10,
    );
    this.maxOutputBytes = Number.isFinite(rawMaxOutput)
      ? Math.min(Math.max(rawMaxOutput, 4096), 512_000)
      : 65_536;

    const rawMaxConcurrent = parseInt(
      this.configService.get<string>('CODE_EXEC_MAX_CONCURRENT', '4'),
      10,
    );
    this.maxConcurrent = Number.isFinite(rawMaxConcurrent)
      ? Math.min(Math.max(rawMaxConcurrent, 1), 32)
      : 4;
  }

  getAvailableRuntimes(): RuntimeInfo[] {
    if (this.runtimesCache) {
      return this.runtimesCache;
    }

    const nodeVersion = this.probeCommand('node', ['--version']);
    const pythonVersion = this.probeCommand('python3', ['--version']);
    const gccVersion = this.probeCommand('gcc', ['--version']);
    const gppVersion = this.probeCommand('g++', ['--version']);
    const bashVersion =
      this.probeCommand('bash', ['--version']) ||
      this.probeCommand('sh', ['--version']);
    const hasTsTranspiler = this.canLoadTypeScript() || Boolean(this.probeCommand('tsc', ['--version']));

    this.runtimesCache = [
      {
        id: 'javascript',
        label: 'JavaScript (Node.js)',
        available: Boolean(nodeVersion),
        version: nodeVersion,
      },
      {
        id: 'typescript',
        label: 'TypeScript',
        available: Boolean(nodeVersion) && hasTsTranspiler,
        version: hasTsTranspiler ? nodeVersion : undefined,
      },
      {
        id: 'python',
        label: 'Python 3',
        available: Boolean(pythonVersion),
        version: pythonVersion,
      },
      {
        id: 'c',
        label: 'C (GCC)',
        available: Boolean(gccVersion),
        version: gccVersion,
      },
      {
        id: 'cpp',
        label: 'C++ (G++)',
        available: Boolean(gppVersion),
        version: gppVersion,
      },
      {
        id: 'shell',
        label: 'Shell (Bash)',
        available: Boolean(bashVersion),
        version: bashVersion,
      },
    ];

    return this.runtimesCache;
  }

  async execute(dto: ExecuteCodeDto): Promise<ExecutionResult> {
    const language = this.normalizeLanguage(dto.language);
    if (!language) {
      throw new BadRequestException(
        `Unsupported language "${dto.language}". Supported languages: javascript, typescript, python, c, cpp, shell.`,
      );
    }

    if (this.activeExecutions >= this.maxConcurrent) {
      throw new HttpException(
        'Too many concurrent code executions. Please try again in a moment.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    this.activeExecutions += 1;
    const startTime = Date.now();
    let tmpDir: string | null = null;

    try {
      tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'codesync-exec-'));

      // Write sibling files first (capped to 25 files for safety)
      if (dto.files && dto.files.length > 0) {
        const limitedFiles = dto.files.slice(0, 25);
        for (const file of limitedFiles) {
          const target = this.resolveSafePath(tmpDir, file.path);
          if (!target) continue;
          await fs.mkdir(path.dirname(target), { recursive: true });
          await fs.writeFile(target, file.content ?? '', 'utf8');
        }
      }

      const requestedEntry = dto.entryFile
        ? this.sanitizeRelativePath(dto.entryFile)
        : null;
      const entryRelPath = requestedEntry || DEFAULT_ENTRY_FILES[language];
      const entryFullPath = this.resolveSafePath(tmpDir, entryRelPath);
      if (!entryFullPath) {
        throw new BadRequestException('Invalid entry file path.');
      }

      await fs.mkdir(path.dirname(entryFullPath), { recursive: true });
      await fs.writeFile(entryFullPath, dto.code, 'utf8');

      const result = await this.runByLanguage(
        language,
        tmpDir,
        entryFullPath,
        entryRelPath,
        dto.code,
        dto.stdin ?? '',
      );

      return {
        language,
        stdout: result.stdout,
        stderr: result.stderr,
        exitCode: result.exitCode,
        executionTimeMs: Date.now() - startTime,
        timedOut: result.timedOut,
        truncated: result.truncated,
        ranAt: new Date().toISOString(),
      };
    } finally {
      this.activeExecutions = Math.max(0, this.activeExecutions - 1);
      if (tmpDir) {
        fs.rm(tmpDir, { recursive: true, force: true }).catch((err) => {
          this.logger.warn(
            `Failed to clean temp exec directory ${tmpDir}: ${(err as Error).message}`,
          );
        });
      }
    }
  }

  private async runByLanguage(
    language: SupportedLanguage,
    cwd: string,
    entryFullPath: string,
    entryRelPath: string,
    code: string,
    stdin: string,
  ): Promise<ProcessResult> {
    switch (language) {
      case 'javascript':
        return this.spawnProcess('node', [entryFullPath], cwd, stdin);

      case 'typescript':
        return this.runTypeScript(cwd, entryFullPath, code, stdin);

      case 'python':
        return this.spawnProcess('python3', ['-u', entryFullPath], cwd, stdin);

      case 'c': {
        const outBin = path.join(cwd, 'a.out');
        const compile = await this.spawnProcess(
          'gcc',
          [entryFullPath, '-O2', '-o', outBin],
          cwd,
          '',
        );
        if (compile.exitCode !== 0 || compile.timedOut) {
          return compile;
        }
        return this.spawnProcess(outBin, [], cwd, stdin);
      }

      case 'cpp': {
        const outBin = path.join(cwd, 'a.out');
        const compile = await this.spawnProcess(
          'g++',
          [entryFullPath, '-std=c++17', '-O2', '-o', outBin],
          cwd,
          '',
        );
        if (compile.exitCode !== 0 || compile.timedOut) {
          return compile;
        }
        return this.spawnProcess(outBin, [], cwd, stdin);
      }

      case 'shell': {
        const shellCmd = this.probeCommand('bash', ['--version'])
          ? 'bash'
          : 'sh';
        return this.spawnProcess(shellCmd, [entryRelPath], cwd, stdin);
      }
    }
  }

  private async runTypeScript(
    cwd: string,
    entryFullPath: string,
    code: string,
    stdin: string,
  ): Promise<ProcessResult> {
    const outJs = path.join(
      path.dirname(entryFullPath),
      `${path.basename(entryFullPath, path.extname(entryFullPath))}.__exec.js`,
    );

    // Fast path: transpile in-process using the TypeScript compiler API
    const ts = this.loadTypeScript();
    if (ts) {
      const transpiled = ts.transpileModule(code, {
        fileName: path.basename(entryFullPath),
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
          esModuleInterop: true,
          strict: false,
        },
        reportDiagnostics: true,
      });

      const diagnostics = transpiled.diagnostics ?? [];
      const errors = diagnostics.filter((d) => d.category === ts.DiagnosticCategory.Error);
      if (errors.length > 0) {
        const message = errors
          .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
          .join('\n');
        return {
          stdout: '',
          stderr: message,
          exitCode: 1,
          timedOut: false,
          truncated: false,
        };
      }

      await fs.writeFile(outJs, transpiled.outputText, 'utf8');
      return this.spawnProcess('node', [outJs], cwd, stdin);
    }

    // Fallback: invoke tsc CLI
    const compile = await this.spawnProcess(
      'tsc',
      [
        entryFullPath,
        '--module',
        'commonjs',
        '--target',
        'ES2022',
        '--esModuleInterop',
        '--skipLibCheck',
        '--outDir',
        cwd,
      ],
      cwd,
      '',
    );
    if (compile.exitCode !== 0 || compile.timedOut) {
      return compile;
    }

    const compiledPath = path.join(
      cwd,
      `${path.basename(entryFullPath, path.extname(entryFullPath))}.js`,
    );
    return this.spawnProcess('node', [compiledPath], cwd, stdin);
  }

  private spawnProcess(
    command: string,
    args: string[],
    cwd: string,
    stdin: string,
  ): Promise<ProcessResult> {
    return new Promise((resolve) => {
      const safeEnv: NodeJS.ProcessEnv = {
        PATH: process.env.PATH || '/usr/local/bin:/usr/bin:/bin',
        HOME: cwd,
        TMPDIR: cwd,
        LANG: 'C.UTF-8',
        PYTHONDONTWRITEBYTECODE: '1',
      };

      let child;
      try {
        child = spawn(command, args, {
          cwd,
          env: safeEnv,
          shell: false,
          stdio: ['pipe', 'pipe', 'pipe'],
        });
      } catch (err) {
        resolve({
          stdout: '',
          stderr: `Failed to start runtime "${command}": ${(err as Error).message}`,
          exitCode: 127,
          timedOut: false,
          truncated: false,
        });
        return;
      }

      let stdout = '';
      let stderr = '';
      let stdoutBytes = 0;
      let stderrBytes = 0;
      let timedOut = false;
      let truncated = false;
      let settled = false;

      const finish = (exitCode: number | null) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ stdout, stderr, exitCode, timedOut, truncated });
      };

      const timer = setTimeout(() => {
        timedOut = true;
        stderr += `\n[Execution timed out after ${this.timeoutMs} ms]`;
        try {
          child.kill('SIGKILL');
        } catch {
          // Process may have already exited
        }
        finish(null);
      }, this.timeoutMs);

      child.stdout.on('data', (chunk: Buffer) => {
        if (stdoutBytes >= this.maxOutputBytes) {
          truncated = true;
          return;
        }
        const remaining = this.maxOutputBytes - stdoutBytes;
        const slice = chunk.length > remaining ? chunk.subarray(0, remaining) : chunk;
        stdoutBytes += slice.length;
        stdout += slice.toString('utf8');
        if (chunk.length > remaining) {
          truncated = true;
          stdout += '\n[Output truncated]';
        }
      });

      child.stderr.on('data', (chunk: Buffer) => {
        if (stderrBytes >= this.maxOutputBytes) {
          truncated = true;
          return;
        }
        const remaining = this.maxOutputBytes - stderrBytes;
        const slice = chunk.length > remaining ? chunk.subarray(0, remaining) : chunk;
        stderrBytes += slice.length;
        stderr += slice.toString('utf8');
        if (chunk.length > remaining) {
          truncated = true;
          stderr += '\n[Error output truncated]';
        }
      });

      child.on('error', (err) => {
        stderr +=
          (err as NodeJS.ErrnoException).code === 'ENOENT'
            ? `Runtime "${command}" is not installed on the server.`
            : err.message;
        finish(127);
      });

      child.on('close', (code) => {
        finish(code);
      });

      if (stdin) {
        child.stdin.write(stdin);
      }
      child.stdin.end();
    });
  }

  private normalizeLanguage(input: string): SupportedLanguage | null {
    const key = (input || '').trim().toLowerCase();
    return LANGUAGE_ALIASES[key] ?? null;
  }

  private sanitizeRelativePath(raw: string): string | null {
    const normalized = raw.replace(/\\/g, '/').replace(/^\/+/, '').trim();
    if (!normalized || normalized.includes('\0')) return null;
    const parts = normalized.split('/');
    if (parts.some((p) => p === '..' || p === '')) return null;
    return normalized;
  }

  private resolveSafePath(baseDir: string, relativePath: string): string | null {
    const sanitized = this.sanitizeRelativePath(relativePath);
    if (!sanitized) return null;
    const resolvedBase = path.resolve(baseDir);
    const resolvedTarget = path.resolve(resolvedBase, sanitized);
    if (
      resolvedTarget !== resolvedBase &&
      !resolvedTarget.startsWith(resolvedBase + path.sep)
    ) {
      return null;
    }
    return resolvedTarget;
  }

  private probeCommand(command: string, args: string[]): string | undefined {
    try {
      const res = spawnSync(command, args, {
        encoding: 'utf8',
        timeout: 2000,
        shell: false,
      });
      if (res.status === 0) {
        const line = (res.stdout || res.stderr || '').trim().split('\n')[0];
        return line || 'available';
      }
      return undefined;
    } catch {
      return undefined;
    }
  }

  private loadTypeScript(): typeof import('typescript') | null {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      return require('typescript') as typeof import('typescript');
    } catch {
      return null;
    }
  }

  private canLoadTypeScript(): boolean {
    return this.loadTypeScript() !== null;
  }
}

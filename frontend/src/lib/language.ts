export function detectLanguage(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  const map: Record<string, string> = {
    ts: 'typescript',
    tsx: 'typescript',
    js: 'javascript',
    jsx: 'javascript',
    html: 'html',
    htm: 'html',
    css: 'css',
    scss: 'scss',
    json: 'json',
    py: 'python',
    md: 'markdown',
    sql: 'sql',
    yml: 'yaml',
    yaml: 'yaml',
    sh: 'shell',
    bash: 'shell',
    go: 'go',
    rs: 'rust',
    java: 'java',
    cpp: 'cpp',
    cc: 'cpp',
    cxx: 'cpp',
    c: 'c',
  };
  return map[ext] || 'plaintext';
}

const RUNNABLE_LANGUAGES = new Set([
  'javascript',
  'typescript',
  'python',
  'c',
  'cpp',
  'shell',
]);

export function isRunnableLanguage(language: string): boolean {
  return RUNNABLE_LANGUAGES.has(language.toLowerCase());
}

export function isWebPreviewLanguage(language: string): boolean {
  const lang = language.toLowerCase();
  return lang === 'html' || lang === 'css' || lang === 'scss';
}

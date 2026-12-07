import { ProjectFile } from '@/types';

const LOCAL_WORKSPACE_KEY = 'codesync_local_workspace_v1';

export interface LocalWorkspace {
  name: string;
  files: ProjectFile[];
  updatedAt: string;
}

const DEFAULT_LOCAL_WORKSPACE: LocalWorkspace = {
  name: 'Local Scratchpad',
  updatedAt: new Date().toISOString(),
  files: [
    {
      id: 'local-html',
      name: 'index.html',
      path: 'index.html',
      language: 'html',
      content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Local Sandbox</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <div class="box">
    <h1>Local Coding Mode</h1>
    <p>Everything here is saved in your browser. Click "Publish to Live" to collaborate in real time!</p>
    <button id="run-demo">Test Interaction</button>
  </div>
  <script src="script.js"></script>
</body>
</html>
`,
    },
    {
      id: 'local-css',
      name: 'styles.css',
      path: 'styles.css',
      language: 'css',
      content: `body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: #0f172a;
  color: #e2e8f0;
  font-family: system-ui, sans-serif;
}

.box {
  padding: 2rem;
  border-radius: 14px;
  background: #1e293b;
  border: 1px solid #334155;
  text-align: center;
  max-width: 440px;
}

button {
  margin-top: 1rem;
  padding: 0.65rem 1.25rem;
  background: #10b981;
  color: #022c22;
  font-weight: 700;
  border: none;
  border-radius: 8px;
  cursor: pointer;
}
`,
    },
    {
      id: 'local-js',
      name: 'script.js',
      path: 'script.js',
      language: 'javascript',
      content: `const btn = document.getElementById('run-demo');
let clicks = 0;

if (btn) {
  btn.addEventListener('click', () => {
    clicks++;
    console.log('Local click count:', clicks);
    btn.textContent = \`Clicked \${clicks}x\`;
  });
}
`,
    },
  ],
};

export function loadLocalWorkspace(): LocalWorkspace {
  if (typeof window === 'undefined') return DEFAULT_LOCAL_WORKSPACE;
  try {
    const raw = localStorage.getItem(LOCAL_WORKSPACE_KEY);
    if (!raw) return DEFAULT_LOCAL_WORKSPACE;
    const parsed = JSON.parse(raw) as LocalWorkspace;
    if (!parsed.files || parsed.files.length === 0) return DEFAULT_LOCAL_WORKSPACE;
    return parsed;
  } catch {
    return DEFAULT_LOCAL_WORKSPACE;
  }
}

export function saveLocalWorkspace(workspace: LocalWorkspace): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(
    LOCAL_WORKSPACE_KEY,
    JSON.stringify({ ...workspace, updatedAt: new Date().toISOString() }),
  );
}

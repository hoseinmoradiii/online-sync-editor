export interface TemplateFile {
  name: string;
  path: string;
  language: string;
  content: string;
}

export const STARTER_TEMPLATES: Record<string, TemplateFile[]> = {
  web: [
    {
      name: 'index.html',
      path: 'index.html',
      language: 'html',
      content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>CodeSync Live Preview</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <main class="card">
    <h1>Hello from CodeSync Studio</h1>
    <p>Edit HTML, CSS, or JS and share the link to code live with teammates.</p>
    <button id="counter-btn">Clicked 0 times</button>
  </main>
  <script src="app.js"></script>
</body>
</html>
`,
    },
    {
      name: 'styles.css',
      path: 'styles.css',
      language: 'css',
      content: `body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  font-family: system-ui, -apple-system, sans-serif;
  background: linear-gradient(135deg, #0f172a, #1e1b4b);
  color: #f8fafc;
}

.card {
  max-width: 460px;
  padding: 2rem;
  border-radius: 16px;
  background: rgba(30, 41, 59, 0.85);
  border: 1px solid rgba(148, 163, 184, 0.25);
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.35);
  text-align: center;
}

button {
  margin-top: 1rem;
  padding: 0.7rem 1.4rem;
  border: none;
  border-radius: 10px;
  background: #6366f1;
  color: white;
  font-weight: 600;
  cursor: pointer;
}

button:hover {
  background: #4f46e5;
}
`,
    },
    {
      name: 'app.js',
      path: 'app.js',
      language: 'javascript',
      content: `let count = 0;
const btn = document.getElementById('counter-btn');

if (btn) {
  btn.addEventListener('click', () => {
    count += 1;
    btn.textContent = \`Clicked \${count} time\${count === 1 ? '' : 's'}\`;
    console.log('Button clicked:', count);
  });
}
`,
    },
  ],
  typescript: [
    {
      name: 'index.ts',
      path: 'src/index.ts',
      language: 'typescript',
      content: `interface Task {
  id: number;
  title: string;
  done: boolean;
}

const tasks: Task[] = [
  { id: 1, title: 'Create collaborative project', done: true },
  { id: 2, title: 'Share live link with teammates', done: false },
];

function summarize(items: Task[]): string {
  const completed = items.filter((t) => t.done).length;
  return \`\${completed}/\${items.length} tasks completed\`;
}

console.log(summarize(tasks));
`,
    },
    {
      name: 'README.md',
      path: 'README.md',
      language: 'markdown',
      content: `# TypeScript Workspace

Collaborate in real time with full syntax highlighting and live cursors.
`,
    },
  ],
  python: [
    {
      name: 'main.py',
      path: 'main.py',
      language: 'python',
      content: `def fibonacci(n: int) -> list[int]:
    seq = [0, 1]
    for _ in range(2, n):
        seq.append(seq[-1] + seq[-2])
    return seq[:n]


if __name__ == "__main__":
    print("First 10 Fibonacci numbers:", fibonacci(10))
`,
    },
  ],
  blank: [
    {
      name: 'main.js',
      path: 'main.js',
      language: 'javascript',
      content: `console.log('Welcome to CodeSync Studio!');
`,
    },
  ],
};

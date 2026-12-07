import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        ide: {
          bg: '#0d1117',
          panel: '#161b22',
          border: '#30363d',
          hover: '#21262d',
          accent: '#6366f1',
        },
      },
    },
  },
  plugins: [],
};

export default config;

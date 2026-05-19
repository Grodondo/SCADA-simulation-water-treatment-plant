/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Industrial dark theme palette
        panel:   '#0f1624',
        surface: '#141e2e',
        border:  '#1e2d42',
        'border-light': '#2a3f5e',
        // Status colours
        running: '#10b981',
        stopped: '#64748b',
        fault:   '#ef4444',
        warning: '#f59e0b',
        normal:  '#22d3ee',
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Fira Code', 'Consolas', 'monospace'],
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'flow': 'flow 1.2s linear infinite',
      },
      keyframes: {
        flow: {
          '0%':   { strokeDashoffset: '24' },
          '100%': { strokeDashoffset: '0' },
        },
      },
    },
  },
  plugins: [],
};

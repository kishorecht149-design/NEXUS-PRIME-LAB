import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    '../../packages/ui/src/**/*.{js,ts,jsx,tsx,mdx}', // Support shared UI component scanning!
  ],
  theme: {
    extend: {
      colors: {
        nexus: {
          bg: {
            darkest: '#020408',
            darker: '#060a12',
            dark: '#0b132b',
            card: '#0f1c3f',
          },
          accent: {
            cyan: '#00f0ff',
            orange: '#ff6b00',
            green: '#00ff66',
            magenta: '#ff007f',
            purple: '#7b2cbf',
          },
          text: {
            primary: '#f8f9fa',
            secondary: '#a2a8d3',
            muted: '#4e54c8',
          },
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'sans-serif'],
        mono: ['var(--font-mono)', 'monospace'],
      },
      boxShadow: {
        'glow-cyan': '0 0 15px rgba(0, 240, 255, 0.25), 0 0 3px rgba(0, 240, 255, 0.15)',
        'glow-orange': '0 0 15px rgba(255, 107, 0, 0.25), 0 0 3px rgba(255, 107, 0, 0.15)',
        'glow-green': '0 0 15px rgba(0, 255, 102, 0.25), 0 0 3px rgba(0, 255, 102, 0.15)',
      },
      animation: {
        'pulse-subtle': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
    },
  },
  plugins: [],
};

export default config;

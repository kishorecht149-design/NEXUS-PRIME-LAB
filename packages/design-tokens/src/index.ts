export const COLORS = {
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
  borders: {
    cyan: 'rgba(0, 240, 255, 0.2)',
    orange: 'rgba(255, 107, 0, 0.2)',
    muted: 'rgba(162, 168, 211, 0.1)',
  }
} as const;

export const TYPOGRAPHY = {
  families: {
    sans: 'var(--font-sans, "Outfit", sans-serif)',
    mono: 'var(--font-mono, "JetBrains Mono", monospace)',
  },
  sizes: {
    xs: '0.75rem',
    sm: '0.875rem',
    base: '1rem',
    lg: '1.125rem',
    xl: '1.25rem',
    '2xl': '1.5rem',
    '3xl': '1.875rem',
  }
} as const;

export const EFFECTS = {
  glow: {
    cyan: '0 0 10px rgba(0, 240, 255, 0.4), 0 0 2px rgba(0, 240, 255, 0.2)',
    orange: '0 0 10px rgba(255, 107, 0, 0.4), 0 0 2px rgba(255, 107, 0, 0.2)',
    green: '0 0 10px rgba(0, 255, 102, 0.4), 0 0 2px rgba(0, 255, 102, 0.2)',
  },
  glass: 'backdrop-blur-md bg-opacity-30 border border-opacity-20'
} as const;

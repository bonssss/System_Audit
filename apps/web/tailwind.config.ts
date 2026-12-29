import type { Config } from 'tailwindcss';

const config: Config = {
  // A .light part of the page keeps its light colours inside a dark one
  darkMode: ['variant', '&:is(.dark *):not(.light *)'],
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    // utils.ts holds the severity and grade colours
    './src/lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        background: 'var(--background)',
        foreground: 'var(--foreground)',
        card: {
          DEFAULT: 'var(--card)',
          foreground: 'var(--card-foreground)',
        },
        popover: {
          DEFAULT: 'var(--popover)',
          foreground: 'var(--popover-foreground)',
        },
        primary: {
          DEFAULT: 'var(--primary)',
          foreground: 'var(--primary-foreground)',
          hover: 'var(--primary-hover)',
        },
        secondary: {
          DEFAULT: 'var(--secondary)',
          foreground: 'var(--secondary-foreground)',
        },
        muted: {
          DEFAULT: 'var(--muted)',
          foreground: 'var(--muted-foreground)',
        },
        accent: {
          DEFAULT: 'var(--accent)',
          foreground: 'var(--accent-foreground)',
        },
        destructive: {
          DEFAULT: 'var(--destructive)',
          foreground: 'var(--destructive-foreground)',
        },
        brand: 'var(--brand)',
        'chart-urgent': 'var(--chart-urgent)',
        'chart-other': 'var(--chart-other)',
        border: 'var(--border)',
        'border-strong': 'var(--border-strong)',
        'border-subtle': 'var(--border-subtle)',
        input: 'var(--input)',
        ring: 'var(--ring)',
        surface: {
          DEFAULT: 'var(--surface)',
          hover: 'var(--surface-hover)',
        },
        severity: {
          critical: '#ef4444',
          high: '#f97316',
          medium: '#eab308',
          low: '#3b82f6',
          info: '#64748b',
        },
      },
      borderRadius: {
        lg: '0.75rem',
        md: '0.5rem',
        sm: '0.25rem',
      },
      keyframes: {
        grow: { from: { transform: 'scaleY(0)' } },
        draw: { from: { strokeDashoffset: '1' } },
        widen: { from: { transform: 'scaleX(0)' } },
        tick: { from: { opacity: '0' } },
        rise: { from: { opacity: '0', transform: 'translateY(14px)' } },
        pulsebar: { '0%, 100%': { opacity: '0.3' }, '50%': { opacity: '1' } },
        drift: { from: { transform: 'translateX(-3%)' }, to: { transform: 'translateX(3%)' } },
        sweep: { from: { transform: 'translateX(-100%)' }, to: { transform: 'translateX(420%)' } },
      },
      animation: {
        grow: 'grow 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) backwards',
        draw: 'draw 1.2s ease-out backwards',
        widen: 'widen 0.7s cubic-bezier(0.2, 0.8, 0.2, 1) backwards',
        tick: 'tick 0.4s ease backwards',
        rise: 'rise 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) backwards',
        pulsebar: 'pulsebar 1.3s ease-in-out infinite',
        drift: 'drift 28s ease-in-out infinite alternate',
        sweep: 'sweep 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};

export default config;

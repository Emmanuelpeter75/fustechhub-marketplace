import type { Config } from 'tailwindcss';

// Colours, fonts and radii come from fustechhub_marketplace_design_system.md.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        'hero-top': '#0E1726',
        'navy-deep': '#0B2545',
        'electric-blue': '#295BFF',
        'electric-blue-hover': '#1E4AE6',
        'sky-bright': '#38BDF8',
        'sky-tint': '#E7F2FF',
        'secondary-container': '#CCE5FF',
        success: '#15803D',
        warning: '#B45309',
        error: '#BA1A1A',
        surface: '#FAF9FC',
        'surface-lowest': '#FFFFFF',
        'surface-low': '#F5F3F6',
        'on-surface': '#1B1B1E',
        'on-surface-variant': '#44474E',
        'outline-variant': '#C4C6CF',
      },
      fontFamily: {
        headline: ['"Red Hat Text"', 'system-ui', 'sans-serif'],
        body: ['"Instrument Sans"', 'system-ui', 'sans-serif'],
        mono: ['"Red Hat Mono"', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        DEFAULT: '10px',
        md: '12px',
        lg: '16px',
        xl: '20px',
        '2xl': '24px',
        '3xl': '28px',
      },
    },
  },
  plugins: [],
} satisfies Config;

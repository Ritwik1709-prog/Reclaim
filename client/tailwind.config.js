import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    path.join(__dirname, 'index.html'),
    path.join(__dirname, 'src/**/*.{js,ts,jsx,tsx}')
  ],
  theme: {
    extend: {
      colors: {
        surface: {
          DEFAULT: '#0B0B0A',
          muted: '#1C1A15',
          elevated: '#14130F'
        },
        ink: {
          DEFAULT: '#F3ECE0',
          muted: '#C7BEA9',
          subtle: '#A39884'
        },
        brand: {
          50: '#211C13',
          100: '#312818',
          500: '#C5A875',
          600: '#B69A69',
          700: '#D4B886',
          800: '#EEE5D4'
        },
        accent: {
          600: '#1B6858',
          700: '#155447'
        },
        cinema: {
          bg: '#000000',
          stage: '#0B0B0A',
          elevated: '#14130F',
          ivory: '#EEE5D4',
          muted: '#B7AE9F',
          gold: '#B69A69',
          goldDeep: '#796343'
        },
        border: 'rgba(182, 154, 105, 0.22)'
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace']
      }
    }
  },
  plugins: []
};

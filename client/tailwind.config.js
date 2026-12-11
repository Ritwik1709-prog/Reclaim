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
          DEFAULT: '#FFFFFF',
          muted: '#F5F6F8',
          elevated: '#FFFFFF'
        },
        ink: {
          DEFAULT: '#353839',
          muted: '#5F636E',
          subtle: '#6B7280'
        },
        brand: {
          50: '#EBF9F5',
          100: '#D1F4EA',
          500: '#04B488',
          600: '#028463',
          700: '#026D51',
          800: '#01523D'
        },
        accent: {
          500: '#5D6BFF',
          600: '#04B488',
          700: '#038C69'
        },
        groww: {
          dark: '#060809',
          darkInk: '#F2F5F7',
          indigo: '#5D6BFF',
          olive: '#A6C44C',
          mint: '#04B488',
          aqua: '#00D09C',
          border: '#E7E8E9'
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
        border: '#E7E8E9'
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        exotic: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        accent: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif']
      }
    }
  },
  plugins: []
};

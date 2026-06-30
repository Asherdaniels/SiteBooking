/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Sudland brand palette — deep navy + gold aviation theme
        brand: {
          50: '#eef4ff',
          100: '#d9e6ff',
          200: '#bcd3ff',
          300: '#8eb6ff',
          400: '#598dff',
          500: '#3366ff',
          600: '#1f47f5',
          700: '#1735e1',
          800: '#192db6',
          900: '#1a2c8f',
          950: '#0a1230', // deep navy
        },
        gold: {
          50: '#fbf7ed',
          100: '#f6ebcf',
          200: '#eed79c',
          300: '#e5be63',
          400: '#dca83a',
          500: '#c98a1f', // primary gold
          600: '#a86d18',
          700: '#875216',
          800: '#6e4218',
          900: '#5b3818',
        },
        sky: {
          50: '#eef9ff',
          100: '#d9f1ff',
          200: '#bce7ff',
          300: '#8ed8ff',
          400: '#59c0ff',
          500: '#33a4ff',
          600: '#1f85f5',
          700: '#1769e1',
          800: '#1956b6',
          900: '#1a4a8f',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'soft': '0 2px 12px -2px rgba(10, 18, 48, 0.08)',
        'card': '0 8px 30px -8px rgba(10, 18, 48, 0.15)',
        'glow': '0 0 0 4px rgba(51, 102, 255, 0.12)',
      },
      animation: {
        'fade-in': 'fadeIn 0.4s ease-out',
        'slide-up': 'slideUp 0.5s ease-out',
        'pulse-soft': 'pulseSoft 2s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        slideUp: { '0%': { opacity: '0', transform: 'translateY(16px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        pulseSoft: { '0%, 100%': { opacity: '1' }, '50%': { opacity: '0.6' } },
      },
    },
  },
  plugins: [],
};

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          blue: '#4A90E2',
          'blue-light': '#DCEEFF',
          'blue-soft': '#F0F7FF',
          'blue-accent': '#357ABD',
          green: '#52B788',
          'green-light': '#E8F5EE',
          mint: '#D8F3E8',
        },
        surface: {
          white: '#FFFFFF',
          off: '#F8FAFC',
          blue: '#F0F7FF',
        },
        ink: {
          primary: '#243447',
          secondary: '#64748B',
          muted: '#94A3B8',
        },
        line: '#E2E8F0',
        status: {
          success: '#52B788',
          warning: '#F4B942',
          danger: '#E57373',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 2px 12px rgba(36, 52, 71, 0.05)',
        card: '0 4px 18px rgba(74, 144, 226, 0.06)',
      },
    },
  },
  plugins: [],
};

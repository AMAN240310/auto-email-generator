/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        base: {
          bg: '#10151B', panel: '#1A2128', panelLight: '#222A32',
          border: '#2C3640', text: '#E7ECF1', muted: '#8C99A6', faint: '#5C6770',
        },
        signal: {
          urgent: '#FF5E5B', important: '#FFB454', newsletter: '#5FA8D3',
          social: '#9D8CFF', spam: '#6B7480', other: '#5C6770', sent: '#5FD68A',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'sans-serif'],
        body: ['"Inter"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};

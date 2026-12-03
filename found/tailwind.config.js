export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: { bg: '#F7F7F5', ink: '#171717', muted: '#777777', accent: '#315CFF', line: '#E8E8E4' },
      fontFamily: { sans: ['Manrope', 'system-ui', 'sans-serif'] },
      boxShadow: { soft: '0 1px 2px rgba(0,0,0,.04), 0 8px 24px rgba(0,0,0,.05)', lift: '0 16px 40px rgba(0,0,0,.09)' },
      keyframes: { rise: { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'none' } } },
      animation: { rise: 'rise .35s ease both' },
    },
  },
  plugins: [],
}

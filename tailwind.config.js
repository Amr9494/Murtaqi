/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Baloo Bhaijaan 2"', 'system-ui', 'sans-serif'],
        quran: ['Amiri', 'serif']
      },
      keyframes: {
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-6px)' } },
        pop: { '0%': { transform: 'scale(.8)', opacity: '0' }, '100%': { transform: 'scale(1)', opacity: '1' } }
      },
      animation: { float: 'float 3s ease-in-out infinite', pop: 'pop .25s ease-out' }
    }
  },
  plugins: []
}

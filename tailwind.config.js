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
        glow: { '0%,100%': { boxShadow: '0 0 0 0 rgba(67,56,202,.75)' }, '50%': { boxShadow: '0 0 0 9px rgba(67,56,202,0)' } },
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-6px)' } },
        wiggle: { '0%,60%,100%': { transform: 'rotate(0)' }, '10%,30%,50%': { transform: 'rotate(-9deg)' }, '20%,40%': { transform: 'rotate(9deg)' } },
        fall: { to: { transform: 'translateY(110vh) rotate(720deg)' } },
        pop: { '0%': { transform: 'scale(.8)', opacity: '0' }, '100%': { transform: 'scale(1)', opacity: '1' } }
      },
      animation: { glow: 'glow 1.6s ease-out infinite', float: 'float 3s ease-in-out infinite', pop: 'pop .25s ease-out', wiggle: 'wiggle 1.4s ease-in-out infinite', fall: 'fall 3s linear forwards' }
    }
  },
  plugins: []
}

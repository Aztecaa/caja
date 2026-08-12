/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{vue,js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        transparent: 'transparent',
        current: 'currentColor',
        'white': '#e2f1ff',
        'black': '#121212FF',
        'tablecolor1': '#0E4379',
        'tablecolor2': '#0f172a',
      },
    },
  },
  plugins: [],
}


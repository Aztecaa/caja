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
        'jonasblue1': '#4f73ae',
        'jonasblue2': '#0E4379',
        'jonasblue3': '#0f172a',
        'jonasred1': '#9d3d2c',
        'jonasred2': '#853527FF',
      },
    },
  },
  plugins: [],
}


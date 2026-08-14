/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{vue,js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50:  "#eef0ff",
          100: "#dde1fe",
          200: "#b8c0fc",
          300: "#8d9bfa",
          400: "#5568f5",
          500: "#2438e0",
          600: "#0f24b8",
          700: "#0a1a94",
          800: "#01126e", // tu color exacto
          900: "#010b4f",
          950: "#010731",
        },
        surface: {
          50:  "#f4f5fa",
          100: "#e6e8f2",
          200: "#c9cce0",
          300: "#9ba0bd",
          400: "#6b7094",
          500: "#4a4f70",
          600: "#363a56",
          700: "#282b42",
          800: "#1c1e30",
          900: "#141525",
          950: "#0b0c17",
        },
      },
      animation: {
        "fade-in": "fadeIn .2s ease-out",
        "scale-in": "scaleIn .15s ease-out",
        "slide-up": "slideUp .2s ease-out",
      },
      keyframes: {
        fadeIn: { "0%": { opacity: 0 }, "100%": { opacity: 1 } },
        scaleIn: {
          "0%": { opacity: 0, transform: "scale(.95)" },
          "100%": { opacity: 1, transform: "scale(1)" },
        },
        slideUp: {
          "0%": { opacity: 0, transform: "translateY(8px)" },
          "100%": { opacity: 1, transform: "translateY(0)" },
        },
    },
  },
  plugins: [require("tailwindcss-animate")],
}
}

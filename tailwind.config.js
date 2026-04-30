/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        bgdark: "#0d0f14",
        bgcard: "#13161d",
        mint: "#a8d5a2",
        gold: "#c9a84c",
        textp: "#f0ede8",
        muted: "#7a7f8a",
        sage: "#d4e8d0",
        coral: "#c87941",
      },
      fontFamily: {
        serif: ['"Playfair Display"', "ui-serif", "Georgia", "serif"],
        display: ['"Playfair Display"', "Georgia", "serif"],
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      letterSpacing: {
        widest2: "0.2em",
        widest3: "0.3em",
      },
    },
  },
  plugins: [],
};

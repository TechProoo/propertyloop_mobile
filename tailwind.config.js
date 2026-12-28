/** @type {import('tailwindcss').Config} */
// Brand tokens mirror tokens.css from the design bundle:
//   #1f6f43 primary (matches web emerald-700), #f5f0eb cream surface,
//   Playfair Display serif + Inter sans. Use the named utilities
//   (bg-cream, text-ink, font-serif, font-display-italic) rather than
//   reaching for raw Tailwind palette tokens — keeps every screen one
//   refactor away from a brand-wide colour change.
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}", "./lib/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#1f6f43",
          press: "#175534",
          soft: "#e3efe7",
          ink: "#134a2d",
        },
        accent: {
          DEFAULT: "#b9842c",
          soft: "#f5ead4",
        },
        cream: {
          // Page surface flipped from warm cream (#f5f0eb) to white to match
          // the redesigned home. `2` is the secondary surface (chips, fills) —
          // a cool grey-green.
          DEFAULT: "#ffffff",
          2: "#eceee9",
          3: "#cfd5ca",
        },
        // Soft fill for cards and fields, in place of thin outlines.
        tile: "#f1f4ee",
        // The dark green tops and selected chips.
        stage: "#0b1d13",
        ink: {
          DEFAULT: "#1a2120",
          2: "#4d524f",
          3: "#6b726b",
        },
        line: {
          DEFAULT: "#e3e7df",
          2: "#e3e7df",
        },
      },
      // Space sits on an 8-point grid. Use the steps below for padding, margin,
      // gap and control sizes; in style objects write the same numbers.
      //   1 = 4    only inside a tight pair: a title and its note, icon and word
      //   2 = 8    between things that belong together
      //   4 = 16   page edges, inside cards, between rows
      //   6 = 24   between groups
      //   8 = 32   between sections of a page
      //   10, 12, 14, 16 = 40, 48, 56, 64   controls and large gaps
      // `npm run grid` lists anything that has slipped off it.
      //
      // Who leads on a screen, loudest first. Bold is kept for the first two
      // rows and for main buttons; everything else steps back.
      //   numbers     font-sans-bold, 17 in a row, 21 on a card, 26+ on its own
      //   headings    text-section font-serif   or   text-ask font-sans-bold
      //   row titles  text-[15px] font-sans-semibold text-ink
      //   reading     text-[14px] text-ink-2
      //   side notes  text-[12px]/text-[13px] font-sans-medium text-ink-3
      // The serif is for words only: its old-style digits read badly in prices.
      fontSize: {
        /** Opens a part of a page you browse. */
        section: ["22px", { lineHeight: "28px", letterSpacing: "-0.4px" }],
        /** A question on a form, or the name of a group of settings. */
        ask: ["17px", { lineHeight: "23px", letterSpacing: "-0.3px" }],
      },
      borderRadius: {
        xl: "14px",
        "2xl": "22px",
        "3xl": "28px",
      },
      fontFamily: {
        // Default sans / weights — call font-bold via the family, not the
        // weight utility, because React Native won't synthesize weights
        // from a single-weight TTF.
        sans: ["Inter_400Regular"],
        "sans-medium": ["Inter_500Medium"],
        "sans-semibold": ["Inter_600SemiBold"],
        "sans-bold": ["Inter_700Bold"],

        // Serif display — Playfair, used for headlines and prices.
        serif: ["PlayfairDisplay_400Regular"],
        "serif-italic": ["PlayfairDisplay_400Regular_Italic"],
        "serif-semibold": ["PlayfairDisplay_600SemiBold"],
      },
    },
  },
  plugins: [],
};

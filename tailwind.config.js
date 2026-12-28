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
    // The type scale. These are the only text sizes in the app; Tailwind's own
    // (text-sm, text-lg…) are switched off. Line heights sit on the grid.
    //   display  the welcome screen
    //   hero     the title of a screen, or its one big number
    //   title    a large title or number inside a page
    //   section  opens a part of a page (serif), or a price on a card (bold)
    //   ask      a question on a form, or a number in a row (bold)
    //   row      row titles (semibold), main buttons, long reading (leading-6)
    //   body     reading, chips and small buttons
    //   note     side notes: font-sans-medium text-ink-3
    //   micro    badges and tab labels, never a sentence
    // The serif is for words only: its old-style digits read badly in prices.
    // In style objects write the same numbers. `npm run type` lists strays.
    fontSize: {
      micro: ["10px", { lineHeight: "12px" }],
      note: ["12px", { lineHeight: "16px" }],
      body: ["14px", { lineHeight: "20px" }],
      row: ["16px", { lineHeight: "20px" }],
      ask: ["18px", { lineHeight: "24px", letterSpacing: "-0.3px" }],
      section: ["22px", { lineHeight: "28px", letterSpacing: "-0.4px" }],
      title: ["26px", { lineHeight: "32px", letterSpacing: "-0.6px" }],
      hero: ["32px", { lineHeight: "40px", letterSpacing: "-0.8px" }],
      display: ["40px", { lineHeight: "48px", letterSpacing: "-1px" }],
      // What people type into. No line height: on iPhone it would push the
      // words off centre in the field.
      field: "16px",
    },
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

// The four kinds of home people browse: the tabs on Home, and the screen each
// one opens.
import type { ListListingsParams } from "@/api/services/listings";
import type { Mode } from "@/mocks/home";

export type HomeKind = {
  slug: string;
  mode: Mode;
  title: string;
  params: Pick<ListListingsParams, "type" | "ownership">;
  /** "13 homes for rent" */
  count: (total: number) => string;
};

const homes = (n: number) => `${n.toLocaleString("en-NG")} home${n === 1 ? "" : "s"}`;

export const HOME_KINDS: HomeKind[] = [
  {
    slug: "rent",
    mode: "Rent",
    title: "Homes for rent",
    params: { type: "RENT" },
    count: (n) => `${homes(n)} for rent`,
  },
  {
    slug: "buy",
    mode: "Buy",
    title: "Homes for sale",
    params: { type: "SALE" },
    count: (n) => `${homes(n)} for sale`,
  },
  {
    slug: "shortlet",
    mode: "Shortlet",
    title: "Shortlet stays",
    params: { type: "SHORTLET" },
    count: (n) => `${n.toLocaleString("en-NG")} shortlet${n === 1 ? "" : "s"}`,
  },
  {
    // Filters on who owns the listing, not on rent/sale/shortlet.
    slug: "stock",
    mode: "PL stock",
    title: "PropertyLoop stock",
    params: { ownership: "HOUSE" },
    count: (n) => `${homes(n)} from PropertyLoop`,
  },
];

export const kindForMode = (mode: Mode) =>
  HOME_KINDS.find((k) => k.mode === mode) ?? HOME_KINDS[0];

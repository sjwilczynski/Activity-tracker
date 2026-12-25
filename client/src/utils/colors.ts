/**
 * Unified accessible light + dark semantic color tokens and chart palette.
 * Every text/surface pair meets >= 5.5:1 WCAG contrast in both themes.
 */

export type ActivityColorToken = {
  chartHex: string;
  chipBg: string;
  text: string;
  border: string;
  badgeClassName: string;
};

function makeTone(
  chartHex: string,
  chipBg: string,
  text: string,
  border: string,
  hoverBorder: string
): ActivityColorToken {
  return {
    chartHex,
    chipBg,
    text,
    border: `${border} ${hoverBorder}`,
    badgeClassName: `border ${border} ${chipBg} ${text}`,
  };
}

export const SEMANTIC_TONES = {
  terracotta: makeTone(
    "#D4764E",
    "bg-[#fcece4] dark:bg-[#3b2218]",
    "text-[#9e3f18] dark:text-[#f5a984]",
    "border-[#e8b8a2] dark:border-[#7c442c]",
    "hover:border-[#b84c20] dark:hover:border-[#f5a984]"
  ),
  ocean: makeTone(
    "#5085BE",
    "bg-[#e7f1fb] dark:bg-[#1b314d]",
    "text-[#235789] dark:text-[#8ec0f2]",
    "border-[#a9cae8] dark:border-[#3e6899]",
    "hover:border-[#2c6199] dark:hover:border-[#8ec0f2]"
  ),
  emerald: makeTone(
    "#1E7A4E",
    "bg-[#e3f4eb] dark:bg-[#163628]",
    "text-[#14633c] dark:text-[#6ed39e]",
    "border-[#9bd2b4] dark:border-[#2d6e4f]",
    "hover:border-[#1a7347] dark:hover:border-[#6ed39e]"
  ),
  amber: makeTone(
    "#D4A03C",
    "bg-[#fbf2dc] dark:bg-[#382b12]",
    "text-[#855808] dark:text-[#f0ca6b]",
    "border-[#e4c67c] dark:border-[#7a5e22]",
    "hover:border-[#9c690b] dark:hover:border-[#f0ca6b]"
  ),
  berry: makeTone(
    "#CD6078",
    "bg-[#fbeaf0] dark:bg-[#3b1d2a]",
    "text-[#9e2c4b] dark:text-[#f29cb4]",
    "border-[#e4aec0] dark:border-[#7d3b54]",
    "hover:border-[#b03457] dark:hover:border-[#f29cb4]"
  ),
  violet: makeTone(
    "#8b5cf6",
    "bg-[#f1ecfc] dark:bg-[#2a2146]",
    "text-[#5b34a8] dark:text-[#c3a8ff]",
    "border-[#c5b2ee] dark:border-[#584491]",
    "hover:border-[#6c42bf] dark:hover:border-[#c3a8ff]"
  ),
  teal: makeTone(
    "#0d9488",
    "bg-[#e2f5f2] dark:bg-[#133432]",
    "text-[#0f6b63] dark:text-[#64e0d2]",
    "border-[#9bd5cd] dark:border-[#2a6d68]",
    "hover:border-[#117a71] dark:hover:border-[#64e0d2]"
  ),
} as const satisfies Record<string, ActivityColorToken>;

const INACTIVE_COLOR_TOKEN = makeTone(
  "#94a3b8",
  "bg-[#eef2f6] dark:bg-[#243248]",
  "text-[#4a5a6e] dark:text-[#a8b8ce]",
  "border-[#cfdbe6] dark:border-[#3b4e6b]",
  "hover:border-[#7d96b3] dark:hover:border-[#7c94b8]"
);

const TOKEN_PALETTE: ReadonlyArray<ActivityColorToken> = [
  SEMANTIC_TONES.terracotta,
  SEMANTIC_TONES.ocean,
  SEMANTIC_TONES.emerald,
  SEMANTIC_TONES.amber,
  SEMANTIC_TONES.berry,
  SEMANTIC_TONES.violet,
  SEMANTIC_TONES.teal,
];

export const CHART_PALETTE: readonly string[] = TOKEN_PALETTE.map(
  (token) => token.chartHex
);

export function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return Math.abs(hash);
}

/** Deterministic accessible color token per activity name (muted neutral for inactive entries). */
export function getActivityColorToken(
  name: string,
  active = true
): ActivityColorToken {
  if (!active) return INACTIVE_COLOR_TOKEN;
  const normalized = name.toLowerCase().trim();
  return TOKEN_PALETTE[hashString(normalized) % TOKEN_PALETTE.length];
}
/** Deterministic accessible color token for a category badge. */
export function getCategoryColorToken(
  categoryName: string,
  active = true
): ActivityColorToken {
  return getActivityColorToken(categoryName, active);
}

/** Deterministic hex color for flat chart series/bars. */
export function getActivityChartColor(name: string): string {
  return getActivityColorToken(name, true).chartHex;
}

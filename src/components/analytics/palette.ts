/**
 * Analytics colours: the church blue and green first, then warm accents. Colour always sits next
 * to a text label or value, so meaning never depends on colour alone.
 */

export const BRAND = {
  navy: '#1B2A4E',
  blue: '#2B4373',
  sky: '#4F7BD9',
  green: '#7FA51F',
  lime: '#A6CE39',
  teal: '#2E9C8F',
  amber: '#F0A23B',
  coral: '#E5534B',
  plum: '#8B5FBF',
};

/** For categories and series, in order. Neighbours always contrast. */
export const CHART_COLORS = [BRAND.blue, BRAND.green, BRAND.amber, BRAND.teal, BRAND.sky, BRAND.coral, BRAND.plum, BRAND.lime];

export const colorAt = (i: number) => CHART_COLORS[i % CHART_COLORS.length];

export interface Accent {
  color: string;
  /** Light background for icon tiles and panels. */
  tint: string;
  /** Dark text that passes contrast on the tint. */
  ink: string;
}

/** KPI cards in a row each get their own accent. */
export const ACCENTS: Accent[] = [
  { color: BRAND.blue, tint: '#E8EEFA', ink: '#1B2A4E' },
  { color: BRAND.green, tint: '#F1F8E0', ink: '#3F5D0A' },
  { color: BRAND.amber, tint: '#FFF3E0', ink: '#7A4A0C' },
  { color: BRAND.teal, tint: '#E3F5F2', ink: '#14564E' },
];

export const accentAt = (i: number) => ACCENTS[i % ACCENTS.length];

/** Meaning colours, always with words: good news, concern, neutral. */
export const GOOD = { color: '#2F7D4F', tint: '#E6F4EA' };
export const BAD = { color: '#A23B2C', tint: '#FDECEA' };
export const NEUTRAL = { color: '#5C636B', tint: '#ECEEF2' };

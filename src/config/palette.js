/** Official palette — the only colours used across the site. */
export const PALETTE = {
  abyss: '#001D39', // extra-dark navy background
  navy: '#0A4174', // primary backgrounds & sections
  steel: '#49769F', // secondary backgrounds & cards
  teal: '#4E8EA2', // UI elements & borders
  sea: '#6EA2B3', // highlights & decorative
  sky: '#7BBDE8', // buttons, interactive & accents
  mist: '#BDD8E9', // light backgrounds & text accents
};
/** Ordered for charts (high contrast on navy first). */
export const CHART_COLORS = [PALETTE.sky, PALETTE.mist, PALETTE.sea, PALETTE.teal, PALETTE.steel];

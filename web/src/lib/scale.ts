/* Mizavo — the site's size on this monitor (set by scale-head.js): 1 on laptops and phones, more on big monitors.
   Canvas code and anything else that measures the page divides by ui() to work in the original design's pixels. */
export const ui = (): number => (window as { mzU?: number }).mzU || 1;
/** Sharpness for a canvas drawn in design pixels: the screen's own pixel ratio (at most 2) times the site's size. */
export const canvasDpr = (): number => Math.min(2, window.devicePixelRatio || 1) * ui();

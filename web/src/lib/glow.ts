/* Mizavo — soften a glass canvas once (build 116).
   The glass light is softened with a CSS blur. Browsers redo that blur on every frame in which anything on top moves,
   even when the glass itself stands still, and on a slow computer that alone took a round from 60 to 18 frames a second.
   So when the glass stops, the blur is drawn into the canvas once and the CSS one is switched off. It looks the same.
   Safari can't blur inside a canvas, so it keeps the CSS blur. */
const CAN = typeof CanvasRenderingContext2D !== 'undefined' && 'filter' in CanvasRenderingContext2D.prototype;

/** Call right after painting the glow. blur is in the canvas's own pixels. False if this browser can't (Safari). */
export function softenOnce(cv: HTMLCanvasElement, blur: number, saturate: number): boolean {
  if (!CAN || !cv.width || !cv.height) return false;
  const copy = document.createElement('canvas'), g = cv.getContext('2d')!;
  copy.width = cv.width; copy.height = cv.height; copy.getContext('2d')!.drawImage(cv, 0, 0);
  g.clearRect(0, 0, cv.width, cv.height);
  g.filter = `blur(${blur}px) saturate(${saturate})`; g.drawImage(copy, 0, 0); g.filter = 'none';
  cv.style.filter = 'none';
  return true;
}
/** Call before the glass starts moving again: back to the CSS blur. */
export function softenLive(cv: HTMLCanvasElement): void { cv.style.filter = ''; }

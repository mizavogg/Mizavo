/* Mizavo — ball motion by the clock (build 116).
   Ball physics moves in steps of 1/60 second. It used to take one step per drawn frame, so a slow computer showed the
   balls in slow motion (and a 120 Hz screen showed them twice as fast). This says how many steps to take this frame. */
const STEP = 1000 / 60;
export const MAX_GAP = 250;   // after a longer pause (a hidden tab), don't race to catch up

export function stepCounter(): (now: number) => number {
  let last = 0, left = 0;
  return (now) => {
    const gap = last ? Math.min(MAX_GAP, Math.max(0, now - last)) : STEP; last = now;
    const whole = Math.round(gap / STEP);
    if (whole && Math.abs(gap - whole * STEP) < 2) { left = 0; return whole; }   // a 60 Hz screen: exactly in step, no jitter
    left += gap;
    const n = Math.floor(left / STEP); left -= n * STEP;
    return n;
  };
}

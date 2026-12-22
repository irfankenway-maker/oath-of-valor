// The frame limiter. The browser offers a frame at every screen refresh; this turns down the ones that come too early.
export const LIMITS = [0, 30, 45, 60, 90, 120];
let due = 0;
// now: the time the browser gives the frame. A frame up to 2 ms early counts, because screens are never exactly on time. Leftover time carries over, so 45 on a 60 Hz screen really averages 45.
export function take(now, limit) { if (!limit) return true; const step = 1000 / limit; if (now < due - 2 && due - now < 1000) return false; due = now - due > step || due - now > 2 ? now + step : due + step; return true; }

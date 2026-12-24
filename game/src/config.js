// config.js — shared constants, palette and tiny math helpers for Aurelia Vale.
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const WORLD_W = 6400;
export const WORLD_H = 4400;
export const SQUASH = 0.74; // oblique projection: world Y is compressed on screen
export const DAY_LENGTH = 300; // seconds per full day/night cycle

export const PALETTE = {
  ink: '#22303c', parchment: '#f3e2b8', gold: '#ffc94d', lantern: '#ffb347',
  teal: '#1f7a72', cloak: '#14707e', scarf: '#d84a3a', cream: '#fff6e0',
  grass: '#79b657', grassDark: '#5da047', sand: '#e8c98a', sea: '#2e8fb8',
};

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const angleTo = (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax);

// Deterministic seeded RNG so the world (and screenshots) are identical every load.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
// Stable 2D hash in [0,1) for ground speckle / grass tufts without storing them.
export function hash2(x, y) {
  let h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
}
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export function labelPill(ctx, x, y, text, opts = {}) {
  const size = opts.size || 16;
  ctx.font = `700 ${size}px Georgia, serif`;
  const w = ctx.measureText(text).width + 22;
  ctx.fillStyle = opts.bg || 'rgba(34,42,36,0.78)';
  roundRect(ctx, x - w / 2, y - size * 0.85, w, size * 1.55, size * 0.75);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,77,0.85)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = opts.fg || '#fff3d6';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
}

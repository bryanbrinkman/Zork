// Persistent game state with versioned autosave.
const KEY = 'gue-save-v3';
export const MAX_SCORE = 100;
export const fresh = () => ({
  v: 3, zone: 'outdoor', x: -15.5, z: 0.6, yaw: -Math.PI / 2, pitch: 0,
  items: { leaflet: 'home', lunch: 'home', garlic: 'home', lantern: 'home', sword: 'home', painting: 'home' },
  flags: {}, scored: {}, score: 0, lit: false, battery: 1500, wounds: 0, trollHp: 3, calm: 0, wary: 0, complete: false, seen: {}, time: 0,
});
export function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } }
export function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v === 3 ? { ...fresh(), ...s } : null; } catch { return null; } }
export function clear() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }
export const inventory = (s) => Object.keys(s.items).filter((k) => s.items[k] === 'inv');

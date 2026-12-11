'use strict';
// =====================================================================
//  Chai Wala — Tea Shop Simulator
//  data.js : constants, game content and small helpers
// =====================================================================

const W = 1280, H = 720;           // logical canvas size
const COUNTER_Y = 430;             // far edge of the counter (customers stand behind it)
const SLOT_X = [235, 505, 775, 1045];
const DAY_LENGTH = 170;            // real seconds per shop day
const OPEN_HOUR = 7, CLOSE_HOUR = 21;
const COLD_TIME = 40;              // seconds before a poured cup goes cold
const BOIL = { pourMin: 50, perfect: 70, strong: 95, danger: 112, spill: 120, rate: 100 / 14 };
const SAVE_KEY = 'chaiwala-save-v1';
const START_MONEY = 100;
const IS_TOUCH = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
const CAN_FULLSCREEN = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);

// ---------- small helpers ----------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
function weightedPick(entries) { // [[value, weight], ...]
  let total = 0;
  for (const e of entries) total += e[1];
  let r = Math.random() * total;
  for (const e of entries) { r -= e[1]; if (r <= 0) return e[0]; }
  return entries[entries.length - 1][0];
}
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hexToRgb(h) {
  h = h.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
}
function mix(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t));
}
function shade(c, amt) { return amt >= 0 ? mix(c, '#ffffff', amt) : mix(c, '#000000', -amt); }
function rgba(hex, a) { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; }
function inRect(p, r) { return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }
function fmtMoney(v) {
  const s = Math.abs(Math.round(v)).toLocaleString('en-IN');
  return (v < 0 ? '-₹' : '₹') + s;
}
function fmtClock(h) {
  const hh = Math.floor(h);
  const mm = Math.floor(((h - hh) * 60) / 5) * 5;
  const ap = hh >= 12 ? 'PM' : 'AM';
  let h12 = hh % 12; if (h12 === 0) h12 = 12;
  return `${h12}:${String(mm).padStart(2, '0')} ${ap}`;
}

// ---------- ingredients ----------
// The order here is also the on-screen grid order and the 1–8 hotkeys.
const INGREDIENT_ORDER = ['water', 'tea', 'milk', 'sugar', 'ginger', 'elaichi', 'masala', 'lemon'];
const INGREDIENTS = {
  water:   { name: 'Water',      sub: 'Paani',       cost: 0, color: '#5fb0e0' },
  tea:     { name: 'Tea Leaves', sub: 'Chai Patti',  cost: 2, color: '#5a3419' },
  milk:    { name: 'Milk',       sub: 'Doodh',       cost: 3, color: '#fdf6e3' },
  sugar:   { name: 'Sugar',      sub: 'Cheeni',      cost: 1, color: '#ffffff' },
  ginger:  { name: 'Ginger',     sub: 'Adrak',       cost: 2, color: '#d8b26e' },
  elaichi: { name: 'Cardamom',   sub: 'Elaichi',     cost: 3, color: '#7cae4a', unlock: 'elaichi' },
  masala:  { name: 'Masala',     sub: 'Chai Masala', cost: 3, color: '#b5532a', unlock: 'masala' },
  lemon:   { name: 'Lemon',      sub: 'Nimbu',       cost: 2, color: '#f2d43d', unlock: 'sulaimani' },
};

// ---------- drinks ----------
const DRINKS = {
  cutting:   { name: 'Cutting Chai', short: 'Cutting',   price: 10, color: '#c98d55', recipe: ['water', 'tea', 'milk'], orderable: true, weight: 3 },
  adrak:     { name: 'Adrak Chai',   short: 'Adrak',     price: 15, color: '#bb7b44', recipe: ['water', 'tea', 'milk', 'ginger'], orderable: true, weight: 3 },
  elaichi:   { name: 'Elaichi Chai', short: 'Elaichi',   price: 15, color: '#c99a62', recipe: ['water', 'tea', 'milk', 'elaichi'], unlock: 'elaichi', orderable: true, weight: 2.6 },
  masala:    { name: 'Masala Chai',  short: 'Masala',    price: 20, color: '#a1613a', recipe: ['water', 'tea', 'milk', 'masala'], unlock: 'masala', orderable: true, weight: 3 },
  sulaimani: { name: 'Sulaimani',    short: 'Sulaimani', price: 15, color: '#b8541c', recipe: ['water', 'tea', 'lemon'], unlock: 'sulaimani', orderable: true, weight: 2 },
  black:     { name: 'Black Tea',    short: 'Black?',    price: 0,  color: '#4a2410' },
  mixed:     { name: 'Mixed-up Chai', short: 'Mixed?',   price: 0,  color: '#8a6347' },
  spoiled:   { name: 'Curdled Mess', short: 'Curdled',   price: 0,  color: '#c9c08a' },
};

// ---------- snacks ----------
const SNACK_ORDER = ['biscuit', 'samosa', 'bunmaska'];
const SNACKS = {
  biscuit:  { name: 'Biscuits',  price: 5 },
  samosa:   { name: 'Samosa',    price: 15, unlock: 'samosa' },
  bunmaska: { name: 'Bun Maska', price: 20, unlock: 'bunmaska' },
};

// ---------- upgrades (the Bazaar) ----------
const UPGRADES = [
  { id: 'elaichi',   icon: '🌿', name: 'Elaichi Stock',     cost: 100, desc: 'Unlock Elaichi Chai (₹15). Customers start ordering it.' },
  { id: 'tray6',     icon: '🍽️', name: 'Bigger Tray',       cost: 150, desc: 'Hold 6 cups on the tray instead of 4.' },
  { id: 'pot3',      icon: '🍲', name: 'Bigger Patila',     cost: 200, desc: 'Every pot pours 3 cups instead of 2.' },
  { id: 'masala',    icon: '🌶️', name: 'Chai Masala Mix',   cost: 220, desc: 'Unlock Masala Chai (₹20) — the crowd favourite.' },
  { id: 'stove2',    icon: '🔥', name: 'Second Stove',      cost: 250, desc: 'Brew two pots at the same time.' },
  { id: 'sulaimani', icon: '🍋', name: 'Lemon Basket',      cost: 240, desc: 'Unlock Sulaimani lemon tea (₹15). No milk!' },
  { id: 'samosa',    icon: '🥟', name: 'Samosa Plate',      cost: 260, desc: 'Sell hot samosas (₹15) on the side.' },
  { id: 'flame',     icon: '⛽', name: 'Big Flame Burner',  cost: 280, desc: 'All pots boil 30% faster.' },
  { id: 'bench',     icon: '🪑', name: 'Bench & Radio',     cost: 300, desc: 'Customers relax and wait 30% longer.' },
  { id: 'lights',    icon: '💡', name: 'String Lights',     cost: 300, desc: 'Evening glow: +₹3 tip per order after 6 PM.' },
  { id: 'signboard', icon: '🪧', name: 'Painted Signboard', cost: 350, desc: 'Your stall gets noticed: 25% more customers.' },
  { id: 'bunmaska',  icon: '🍞', name: 'Bun Maska',         cost: 380, desc: 'Sell buttery bun maska (₹20).' },
  { id: 'tray8',     icon: '🧺', name: 'Steel Counter Tray', cost: 400, desc: 'Hold 8 cups on the tray.', requires: 'tray6' },
  { id: 'kulhad',    icon: '🏺', name: 'Kulhad Cups',       cost: 450, desc: 'Serve in clay cups: +₹5 on every chai.' },
  { id: 'pot4',      icon: '🫕', name: 'Big Handi Pots',    cost: 600, desc: 'Every pot pours 4 cups.', requires: 'pot3' },
  { id: 'stove3',    icon: '🔥', name: 'Third Stove',       cost: 700, desc: 'Brew three pots at once. Chai empire!', requires: 'stove2' },
];

// ---------- daily events ----------
const EVENTS = {
  normal:   { name: '',              desc: 'A regular day on the street.' },
  rain:     { name: 'Rainy Day',     desc: 'Baarish! Everyone wants hot chai — more customers.' },
  festival: { name: 'Festival Day',  desc: 'Festive mood — every customer tips extra.' },
  cricket:  { name: 'Cricket Match', desc: 'Big match tonight — huge evening rush!' },
};

// ---------- customer lines ----------
const LINES = {
  perfect:   ['Wah! Kadak chai!', 'Ekdum first class!', 'Mazaa aa gaya!', 'Best chai in town!', 'Shukriya, bhaiya!', 'Perfect!'],
  ok:        ['Accha hai.', 'Theek hai, thanks!', 'Not bad!', 'Chalega!'],
  light:     ['Thodi halki hai...', 'Bit watery, bhai.'],
  strong:    ['Thoda kadwa hai...', 'Boiled too long!'],
  cold:      ['Thandi chai? Hmm.', "It's gone cold!"],
  angry:     ['Bahut der ho gayi!', 'Forget it!', 'Itna late?!', 'Never coming back!'],
  wrong:     ['Ye maine nahi manga!', 'Wrong order, bhai!', "That's not mine!"],
  noSugar:   ['Bina cheeni bola tha!', 'I said NO sugar!'],
  wantSugar: ['Cheeni kahan hai?', "Where's the sugar?"],
  noSnack:   ['Snack nahi manga!', 'No snack for me.'],
};

// ---------- customer looks ----------
const SKIN_TONES = ['#f3c99a', '#e7b583', '#d59e6a', '#c4874f', '#a86b3d', '#8a5530', '#6e4225'];
const HAIR_COLORS = ['#1b1512', '#24170f', '#3a2416', '#4c2f1c'];
const SHIRT_COLORS = ['#e76f51', '#2a9d8f', '#e9c46a', '#457b9d', '#9b5de5', '#f15bb5', '#00bbf9', '#f4a261', '#6a994e', '#d62828', '#3d5a80', '#ff8fab'];
const KINDS = ['student', 'office', 'driver', 'elder', 'lady', 'worker'];

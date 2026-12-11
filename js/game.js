'use strict';
// =====================================================================
//  game.js : game state, rules, customers, brewing, input
// =====================================================================

const G = {
  mode: 'menu',            // menu | playing | paused | summary | shop
  day: 1, money: START_MONEY, rating: 3,
  upgrades: new Set(),
  stats: { served: 0, earned: 0, bestDay: 0, days: 0 },
  // per-day state
  time: 0, closing: false, event: 'normal',
  customers: [], pots: [], selectedPot: 0, tray: [], held: null, drag: null,
  spawnTimer: 0, introT: 0, toast: null, ds: null, cid: 0,
  // ambient
  particles: [], floaters: [], vehicles: [], rain: [],
  vehicleTimer: 1, noteTimer: 1, clock: 0, moneyFx: 0, pressFx: null,
  pointer: { x: -100, y: -100 }, hover: null,
};

// ---------------------------------------------------------------------
//  Upgrade effects
// ---------------------------------------------------------------------
function has(id) { return G.upgrades.has(id); }
function stoveCount() { return 1 + (has('stove2') ? 1 : 0) + (has('stove3') ? 1 : 0); }
function potSize() { return has('pot4') ? 4 : has('pot3') ? 3 : 2; }
function traySize() { return has('tray8') ? 8 : has('tray6') ? 6 : 4; }
function brewRate() { return BOIL.rate * (has('flame') ? 1.3 : 1); }
function basePatience() { return Math.max(26, 46 - (G.day - 1) * 1.6) * (has('bench') ? 1.3 : 1); }

function hour() { return OPEN_HOUR + (CLOSE_HOUR - OPEN_HOUR) * clamp(G.time / DAY_LENGTH, 0, 1); }
function displayHour() { return G.mode === 'menu' ? 17.9 : hour(); }
function isRush() {
  if (G.mode !== 'playing' || G.closing) return false;
  const h = hour();
  if (G.event === 'cricket' && h >= 17) return true;
  return (h >= 8 && h < 10) || (h >= 17 && h < 19);
}

// ---------------------------------------------------------------------
//  Feedback helpers
// ---------------------------------------------------------------------
function toast(text, t = 1.8, color) { G.toast = { text, t, color }; }
function floater(text, x, y, color = '#ffe08a', size = 22) { G.floaters.push({ text, x, y, color, size, life: 1.4 }); }
function particle(o) { G.particles.push(Object.assign({ vx: 0, vy: 0, life: 1, max: 1, size: 6, layer: 'front', type: 'steam' }, o)); }
function sparkles(x, y, n = 8, color) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2), sp = rand(60, 180);
    particle({ type: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, life: rand(0.5, 0.9), max: 0.9, size: rand(5, 9), color });
  }
}

// ---------------------------------------------------------------------
//  Pots & brewing
// ---------------------------------------------------------------------
function newPot() { return { contents: {}, boil: 0, servingsLeft: 0, drink: null, sugar: false, quality: null, spilled: false, shake: 0, bubbleT: 0 }; }
function isHeating(p) { return !!p.contents.water && p.servingsLeft === 0 && !p.spilled; }
function canPour(p) {
  if (p.spilled) return false;
  if (p.servingsLeft > 0) return true;
  return !!(p.contents.water && p.contents.tea && p.boil >= BOIL.pourMin);
}
function identifyDrink(c) {
  const spices = ['ginger', 'elaichi', 'masala'].filter((s) => c[s]);
  if (c.lemon && c.milk) return 'spoiled';
  if (c.lemon) return spices.length ? 'mixed' : 'sulaimani';
  if (!c.milk) return 'black';
  if (spices.length === 0) return 'cutting';
  if (spices.length > 1) return 'mixed';
  return { ginger: 'adrak', elaichi: 'elaichi', masala: 'masala' }[spices[0]];
}
function qualityOf(b) { return b < BOIL.perfect ? 'light' : b < BOIL.strong ? 'perfect' : 'strong'; }
function potStatus(p) {
  if (p.spilled) return { text: 'Spilled! Click pot', color: '#ff6b6b', flash: true };
  if (p.servingsLeft) return { text: `${DRINKS[p.drink].short} ×${p.servingsLeft} left`, color: '#ffe08a' };
  const c = p.contents;
  if (!Object.keys(c).length) return { text: 'Empty pot', color: '#d9c8b0' };
  if (!c.water) return { text: 'Add water to heat', color: '#d9c8b0' };
  const b = p.boil;
  if (b < BOIL.pourMin) return { text: 'Heating...', color: '#ffe9c2' };
  if (!c.tea) return { text: 'Just hot water!', color: '#ffd166' };
  if (b < BOIL.perfect) return { text: 'Light', color: '#ffd166' };
  if (b < BOIL.strong) return { text: 'PERFECT!', color: '#7dffb0', flash: true };
  if (b < BOIL.danger) return { text: 'Strong', color: '#ffb067' };
  return { text: 'Boiling over!', color: '#ff6b6b', flash: true };
}
function potCenter(i) { const s = stoveRect(i); return { x: s.x + s.w / 2, y: 512 }; }

function selectPot(i) {
  if (i >= stoveCount()) { toast(i === 1 ? 'Buy a Second Stove in the Bazaar!' : 'Buy a Third Stove in the Bazaar!'); Sound.denied(); return false; }
  if (G.selectedPot !== i) Sound.click();
  G.selectedPot = i;
  return true;
}

function addIngredient(key) {
  const i = G.selectedPot, p = G.pots[i], ing = INGREDIENTS[key];
  G.pressFx = { key, t: 0.12 };
  if (ing.unlock && !has(ing.unlock)) { toast(`${ing.name} is locked — buy it in the Bazaar.`); Sound.denied(); return; }
  if (p.spilled) { toast('Clean the pot first — click it!'); Sound.denied(); p.shake = 0.3; return; }
  if (p.servingsLeft) { toast('Pour the rest of this pot first.'); Sound.denied(); p.shake = 0.3; return; }
  if (p.contents[key]) { toast(`${ing.name} is already in the pot.`); Sound.denied(); p.shake = 0.3; return; }
  p.contents[key] = true;
  G.money -= ing.cost; G.ds.costs += ing.cost;
  Sound.plop();
  const pc = potCenter(i);
  for (let k = 0; k < 6; k++) particle({ type: 'drop', x: pc.x + rand(-20, 20), y: pc.y - 4, vx: rand(-60, 60), vy: rand(-160, -60), life: 0.5, max: 0.5, size: rand(2, 4), color: ing.color === '#ffffff' ? '#f0f0f0' : ing.color, grav: 600 });
  if (ing.cost) floater(`-₹${ing.cost}`, pc.x + 40, pc.y - 40, '#ff9f9f', 15);
}

function pour(i) {
  if (i >= stoveCount()) return;
  const p = G.pots[i];
  if (p.spilled) { cleanPot(i); return; }
  if (!p.servingsLeft) {
    if (!p.contents.water) { toast('The pot is empty — add Water first (1).'); Sound.denied(); return; }
    if (!p.contents.tea) { toast('No tea leaves! Add Chai Patti (2).'); Sound.denied(); return; }
    if (p.boil < BOIL.pourMin) { toast('Not boiled yet — wait for the meter.'); Sound.denied(); return; }
    p.drink = identifyDrink(p.contents);
    p.sugar = !!p.contents.sugar;
    p.quality = qualityOf(p.boil);
    p.servingsLeft = potSize();
    const pc = potCenter(i);
    if (!DRINKS[p.drink].orderable) { toast(`Hmm... ${DRINKS[p.drink].name}. Nobody orders that!`, 2.4, '#ff6b6b'); }
    else if (p.quality === 'perfect') { floater('PERFECT!', pc.x, pc.y - 70, '#7dffb0', 20); sparkles(pc.x, pc.y - 20, 10); Sound.perfect(); }
    else floater(p.quality === 'light' ? 'Light' : 'Strong', pc.x, pc.y - 70, '#ffd166', 18);
  }
  const free = [];
  for (let s = 0; s < traySize(); s++) if (!G.tray[s]) free.push(s);
  if (!free.length) { toast('Tray is full! Serve or throw away some cups.'); Sound.denied(); return; }
  const n = Math.min(free.length, p.servingsLeft);
  for (let k = 0; k < n; k++) {
    G.tray[free[k]] = { drink: p.drink, sugar: p.sugar, quality: p.quality, age: 0, kulhad: has('kulhad'), pop: 0.35 };
  }
  p.servingsLeft -= n;
  G.ds.cups += n;
  if (p.quality === 'perfect') G.ds.perfect += n;
  Sound.pour();
  if (p.servingsLeft === 0) G.pots[i] = newPot();
  else toast(`${p.servingsLeft} more in the pot — pour again when the tray has room.`, 2.2);
}

function cleanPot(i) {
  G.pots[i] = newPot();
  Sound.trash();
  toast('Pot cleaned. Start again!');
}

function emptyPot(i) {
  if (i >= stoveCount()) return;
  const p = G.pots[i];
  if (p.spilled) { cleanPot(i); return; }
  if (!Object.keys(p.contents).length && !p.servingsLeft) { toast('This pot is already empty.'); return; }
  G.ds.wasted += p.servingsLeft || (p.contents.tea ? potSize() : 0);
  G.pots[i] = newPot();
  Sound.trash();
  const pc = potCenter(i);
  for (let k = 0; k < 6; k++) particle({ type: 'smoke', x: pc.x + rand(-30, 30), y: pc.y, vx: rand(-20, 20), vy: rand(-60, -30), life: 0.8, max: 0.8, size: 6 });
  toast('Pot emptied.');
}

function spill(i) {
  const p = G.pots[i];
  p.spilled = true;
  G.ds.wasted += potSize();
  Sound.spill();
  toast('Uh oh! The chai boiled over. Click the pot to clean it.', 2.6, '#ff6b6b');
  const pc = potCenter(i);
  for (let k = 0; k < 14; k++) particle({ type: 'smoke', x: pc.x + rand(-40, 40), y: pc.y, vx: rand(-30, 30), vy: rand(-90, -40), life: rand(0.8, 1.6), max: 1.6, size: rand(6, 10) });
  for (let k = 0; k < 10; k++) particle({ type: 'drop', x: pc.x + rand(-50, 50), y: pc.y, vx: rand(-80, 80), vy: rand(-140, -40), life: 0.7, max: 0.7, size: rand(2, 4), color: '#c98d55', grav: 700 });
}

function updatePots(dt) {
  for (let i = 0; i < stoveCount(); i++) {
    const p = G.pots[i];
    if (p.shake > 0) p.shake -= dt;
    const pc = potCenter(i);
    if (p.spilled) {
      if (Math.random() < dt * 4) particle({ type: 'smoke', x: pc.x + rand(-30, 30), y: pc.y - 4, vy: rand(-50, -25), vx: rand(-10, 10), life: 1.4, max: 1.4, size: 6 });
      continue;
    }
    if (!isHeating(p)) continue;
    p.boil += brewRate() * dt;
    if (p.boil > 35) {
      p.bubbleT -= dt;
      if (p.bubbleT <= 0) { Sound.bubble(); p.bubbleT = rand(0.25, 0.6) * (p.boil > BOIL.strong ? 0.5 : 1); }
    }
    if (Math.random() < dt * (1.5 + p.boil / 12)) {
      particle({ type: 'steam', x: pc.x + rand(-35, 35), y: pc.y - 6, vx: rand(-8, 8), vy: rand(-55, -30), life: rand(1, 1.8), max: 1.8, size: rand(5, 9) });
    }
    if (p.boil >= BOIL.spill) spill(i);
  }
}

// ---------------------------------------------------------------------
//  Customers
// ---------------------------------------------------------------------
function unlockedDrinks() { return Object.keys(DRINKS).filter((k) => DRINKS[k].orderable && (!DRINKS[k].unlock || has(DRINKS[k].unlock))); }
function unlockedSnacks() { return SNACK_ORDER.filter((k) => !SNACKS[k].unlock || has(SNACKS[k].unlock)); }

function genOrder() {
  const drinks = unlockedDrinks();
  let n = 1;
  if (G.day >= 2 && Math.random() < 0.2) n = 2;
  if (G.day >= 4 && Math.random() < 0.07) n = 3;
  const order = [];
  let prev = null;
  for (let k = 0; k < n; k++) {
    const drink = prev && Math.random() < 0.55 ? prev : weightedPick(drinks.map((d) => [d, DRINKS[d].weight]));
    const sugar = drink === 'sulaimani' ? Math.random() < 0.85 : Math.random() < 0.75;
    order.push({ type: 'drink', drink, sugar, done: false });
    prev = drink;
  }
  const snacks = unlockedSnacks();
  if (order.length < 3 && Math.random() < 0.2 + snacks.length * 0.05) {
    order.push({ type: 'snack', snack: pick(snacks), done: false });
  }
  return order;
}

function genLook() {
  const kind = pick(KINDS);
  const L = {
    kind, size: rand(0.93, 1.05),
    skin: pick(SKIN_TONES), hairColor: pick(HAIR_COLORS),
    shirt: pick(SHIRT_COLORS), accent: pick(SHIRT_COLORS),
    hair: pick(['short', 'side', 'short']), head: null, scarf: null,
    mustache: false, beard: false, glasses: false, bindi: false,
  };
  switch (kind) {
    case 'student':
      L.hair = pick(['spiky', 'short', 'side']);
      if (Math.random() < 0.35) L.head = 'cap';
      L.glasses = Math.random() < 0.25;
      break;
    case 'office':
      L.shirt = pick(['#f1f5f9', '#cfe3f5', '#e8eef7', '#f6e9d8']);
      L.accent = pick(['#c1121f', '#1d3557', '#6a4c93', '#2a9d8f']);
      L.glasses = Math.random() < 0.4; L.mustache = Math.random() < 0.3;
      break;
    case 'driver':
      L.shirt = '#c2a36b'; L.mustache = Math.random() < 0.75;
      break;
    case 'elder':
      L.shirt = pick(['#f7f3e8', '#efe6d0', '#e6eef2']);
      L.hairColor = '#d9d9d9'; L.hair = pick(['bald', 'short']);
      L.glasses = Math.random() < 0.6; L.mustache = Math.random() < 0.6; L.beard = Math.random() < 0.3;
      if (Math.random() < 0.3) L.head = 'topi';
      break;
    case 'lady':
      L.hair = pick(['long', 'bun', 'long']);
      L.bindi = Math.random() < 0.5;
      if (Math.random() < 0.2) L.scarf = pick(['#6a4c93', '#2a9d8f', '#e76f51', '#1d3557']);
      break;
    case 'worker':
      L.shirt = pick(['#457b9d', '#e76f51', '#6a994e', '#9c6644']);
      L.mustache = Math.random() < 0.5;
      if (Math.random() < 0.3) { L.head = 'turban'; L.turban = pick(['#f4a261', '#e63946', '#ffb703', '#3a86ff', '#ff70a6']); L.beard = Math.random() < 0.6; }
      break;
  }
  return L;
}

function spawnInterval() {
  let base = Math.max(3.4, 8.5 - (G.day - 1) * 0.45);
  base *= lerp(1.35, 0.75, (G.rating - 1) / 4);
  if (has('signboard')) base /= 1.25;
  if (G.event === 'rain') base /= 1.35;
  const h = hour();
  if ((h >= 8 && h < 10) || (h >= 17 && h < 19)) base *= 0.62;
  if (G.event === 'cricket' && h >= 17) base *= 0.6;
  return base * rand(0.7, 1.3);
}

function spawnCustomer() {
  const free = [0, 1, 2, 3].filter((s) => !G.customers.some((c) => c.slot === s && c.state !== 'out'));
  if (!free.length) return false;
  const slot = pick(free);
  const fromLeft = Math.random() < (slot < 2 ? 0.75 : 0.25);
  const order = genOrder();
  const c = {
    id: ++G.cid, slot, x: fromLeft ? -90 : W + 90, targetX: SLOT_X[slot], state: 'in',
    look: genLook(), order, seed: Math.random() * 100, shake: 0, say: null, happy: false, dir: 1,
  };
  c.maxPatience = basePatience() * (1 + 0.22 * (order.length - 1)) * (G.event === 'rain' ? 1.1 : 1);
  c.patience = c.maxPatience;
  G.customers.push(c);
  return true;
}

function customerMood(c) {
  if (c.state === 'out') return c.happy ? 'happy' : 'angry';
  if (c.state === 'in') return 'neutral';
  if (c.say && c.say.good) return 'happy';
  const r = c.patience / c.maxPatience;
  if (r < 0.28) return 'angry';
  if (r < 0.55) return 'worried';
  return 'neutral';
}

function customerLeave(c, happy, lineKey) {
  c.state = 'out';
  c.happy = happy;
  c.dir = c.x < W / 2 ? -1 : 1;
  c.say = { text: pick(LINES[lineKey]), t: 2.4, color: happy ? '#ffffff' : '#ffd9d9' };
}

function updateCustomers(dt) {
  for (const c of G.customers) {
    if (c.shake > 0) c.shake -= dt;
    if (c.say) { c.say.t -= dt; if (c.say.t <= 0) c.say = null; }
    if (c.state === 'in') {
      const d = c.targetX - c.x, step = 250 * dt;
      if (Math.abs(d) <= step) { c.x = c.targetX; c.state = 'wait'; Sound.bell(); }
      else c.x += Math.sign(d) * step;
    } else if (c.state === 'wait') {
      c.patience -= dt;
      if (c.patience <= 0) {
        customerLeave(c, false, 'angry');
        G.ds.lost++;
        G.rating = clamp(G.rating - 0.15, 1, 5);
        Sound.angry();
        floater('Customer left!', c.x, 300, '#ff6b6b', 18);
      }
    } else {
      c.x += c.dir * 230 * dt;
      if (c.x < -140 || c.x > W + 140) c.dead = true;
    }
  }
  G.customers = G.customers.filter((c) => !c.dead);
}

function reject(c, key) {
  c.shake = 0.45;
  c.patience = Math.max(0.5, c.patience - c.maxPatience * 0.12);
  c.say = { text: pick(LINES[key]), t: 1.8, color: '#ffd9d9' };
  G.ds.wrong++;
  Sound.wrong();
}

function serve(c) {
  const held = G.held;
  G.held = null;
  if (!held) return;
  if (c.state !== 'wait') { toast(c.state === 'in' ? 'Let them reach the counter first.' : 'They are already leaving!'); return; }
  if (held.kind === 'cup') {
    const cup = G.tray[held.slot];
    if (!cup) return;
    const item = c.order.find((it) => !it.done && it.type === 'drink' && it.drink === cup.drink && it.sugar === cup.sugar);
    if (!item) {
      const same = c.order.find((it) => !it.done && it.type === 'drink' && it.drink === cup.drink);
      reject(c, same ? (same.sugar ? 'wantSugar' : 'noSugar') : 'wrong');
      return;
    }
    G.tray[held.slot] = null;
    Object.assign(item, { done: true, quality: cup.quality, cold: cup.age >= COLD_TIME, kulhad: cup.kulhad });
    c.cupLook = { drink: cup.drink, kulhad: cup.kulhad, age: 0 };
  } else {
    const item = c.order.find((it) => !it.done && it.type === 'snack' && it.snack === held.snack);
    if (!item) { reject(c, c.order.some((it) => it.type === 'snack' && !it.done) ? 'wrong' : 'noSnack'); return; }
    item.done = true;
  }
  Sound.give();
  sparkles(c.x, 290, 5, '#ffffff');
  if (c.order.every((it) => it.done)) completeOrder(c);
}

function completeOrder(c) {
  let base = 0, tip = 0, worst = 'perfect';
  const rank = { perfect: 0, light: 1, strong: 1, cold: 2 };
  for (const it of c.order) {
    if (it.type === 'drink') {
      base += DRINKS[it.drink].price + (it.kulhad ? 5 : 0);
      const q = it.cold ? 'cold' : it.quality;
      if (q === 'perfect') tip += 2;
      if (q === 'cold') tip -= 2;
      if (rank[q] > rank[worst]) worst = q;
    } else {
      base += SNACKS[it.snack].price;
    }
  }
  const r = c.patience / c.maxPatience;
  if (r > 0.6) tip += 3; else if (r > 0.3) tip += 1;
  if (has('lights') && hour() >= 18) tip += 3;
  if (G.event === 'festival') tip += 3;
  tip = Math.max(0, tip);
  G.money += base + tip;
  G.moneyFx = 1;
  G.ds.revenue += base; G.ds.tips += tip; G.ds.served++;
  const lineKey = worst === 'perfect' ? (r > 0.3 ? 'perfect' : 'ok') : worst;
  G.rating = clamp(G.rating + (lineKey === 'perfect' ? 0.07 : lineKey === 'cold' ? 0.01 : 0.03), 1, 5);
  customerLeave(c, true, lineKey);
  c.say.good = true;
  Sound.coin();
  floater(`+₹${base + tip}`, c.x, 300, '#ffe08a', 26);
  if (tip > 0) floater(`tip ₹${tip}`, c.x, 330, '#7dffb0', 15);
  if (lineKey === 'perfect') sparkles(c.x, 260, 10);
}

// ---------------------------------------------------------------------
//  Day flow
// ---------------------------------------------------------------------
function rollEvent(day) {
  if (day < 3) return 'normal';
  const r = Math.random();
  if (r < 0.2) return 'rain';
  if (r < 0.32) return 'festival';
  if (r < 0.44) return 'cricket';
  return 'normal';
}

function resetDayState() {
  G.time = 0; G.closing = false;
  G.customers = []; G.pots = [newPot(), newPot(), newPot()]; G.selectedPot = 0;
  G.tray = new Array(8).fill(null); G.held = null; G.drag = null;
  G.floaters = []; G.toast = null; G.rain = [];
  G.spawnTimer = G.day === 1 ? 4.5 : 3;
  G.ds = { served: 0, lost: 0, wrong: 0, revenue: 0, tips: 0, costs: 0, perfect: 0, cups: 0, wasted: 0, ratingStart: G.rating, moneyStart: G.money };
}

function startDay() {
  resetDayState();
  G.event = rollEvent(G.day);
  G.mode = 'playing';
  G.introT = 3;
  UI.hide();
  Sound.dayStart();
}

function endDay() {
  const leftover = G.tray.filter(Boolean).length + G.pots.reduce((a, p) => a + p.servingsLeft, 0);
  G.ds.wasted += leftover;
  G.held = null;
  const ds = G.ds;
  const net = ds.revenue + ds.tips - ds.costs;
  G.stats.served += ds.served;
  G.stats.earned += ds.revenue + ds.tips;
  G.stats.days++;
  G.stats.bestDay = Math.max(G.stats.bestDay, net);
  const summary = Object.assign({}, ds, { net, day: G.day, ratingEnd: G.rating, event: G.event });
  G.day++;
  G.mode = 'summary';
  save();
  Sound.dayEnd();
  UI.summary(summary);
}

function updatePlaying(dt) {
  G.time += dt;
  if (G.introT > 0) G.introT -= dt;
  if (!G.closing && G.time >= DAY_LENGTH) {
    G.closing = true;
    toast('Closing time! Serve the last customers.', 3, '#ff9f43');
  }
  if (!G.closing) {
    G.spawnTimer -= dt;
    if (G.spawnTimer <= 0) G.spawnTimer = spawnCustomer() ? spawnInterval() : 0.8;
  }
  updatePots(dt);
  updateCustomers(dt);
  for (const cup of G.tray) if (cup) { cup.age += dt; if (cup.pop > 0) cup.pop -= dt; }
  if (G.closing && G.customers.length === 0) endDay();
}

function updateAmbient(dt) {
  G.clock += dt;
  if (G.moneyFx > 0) G.moneyFx -= dt * 3;
  if (G.pressFx) { G.pressFx.t -= dt; if (G.pressFx.t <= 0) G.pressFx = null; }
  if (G.toast && G.mode === 'playing') { G.toast.t -= dt; if (G.toast.t <= 0) G.toast = null; }

  // vehicles
  G.vehicleTimer -= dt;
  if (G.vehicleTimer <= 0) {
    G.vehicleTimer = rand(2.2, 5.5);
    const type = weightedPick([['auto', 3], ['scooter', 3], ['cycle', 2], ['car', 2], ['bus', 0.7]]);
    const dir = Math.random() < 0.5 ? 1 : -1;
    const speed = { auto: rand(120, 160), scooter: rand(150, 200), cycle: rand(60, 85), car: rand(170, 230), bus: 110 }[type];
    const color = {
      auto: pick(['#f2c230', '#3d9b4a']), scooter: pick(['#e63946', '#3a86ff', '#ffffff', '#2b2b2b']),
      cycle: pick(['#1d3557', '#9b2226', '#333333']), car: pick(['#e63946', '#f1faee', '#457b9d', '#adb5bd', '#ffb703']),
      bus: pick(['#d62828', '#3d5a80', '#2a9d8f']),
    }[type];
    G.vehicles.push({ type, dir, speed, color, x: dir > 0 ? -150 : W + 150, y: dir > 0 ? 388 : 340, scale: dir > 0 ? 1 : 0.82, seed: Math.random() * 10, helmet: pick(['#2b2b2b', '#e63946', '#f1faee', null]) });
  }
  for (const v of G.vehicles) v.x += v.dir * v.speed * dt;
  G.vehicles = G.vehicles.filter((v) => v.x > -260 && v.x < W + 260);

  // rain
  if (G.event === 'rain' && G.mode !== 'menu') {
    while (G.rain.length < 160) G.rain.push({ x: rand(0, W + 60), y: rand(-COUNTER_Y, 0), len: rand(10, 18), sp: rand(600, 800) });
    for (const d of G.rain) { d.y += d.sp * dt; d.x -= d.sp * 0.12 * dt; if (d.y > COUNTER_Y) { d.y = rand(-60, 0); d.x = rand(0, W + 60); } }
  } else if (G.rain.length) G.rain = [];

  // radio music notes
  if (has('bench') && (G.mode === 'playing' || G.mode === 'menu')) {
    G.noteTimer -= dt;
    if (G.noteTimer <= 0) { G.noteTimer = rand(0.6, 1.4); particle({ type: 'note', layer: 'back', x: 1215 + rand(-10, 10), y: 255, vx: rand(-25, 5), vy: -40, life: 2, max: 2 }); }
  }

  // particles & floaters
  for (const p of G.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.grav) p.vy += p.grav * dt;
    if (p.type === 'note') p.x += Math.sin(p.life * 5) * 0.6;
  }
  G.particles = G.particles.filter((p) => p.life > 0);
  if (G.particles.length > 400) G.particles.splice(0, G.particles.length - 400);
  for (const f of G.floaters) { f.life -= dt; f.y -= 40 * dt; }
  G.floaters = G.floaters.filter((f) => f.life > 0);
}

function update(dt) {
  updateAmbient(dt);
  if (G.mode === 'playing') updatePlaying(dt);
}

function currentHint() {
  if (G.day > 2 || G.mode !== 'playing' || G.introT > 0.5) return null;
  if (G.held) return G.held.kind === 'cup' ? 'Now click the customer who ordered it (or the dustbin to throw it away).' : 'Now click the customer who wants this snack.';
  const p = G.pots[G.selectedPot];
  if (p.spilled) return 'Boiled over! Click the pot to clean it, then start again.';
  if (p.servingsLeft) return 'Tray full — serve some cups, then press POUR again.';
  const c = p.contents;
  const waiting = G.customers.some((cu) => cu.state === 'wait');
  const cups = G.tray.some(Boolean);
  if (cups && waiting && !c.water) return `${IS_TOUCH ? 'Tap' : 'Click'} a cup on the tray, then ${IS_TOUCH ? 'tap' : 'click'} the customer to serve it.`;
  if (!c.water) return IS_TOUCH ? 'Tap Water to fill the pot — the stove lights up automatically.' : 'Add Water (1) to the pot — the stove lights up automatically.';
  if (!c.tea) return IS_TOUCH ? 'Add Tea Leaves, then Milk, a spice and Sugar — match the order!' : 'Add Tea Leaves (2). Then Milk (3), a spice, and Sugar (4) — match the order!';
  if (p.boil >= BOIL.perfect && p.boil < BOIL.strong) return IS_TOUCH ? 'PERFECT! Tap POUR now!' : 'PERFECT! Press POUR (or Space) now!';
  if (p.boil >= BOIL.pourMin) return 'You can pour now — but wait for GREEN for the best tips.';
  if (cups && waiting) return `While it boils: ${IS_TOUCH ? 'tap' : 'click'} a cup, then a customer to serve.`;
  return 'Check the order bubble: "NO SUGAR" means skip sugar. Watch the meter fill...';
}

// ---------------------------------------------------------------------
//  Save / load
// ---------------------------------------------------------------------
function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ day: G.day, money: G.money, rating: G.rating, upgrades: [...G.upgrades], stats: G.stats }));
  } catch (e) { /* storage may be unavailable */ }
}
function loadSave() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { return null; }
}
function newGame() {
  G.day = 1; G.money = START_MONEY; G.rating = 3; G.upgrades = new Set();
  G.stats = { served: 0, earned: 0, bestDay: 0, days: 0 };
  save();
  startDay();
}
function continueGame() {
  const s = loadSave();
  if (!s) { newGame(); return; }
  G.day = s.day; G.money = s.money; G.rating = s.rating;
  G.upgrades = new Set(s.upgrades || []);
  G.stats = Object.assign({ served: 0, earned: 0, bestDay: 0, days: 0 }, s.stats || {});
  startDay();
}
function toMenu() {
  const s = loadSave();
  if (s) { G.day = s.day; G.money = s.money; G.rating = s.rating; G.upgrades = new Set(s.upgrades || []); }
  resetDayState();
  G.event = 'normal';
  G.mode = 'menu';
  UI.menu();
}
function buyUpgrade(id) {
  const u = UPGRADES.find((x) => x.id === id);
  if (!u || has(id)) return false;
  if (u.requires && !has(u.requires)) return false;
  if (G.money < u.cost) { Sound.denied(); return false; }
  G.money -= u.cost;
  G.upgrades.add(id);
  save();
  Sound.buy();
  return true;
}

// ---------------------------------------------------------------------
//  Input
// ---------------------------------------------------------------------
function hitTest(p) {
  for (const b of hudButtons()) if (inRect(p, b)) return { type: 'hud', id: b.id };
  if (G.mode !== 'playing') return null;
  for (let i = 0; i < 8; i++) if (inRect(p, traySlotRect(i))) return i < traySize() ? { type: 'cup', index: i } : { type: 'lockedTray' };
  for (let i = 0; i < 8; i++) if (inRect(p, ingrRect(i))) return { type: 'ingredient', id: INGREDIENT_ORDER[i] };
  for (let i = 0; i < 3; i++) if (inRect(p, snackRect(i))) return { type: 'snack', id: SNACK_ORDER[i] };
  if (inRect(p, BIN)) return { type: 'bin' };
  for (let i = 0; i < 3; i++) {
    if (inRect(p, pourBtn(i))) return i < stoveCount() ? { type: 'pour', index: i } : { type: 'lockedStove', index: i };
    if (inRect(p, trashBtn(i))) return i < stoveCount() ? { type: 'trashPot', index: i } : { type: 'lockedStove', index: i };
    if (inRect(p, stoveRect(i))) return i < stoveCount() ? { type: 'pot', index: i } : { type: 'lockedStove', index: i };
  }
  for (let k = G.customers.length - 1; k >= 0; k--) {
    const c = G.customers[k];
    if (c.state !== 'out' && inRect(p, customerRect(c))) return { type: 'customer', c };
  }
  return null;
}

function isActionable(h) {
  if (!h) return false;
  if (h.type === 'cup') return !!G.tray[h.index] || !!G.held;
  if (h.type === 'customer' || h.type === 'bin') return !!G.held;
  return h.type !== 'lockedTray';
}

function hudAction(id) {
  Sound.click();
  if (id === 'mute') { Sound.toggle(); return; }
  if (id === 'fullscreen') { toggleFullscreen(); return; }
  if (G.mode !== 'playing') return;
  if (id === 'pause') pauseGame();
  else if (id === 'recipes') { pauseGame(true); UI.recipes(true); }
}

function toggleFullscreen() {
  const el = document.documentElement;
  if (document.fullscreenElement || document.webkitFullscreenElement) {
    (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    return;
  }
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!req) return;
  Promise.resolve(req.call(el)).then(() => {
    if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
  }).catch(() => {});
}

function pauseGame(silent) {
  if (G.mode !== 'playing') return;
  G.mode = 'paused';
  G.held = null; G.drag = null;
  if (!silent) UI.pause();
}
function resumeGame() {
  if (G.mode !== 'paused') return;
  G.mode = 'playing';
  UI.hide();
}

function discardHeld() {
  const held = G.held; G.held = null;
  if (!held) return;
  if (held.kind === 'cup' && G.tray[held.slot]) {
    G.tray[held.slot] = null;
    G.ds.wasted++;
    Sound.trash();
    const b = BIN;
    for (let k = 0; k < 6; k++) particle({ type: 'drop', x: b.x + b.w / 2 + rand(-20, 20), y: b.y + 26, vx: rand(-50, 50), vy: rand(-120, -50), life: 0.5, max: 0.5, size: 3, color: '#c98d55', grav: 600 });
  }
}

function onPointerDown(p) {
  const h = hitTest(p);
  if (h && h.type === 'hud') { hudAction(h.id); return; }
  if (G.mode !== 'playing') return;

  if (G.held) {
    if (h && h.type === 'customer') { serve(h.c); return; }
    if (h && h.type === 'bin') { discardHeld(); return; }
    if (h && h.type === 'cup' && G.held.kind === 'cup' && h.index === G.held.slot) { G.held = null; return; }
    if (h && h.type === 'snack' && G.held.kind === 'snack' && h.id === G.held.snack) { G.held = null; return; }
    G.held = null; // drop it and treat this click normally
  }
  if (!h) return;
  switch (h.type) {
    case 'cup':
      if (G.tray[h.index]) { G.held = { kind: 'cup', slot: h.index }; G.drag = { x: p.x, y: p.y, moved: false }; Sound.pickup(); }
      break;
    case 'snack': {
      const sn = SNACKS[h.id];
      if (sn.unlock && !has(sn.unlock)) { toast(`${sn.name} is locked — buy it in the Bazaar.`); Sound.denied(); break; }
      G.held = { kind: 'snack', snack: h.id }; G.drag = { x: p.x, y: p.y, moved: false }; Sound.pickup();
      break;
    }
    case 'ingredient': addIngredient(h.id); break;
    case 'pour': if (selectPot(h.index)) pour(h.index); break;
    case 'trashPot': if (selectPot(h.index)) emptyPot(h.index); break;
    case 'pot':
      if (G.pots[h.index].spilled) cleanPot(h.index);
      selectPot(h.index);
      break;
    case 'lockedStove': selectPot(h.index); break;
    case 'lockedTray': toast('Buy a bigger tray in the Bazaar!'); Sound.denied(); break;
    case 'customer': toast('Pick up a cup or snack first, then click the customer.'); break;
  }
}

function onPointerMove(p) {
  G.pointer = p;
  if (G.drag && Math.hypot(p.x - G.drag.x, p.y - G.drag.y) > 14) G.drag.moved = true;
  G.hover = hitTest(p);
}

function onPointerUp(p) {
  const d = G.drag; G.drag = null;
  if (!d || !d.moved || !G.held || G.mode !== 'playing') return;
  const h = hitTest(p);
  if (h && h.type === 'customer') serve(h.c);
  else if (h && h.type === 'bin') discardHeld();
  else G.held = null; // dragged somewhere else: put it back
}

function onKey(e) {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (G.mode === 'paused' && (k === 'escape' || k === 'p')) { e.preventDefault(); resumeGame(); return; }
  if (G.mode !== 'playing') return;
  if (k >= '1' && k <= '8') { addIngredient(INGREDIENT_ORDER[+k - 1]); return; }
  const potKeys = { q: 0, w: 1, e: 2 };
  if (k in potKeys) { selectPot(potKeys[k]); return; }
  if (k === ' ' || k === 'enter') { e.preventDefault(); pour(G.selectedPot); return; }
  if (k === 'backspace' || k === 'delete') { e.preventDefault(); emptyPot(G.selectedPot); return; }
  if (k === 'escape') { if (G.held) G.held = null; else pauseGame(); return; }
  if (k === 'p') { pauseGame(); return; }
  if (k === 'r') { pauseGame(true); UI.recipes(true); }
}

'use strict';
// =====================================================================
//  ui.js : HTML overlay screens (menu, pause, recipes, summary, bazaar)
// =====================================================================

function hasProgress() {
  const s = loadSave();
  return !!(s && (s.day > 1 || (s.upgrades && s.upgrades.length)));
}

const UI = {
  el: null,
  confirmNew: false,
  recipesFromGame: false,

  init() {
    this.el = document.getElementById('overlay');
    this.el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-action]');
      if (!b || b.disabled) return;
      Sound.unlock();
      this.action(b.dataset.action, b.dataset.id);
    });
  },

  show(html) { this.el.innerHTML = html; this.el.classList.remove('hidden'); },
  hide() { this.el.classList.add('hidden'); this.el.innerHTML = ''; },

  action(a, id) {
    switch (a) {
      case 'continue': Sound.click(); continueGame(); break;
      case 'new':
        Sound.click();
        if (hasProgress() && !this.confirmNew) { this.confirmNew = true; this.menu(); }
        else { this.confirmNew = false; newGame(); }
        break;
      case 'cancel-new': Sound.click(); this.confirmNew = false; this.menu(); break;
      case 'howto': Sound.click(); this.howto(); break;
      case 'back-menu': Sound.click(); this.menu(); break;
      case 'resume': Sound.click(); resumeGame(); break;
      case 'recipes': Sound.click(); this.recipes(false); break;
      case 'close-recipes': Sound.click(); if (this.recipesFromGame) resumeGame(); else this.pause(); break;
      case 'quit': Sound.click(); toMenu(); break;
      case 'shop': Sound.click(); this.shop(); break;
      case 'buy': if (buyUpgrade(id)) this.shop(); break;
      case 'next-day': startDay(); break;
    }
  },

  menu() {
    const s = loadSave();
    const canContinue = hasProgress();
    let btns;
    if (this.confirmNew) {
      btns = `
        <p class="warn">Start over? Your saved stall (Day ${s.day}, ${fmtMoney(s.money)}) will be lost.</p>
        <button class="btn danger" data-action="new">Yes, start a new stall</button>
        <button class="btn ghost" data-action="cancel-new">Keep my progress</button>`;
    } else {
      btns = `
        ${canContinue ? `<button class="btn primary" data-action="continue">▶ Continue — Day ${s.day} · ${fmtMoney(s.money)}</button>` : ''}
        <button class="btn ${canContinue ? '' : 'primary'}" data-action="new">${canContinue ? 'New Game' : '▶ Start Your Stall'}</button>
        <button class="btn ghost" data-action="howto">How to Play</button>`;
    }
    this.show(`
      <div class="panel menu">
        <div class="logo-cup">☕</div>
        <h1>Chai Wala</h1>
        <h2>Tea Shop Simulator</h2>
        <p class="tag">Brew kadak chai, serve the street, and grow a tiny roadside stall into the best chai spot in town.</p>
        <div class="btns">${btns}</div>
        <p class="small">${IS_TOUCH ? 'Tip: hold your phone sideways and tap ⛶ for full screen.' : 'Mouse or touch to play · Keyboard: <b>1–8</b> ingredients · <b>Space</b> pour · <b>Q/W/E</b> stoves · <b>Esc</b> pause'}</p>
      </div>`);
  },

  howto() {
    this.show(`
      <div class="panel wide">
        <h3>How to Play</h3>
        <ol class="howto">
          <li><b>Customers</b> walk up with an order bubble. The bar underneath is their patience — serve before it runs out!</li>
          <li><b>Pick a stove</b> (click it, or Q/W/E), then add ingredients: <b>Water → Tea Leaves → Milk → a spice</b>. Add <b>Sugar</b> unless the order says <span class="nosugar">NO SUGAR</span>.</li>
          <li>Water lights the stove. Watch the <b>meter</b>: pour in the <span class="g">green zone</span> for <b>Perfect</b> chai and better tips. Too long and it <b>boils over</b>!</li>
          <li><b>POUR</b> fills cups on the tray (one pot makes 2 cups at first). Each cup is labelled.</li>
          <li><b>Serve:</b> click a cup, then click the customer (or drag it to them). Snacks work the same way.</li>
          <li>Cups go <b>cold</b> after about 40 seconds and earn less. Throw unwanted cups in the <b>dustbin</b>.</li>
          <li>The shop closes at <b>9 PM</b>. Spend your earnings in the <b>Bazaar</b> on stoves, bigger pots, new recipes and more.</li>
        </ol>
        <div class="btns row">
          <button class="btn primary" data-action="${G.mode === 'paused' ? 'resume' : 'back-menu'}">Got it!</button>
        </div>
      </div>`);
  },

  pause() {
    this.show(`
      <div class="panel">
        <h3>Paused</h3>
        <p class="tag">Chai break! The stoves are waiting.</p>
        <div class="btns">
          <button class="btn primary" data-action="resume">▶ Resume</button>
          <button class="btn" data-action="recipes">📖 Recipe Book</button>
          <button class="btn" data-action="howto">How to Play</button>
          <button class="btn ghost" data-action="quit">Quit to Menu</button>
        </div>
        <p class="small">Quitting restarts Day ${G.day} next time. Progress is saved at the end of each day.</p>
      </div>`);
  },

  recipes(fromGame) {
    this.recipesFromGame = !!fromGame;
    const ingName = (k) => `<span class="ing">${INGREDIENTS[k].name}</span>`;
    const rows = Object.keys(DRINKS).filter((k) => DRINKS[k].orderable).map((k) => {
      const d = DRINKS[k];
      const locked = d.unlock && !has(d.unlock);
      return `<tr class="${locked ? 'locked' : ''}">
        <td><span class="swatch" style="background:${d.color}"></span><b>${d.name}</b></td>
        <td>${d.recipe.map(ingName).join(' + ')}</td>
        <td class="price">₹${d.price}${has('kulhad') ? ' <small>+₹5</small>' : ''}</td>
        <td>${locked ? '🔒 Bazaar' : '✔'}</td></tr>`;
    }).join('');
    const snackRows = SNACK_ORDER.map((k) => {
      const s = SNACKS[k], locked = s.unlock && !has(s.unlock);
      return `<tr class="${locked ? 'locked' : ''}"><td><b>${s.name}</b></td><td>Take it from the jar and hand it over</td><td class="price">₹${s.price}</td><td>${locked ? '🔒 Bazaar' : '✔'}</td></tr>`;
    }).join('');
    this.show(`
      <div class="panel wide">
        <h3>📖 Recipe Book</h3>
        <table class="recipes">
          <thead><tr><th>Chai</th><th>Ingredients</th><th>Price</th><th></th></tr></thead>
          <tbody>${rows}</tbody>
          <thead><tr><th>Snacks</th><th></th><th></th><th></th></tr></thead>
          <tbody>${snackRows}</tbody>
        </table>
        <ul class="notes">
          <li>Add <b>Sugar</b> to every chai unless the customer says <span class="nosugar">NO SUGAR</span>.</li>
          <li>Only <b>one spice</b> per pot. Two spices = a mixed-up chai nobody ordered.</li>
          <li><b>Sulaimani</b> has <b>no milk</b> — lemon and milk curdle!</li>
          <li>Pour in the <span class="g">green zone</span> = Perfect (+tip). Yellow = light, orange = strong.</li>
        </ul>
        <div class="btns row"><button class="btn primary" data-action="close-recipes">${fromGame ? '▶ Back to the stall' : 'Back'}</button></div>
      </div>`);
  },

  summary(s) {
    const stars = (r) => '★'.repeat(Math.round(r)) + '☆'.repeat(5 - Math.round(r));
    const dr = s.ratingEnd - s.ratingStart;
    let verdict = 'A steady day at the stall.';
    if (s.net >= 250) verdict = 'Superb day! The whole street is talking about your chai.';
    else if (s.net >= 150) verdict = 'Great work — the regulars are loving it.';
    else if (s.net < 40) verdict = 'A slow day. Try brewing ahead and pouring in the green zone.';
    if (s.lost > s.served) verdict = 'Too many customers walked away. Upgrades in the Bazaar will help!';
    this.show(`
      <div class="panel">
        <h3>Day ${s.day} Complete!</h3>
        <p class="tag">${verdict}</p>
        <table class="summary">
          <tr><td>Customers served</td><td>${s.served}</td></tr>
          <tr><td>Customers who left</td><td class="${s.lost ? 'bad' : ''}">${s.lost}</td></tr>
          <tr><td>Perfect cups brewed</td><td>${s.perfect} / ${s.cups}</td></tr>
          <tr><td>Wrong serves</td><td class="${s.wrong ? 'bad' : ''}">${s.wrong}</td></tr>
          <tr><td>Wasted cups</td><td class="${s.wasted ? 'bad' : ''}">${s.wasted}</td></tr>
          <tr class="sep"><td>Sales</td><td>${fmtMoney(s.revenue)}</td></tr>
          <tr><td>Tips</td><td class="good">+${fmtMoney(s.tips)}</td></tr>
          <tr><td>Ingredients</td><td class="bad">-${fmtMoney(s.costs)}</td></tr>
          <tr class="total"><td>Profit</td><td class="${s.net >= 0 ? 'good' : 'bad'}">${s.net >= 0 ? '+' : ''}${fmtMoney(s.net)}</td></tr>
          <tr><td>Rating</td><td><span class="stars">${stars(s.ratingEnd)}</span> <small class="${dr >= 0 ? 'good' : 'bad'}">${dr >= 0 ? '▲' : '▼'} ${Math.abs(dr).toFixed(2)}</small></td></tr>
        </table>
        <p class="small">Wallet: <b>${fmtMoney(G.money)}</b> · Progress saved</p>
        <div class="btns row"><button class="btn primary" data-action="shop">Visit the Bazaar →</button></div>
      </div>`);
  },

  shop() {
    const cards = UPGRADES.map((u) => {
      const owned = has(u.id);
      const needs = u.requires && !has(u.requires) ? UPGRADES.find((x) => x.id === u.requires) : null;
      const afford = G.money >= u.cost;
      let btn;
      if (owned) btn = `<button class="btn small owned" disabled>✔ Owned</button>`;
      else if (needs) btn = `<button class="btn small" disabled>Needs ${needs.name}</button>`;
      else btn = `<button class="btn small ${afford ? 'primary' : ''}" data-action="buy" data-id="${u.id}" ${afford ? '' : 'disabled'}>Buy ${fmtMoney(u.cost)}</button>`;
      return `<div class="card ${owned ? 'owned' : ''} ${!owned && !needs && !afford ? 'poor' : ''}">
        <div class="icon">${u.icon}</div>
        <div class="name">${u.name}</div>
        <div class="desc">${u.desc}</div>
        ${btn}
      </div>`;
    }).join('');
    const ownedCount = UPGRADES.filter((u) => has(u.id)).length;
    this.show(`
      <div class="panel xwide">
        <div class="shop-head">
          <h3>🛒 The Bazaar</h3>
          <div class="wallet">${fmtMoney(G.money)}</div>
        </div>
        <p class="tag">Spend your earnings to grow the stall. (${ownedCount}/${UPGRADES.length} bought)</p>
        <div class="shop-grid">${cards}</div>
        <div class="btns row">
          <button class="btn ghost" data-action="quit">Main Menu</button>
          <button class="btn primary" data-action="next-day">Open Day ${G.day} ▶</button>
        </div>
      </div>`);
  },
};

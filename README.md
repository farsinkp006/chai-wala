# ☕ Chai Wala — Tea Shop Simulator

A 2D browser game about running a roadside chai stall. Brew chai, serve the street, and grow your stall with upgrades.
Built with plain HTML5 Canvas and JavaScript: no libraries, no build step, no image or sound files (all art and sound are generated in code).

## How to run

- **Easiest:** double-click `index.html` to open it in Chrome, Edge or Firefox.
- **Or serve it locally** from this folder:
  ```
  python -m http.server 8765
  ```
  then open http://localhost:8765

## How to play

1. Customers walk up with an order bubble. The bar under it is their patience.
2. Pick a stove, then add **Water → Tea Leaves → Milk → a spice**. Add **Sugar** unless the order says **NO SUGAR**.
3. Water lights the stove. Pour while the meter is **green** for *Perfect* chai and bigger tips. Leave it too long and it boils over.
4. **POUR** fills cups on the tray. Click a cup and then the customer (or drag it to them). Snacks work the same way.
5. Cups go cold after about 40 seconds. Throw unwanted cups in the dustbin.
6. The shop closes at 9 PM. Spend your earnings in the **Bazaar**.

| Key | Action |
| --- | --- |
| `1`–`8` | Add an ingredient (in the order of the on-screen grid) |
| `Q` / `W` / `E` | Select stove 1 / 2 / 3 |
| `Space` / `Enter` | Pour the selected pot |
| `Backspace` / `Delete` | Empty the selected pot |
| `R` | Recipe book |
| `Esc` / `P` | Pause (Esc also drops a held cup) |

## Recipes

| Chai | Ingredients | Price |
| --- | --- | --- |
| Cutting Chai | Water + Tea + Milk | ₹10 |
| Adrak Chai | Water + Tea + Milk + Ginger | ₹15 |
| Elaichi Chai | Water + Tea + Milk + Cardamom | ₹15 (unlock) |
| Masala Chai | Water + Tea + Milk + Masala | ₹20 (unlock) |
| Sulaimani | Water + Tea + Lemon (no milk) | ₹15 (unlock) |

Snacks: Biscuits ₹5, Samosa ₹15 (unlock), Bun Maska ₹20 (unlock).

## Features

- Day and night cycle with a sunrise, sunset, lit windows, street lamps and passing traffic
- Random daily events: rainy day, festival day, cricket match evening rush
- 16 upgrades: extra stoves, bigger pots and trays, a faster burner, a bench and radio, string lights, a signboard, kulhad (clay) cups and new recipes
- Star rating that changes how many customers visit
- Progress saves automatically in the browser at the end of each day

## Files

```
index.html     page shell
style.css      menus and overlay styling
js/data.js     constants, recipes, upgrades, helpers
js/audio.js    synthesized sound effects (Web Audio)
js/draw.js     all procedural art and screen layout
js/game.js     game rules, customers, brewing, input, saving
js/ui.js       menu, pause, recipe book, day summary, Bazaar
js/main.js     canvas setup and game loop
```

<div align="center">

# aerofold

**Fold custom paper fighter jets and fly them into a 60fps HTML5 Canvas dogfight.**

[![Play Live](https://img.shields.io/badge/Play%20Live-GitHub%20Pages-0ea5e9?style=flat-square)](https://thesamuraisteve.github.io/aerofold/)
[![CI](https://github.com/thesamuraisteve/aerofold/actions/workflows/ci.yml/badge.svg)](https://github.com/thesamuraisteve/aerofold/actions/workflows/ci.yml)
[![Deploy to GitHub Pages](https://github.com/thesamuraisteve/aerofold/actions/workflows/pages.yml/badge.svg)](https://github.com/thesamuraisteve/aerofold/actions/workflows/pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-38bdf8.svg)](./LICENSE)

**[Play aerofold right now in your browser →](https://thesamuraisteve.github.io/aerofold/)**

</div>

![AeroFold Hangar and Dogfight preview](docs/preview.png)

---

## What is aerofold?

Remember folding notebook paper into sleek jet darts in class and swearing yours flew faster than everyone else's? **aerofold** turns that into an actual aircraft builder and arcade dogfighter.

Before launching, you fold your jet from modular paper parts — wings, stabilizers, nose weights, boosters, weapon pods, paper stock, paint, and nose art. Every part shifts real flight physics: top speed, turn rate, stall lift, hull HP, boost drain, and weapon handling. Then you launch straight into an origami sky full of shifting winds, thermal updrafts, enemy squadrons, and multi-phase Ace Bosses.

Zero frameworks, zero runtime dependencies, and all sound effects are synthesized live with the Web Audio API.

---

## Hangar & Customization

Mix and match parts while watching your jet bank on the live 2.5D blueprint drafting table (drag to tilt, double-click to reset):

| Slot | Options | What It Changes |
| :--- | :--- | :--- |
| **Wing Geometry** | Classic Dart, Swept Delta, Forward-Swept Raptor, Stealth Diamond, Wide Glider, Variable-Sweep Tomcat | Top speed, turn authority, lift/stall resistance, and weapon mounts |
| **Tail & Stabilizers** | Twin V-Tail, Canard Delta, High-T Stabilizer, Clip-Wing Agile | Pitch snap, gust recovery, and roll agility |
| **Nose & Weighting** | Paperclip Heavy Nose, Needle Supersonic, Reinforced Bumper, Twin-Intake | Hull HP, frontal hitbox size, and dive speed |
| **Propulsion** | Rubber-Band Slingshot, Micro-Jet Afterburner, Dual Pulse Thruster, Glide-Boost Capacitors | Afterburner thrust, energy drain, recharge rate, and thermal harvesting |
| **Weapon Pods** | Staple Twin-Cannon, Rubber-Band Homing Missiles, Confetti Flak Burst, Laser-Pointer Beam | Fire cadence, projectile spread, homing lock, and piercing beams |
| **Paper Stock & Paint** | Notebook Grid, Blueprint Cyan, Origami Gold, Stealth Carbon, Crimson Ace, Holo Violet Foil + custom hex | Fold texture, crease sheen, and primary/accent colors |
| **Squadron Decals** | Clean Fold, Wing Stripes, Ace Star, Shark Mouth, Chevron Bolt, Sky Roundel | Clipped vector wing insignia and nose art |

Hover any part to preview it on the airframe with live stat deltas on the 5-axis radar chart. Save favorite builds locally in your Hangar, or copy an `AF1:...` Blueprint Share Code to trade designs with friends.

---

## Dogfight Arena

- **Fair, snappy launches** — Spawn in the lower-center airspace with a 2.5-second shimmer shield while incoming waves form up from the outer edges.
- **Dynamic paper-craft skies** — Faceted origami clouds, blueprint parallax grids, curved wind ribbons, and swirling thermal updrafts that slingshot your jet and recharge boost.
- **Escalating waves & Ace Bosses** — Fight Scout Darts, Agile Interceptors, Heavy Paper Bombers, Origami Supply Crates, and multi-phase Ace Boss jets every 4th wave.
- **Synthesized audio** — Paper-fold clicks, staple cannons, homing zips, confetti flak bursts, and boss warnings generated procedurally with Web Audio (toggle mute anytime with `M`).

---

## Flight Controls

| Input | Action |
| :--- | :--- |
| `W` / `S` or `↑` / `↓` | Throttle up / Airbrake |
| `A` / `D` or `←` / `→` | Bank & steer (or switch to **Mouse Aim**) |
| `Space` or **Left Click** | Fire equipped weapon pod |
| `Shift` or **Right Click** | Afterburner boost |
| `E` | Barrel-roll evade (brief i-frames + forward burst) |
| `P` or `Esc` | Pause / Resume sortie |
| `M` | Toggle audio mute |
| `R` *(on Game Over)* | Instant retry with current jet |

---

## Running Locally

Requires **Node.js 20+**.

```bash
git clone https://github.com/thesamuraisteve/aerofold.git
cd aerofold
npm install
npm run build
npm run dev
```

Open `http://localhost:4173` in your browser. `npm run dev` runs an `esbuild` watcher alongside a zero-dependency local static server.

| Script | What it does |
| :--- | :--- |
| `npm run dev` | Watch TypeScript sources and serve locally on port `4173` |
| `npm run build` | Type-check/emit (`dist/`) and bundle browser ESM (`assets/app.js`) |
| `npm run typecheck` | Run strict `tsc --noEmit` |
| `npm test` | Run Vitest unit tests (`tests/**/*.test.ts`) |

---

## Contributing & License

Pull requests and bug reports are welcome — see [CONTRIBUTING.md](./CONTRIBUTING.md) for details.

Licensed under the [MIT License](./LICENSE).

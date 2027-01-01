<div align="center">

# âœˆ aerofold

**Customizable Paper Plane Jet Builder & 60fps HTML5 Canvas Aerial Dogfight Arena**

[![CI](https://github.com/thesamuraisteve/aerofold/actions/workflows/ci.yml/badge.svg)](https://github.com/thesamuraisteve/aerofold/actions/workflows/ci.yml)
[![Deploy to GitHub Pages](https://github.com/thesamuraisteve/aerofold/actions/workflows/pages.yml/badge.svg)](https://github.com/thesamuraisteve/aerofold/actions/workflows/pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-38bdf8.svg)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178c6.svg)](https://www.typescriptlang.org/)
[![Zero Runtime Deps](https://img.shields.io/badge/Runtime%20Dependencies-0-4ade80.svg)](#architecture)

Design, fold, paint, and pilot modular jet-style paper planes with real aerodynamic trade-offs in crisp 60fps aerial dogfightsâ€”100% static, zero runtime dependencies, ready for instant browser play!

[**Play on GitHub Pages**](https://thesamuraisteve.github.io/aerofold/) Â· [**Report a Bug**](https://github.com/thesamuraisteve/aerofold/issues/new?template=bug_report.md) Â· [**Request a Feature**](https://github.com/thesamuraisteve/aerofold/issues/new?template=feature_request.md)

</div>

---

## Highlights

- **Jet-Style Paper Plane Hangar & Builder** â€” Mix and match modular **Wing Geometry**, **Tail & Stabilizers**, **Nose & Weighting**, **Propulsion / Boosters**, **Weapon Pods**, **Paper Stocks**, **Custom Hex Paint**, and **Squadron Decals**.
- **Real Aerodynamic Physics Trade-offs** â€” Every fold alters continuous flight stats (`maxSpeed`, `turnRate`, `stallResistance`, `maxHp`, `hitboxRadius`, `boostThrust`, `energyRegen`, `fireInterval`, `damage`) shown live on a 5-axis SVG Radar Chart with hover stat deltas.
- **Interactive 2.5D Vector Blueprint Preview** â€” Drag to bank and inspect fold creases, specular valley ridges, paper stock textures (Notebook Grid, Blueprint Cyan, Origami Gold, Stealth Carbon, Crimson Ace), and hover-preview parts live on the airframe before equipping.
- **Blueprint Share Codes (`AF1:...`)** â€” Save custom builds to `localStorage`, or export/import compact URL-safe Base64 JSON Share Codes to trade jet folds with friends.
- **60fps Dogfight Arena** â€” Responsive arcade flight physics with sharp banking foreshortening, barrel-roll i-frames, wind gusts, swirling thermal updraft slingshots, multi-layer parallax clouds, destructible origami supply crates, and wave-based AI squadrons culminating in multi-phase **Ace Boss Jets** every 4th wave!
- **Synthesized Web Audio API Sound Engine** â€” Zero external audio files; crisp procedural effects for paper folds, afterburners, staple cannons, homing darts, confetti flak, laser beams, confetti explosions, and boss klaxons (with persistent mute toggle).

---

## Architecture

```mermaid
flowchart LR
  subgraph Hangar["Hangar & Blueprint Studio"]
    Catalog["src/catalog.ts\nModular Parts & Stocks"]
    Aero["src/aerodynamics.ts\nStats & AF1 Share Codes"]
    HangarUI["src/ui/hangar.ts\nLive 2.5D Preview & Radar"]
    Storage["src/storage.ts\nlocalStorage Persistence"]
  end

  subgraph Engine["60fps Canvas Dogfight Engine"]
    Renderer["src/renderer/planeRenderer.ts\n2.5D Origami Crease & Banking"]
    Physics["src/engine/physics.ts\nCollisions, Thermals, AI & Waves"]
    Arena["src/engine/arena.ts\nFlight Loop, Bosses & FX"]
    Audio["src/audio.ts\nWeb Audio Synth"]
  end

  Catalog --> Aero
  Aero --> HangarUI
  HangarUI <--> Storage
  HangarUI -->|"Launch Sortie (PlaneBlueprint)"| Arena
  Aero --> Arena
  Renderer --> HangarUI
  Renderer --> Arena
  Physics --> Arena
  Audio --> HangarUI
  Audio --> Arena
```

---

## Flight Controls

| Input | Action |
| :--- | :--- |
| `W` / `S` or `â†‘` / `â†“` | Throttle up / Airbrake |
| `A` / `D` or `â†` / `â†’` | Bank & steer (keyboard mode) |
| **Mouse Pointer** *(optional toggle)* | Smooth cursor-follow steering |
| `Space` or **Left Click** | Fire equipped Weapon Pod |
| `Shift` or **Right Click** | Afterburner Boost |
| `E` | Barrel-Roll Evade *(grants brief i-frames + forward burst)* |
| `P` or `Esc` | Pause / Resume sortie |
| `M` | Toggle Web Audio mute |
| `R` *(on Game Over)* | Instant retry with current jet |

---

## Modular Customization Matrix

| Category | Options | Real Flight & Combat Impact |
| :--- | :--- | :--- |
| **Wing Geometry** | `Classic Dart`, `Swept Delta`, `Forward-Swept Raptor`, `Stealth Diamond`, `Wide Glider` | Top speed, turn rate, lift / stall resistance, underwing hardpoints |
| **Tail & Stabilizers** | `Twin V-Tail`, `Canard Delta`, `High-T Stabilizer`, `Clip-Wing Agile` | Pitch/yaw agility, snap-roll authority, gust recovery |
| **Nose & Weighting** | `Paperclip Heavy Nose`, `Needle Supersonic`, `Reinforced Bumper`, `Twin-Intake` | Hull armor HP, dive speed bonus, frontal hitbox radius |
| **Propulsion / Boosters** | `Rubber-Band Slingshot`, `Micro-Jet Afterburner`, `Dual Pulse Thruster`, `Glide-Boost Capacitors` | Boost thrust, energy drain, recharge cooldown, thermal harvesting |
| **Weapon Pods** | `Staple Twin-Cannon`, `Rubber-Band Homing Missiles`, `Confetti Flak Burst`, `Laser-Pointer Beam` | Fire rate, damage per shot, projectile speed, homing/spread/piercing behavior |
| **Paper Stock & Paint** | `Notebook Grid`, `Blueprint Cyan`, `Origami Gold`, `Stealth Carbon`, `Crimson Ace` + Custom Hex | Procedural paper pattern, fold crease styling, primary & accent paint |
| **Squadron Decals** | `Clean Fold`, `Wing Stripes`, `Ace Star`, `Shark Mouth`, `Chevron Bolt` | Clipped vector nose-art & wing insignia |

---

## Local Development

**Prerequisites:** Node.js `20+` and `npm`.

```bash
git clone https://github.com/thesamuraisteve/aerofold.git
cd aerofold
npm install
npm run build
npm run dev
```

Open `http://localhost:4173` in your browser! `npm run dev` watches `src/` via `esbuild` and serves the static app with zero external runtime servers.

### Useful Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start zero-dep local static dev server + `esbuild` watch bundle |
| `npm run build` | Run TypeScript emit (`dist/`) and browser ESM bundle (`assets/app.js`) |
| `npm run typecheck` | Run strict `tsc --noEmit` check |
| `npm test` | Run full Vitest unit test suite (`tests/**/*.test.ts`) |

---

## GitHub Pages Deployment

`aerofold` is structured as a **100% static root app** (`index.html`, `styles.css`, `assets/app.js`).

1. Push this repository to GitHub (`https://github.com/thesamuraisteve/aerofold`).
2. Go to **Settings â†’ Pages â†’ Build and deployment** and set **Source** to **GitHub Actions**.
3. The included [`.github/workflows/pages.yml`](./.github/workflows/pages.yml) workflow automatically runs `npm ci`, `npm run typecheck`, `npm test`, `npm run build`, and publishes the static artifact to GitHub Pages on every push to `main`.

---

## Contributing & License

Contributions are welcome! Please read [CONTRIBUTING.md](./CONTRIBUTING.md) before submitting a pull request.

Licensed under the [MIT License](./LICENSE).

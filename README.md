# AeroFold

Paper plane jet builder and 3D web combat flight simulator with smooth Mouse Flight controls and real-life air-to-air missiles.

**[Launch Live App](https://thesamuraisteve.github.io/aerofold/)** · [Report a Bug](https://github.com/thesamuraisteve/aerofold/issues) · [MIT License](LICENSE) · Zero Runtime Dependencies

![AeroFold 3D Dogfight & DCS HUD Preview](docs/preview-dogfight.png)

<details>
<summary><strong>View Hangar & Jet Blueprint Builder Preview</strong></summary>

![AeroFold Hangar Jet Builder Preview](docs/preview.png)

</details>

## Quick Start

Play instantly in your browser via GitHub Pages (zero install), or run locally:

- **Browser (no install):** Open **[https://thesamuraisteve.github.io/aerofold/](https://thesamuraisteve.github.io/aerofold/)**
- **Run locally:**

```bash
git clone https://github.com/thesamuraisteve/aerofold.git
cd aerofold
npm install
npm run dev
```

<details>
<summary><strong>Installation Help &amp; Troubleshooting (Windows, PowerShell, <code>npm.cmd</code>)</strong></summary>

### Prerequisites
- **Node.js 18+** (includes `npm`) — download LTS from [nodejs.org](https://nodejs.org/)
- **Git** — download from [git-scm.com](https://git-scm.com/)

### If `npm` fails on Windows PowerShell
Windows PowerShell often blocks `npm.ps1` with:
> `npm.ps1 cannot be loaded because running scripts is disabled on this system.`

You have **three easy ways** to fix this:
1. **Use `npm.cmd` instead of `npm`** (fastest, no system changes):
   ```powershell
   npm.cmd install
   npm.cmd run build
   npm.cmd run dev
   ```
2. **Or run the commands in Command Prompt (`cmd`)** or Git Bash instead of PowerShell.
3. **Or allow local scripts for your user account** once in PowerShell, then use normal `npm`:
   ```powershell
   Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
   ```

### Other common issues
- **`node` or `npm` is not recognized:** Install Node.js LTS from [nodejs.org](https://nodejs.org/) and close/reopen your terminal so `PATH` refreshes.
- **`npm.cmd` still not found:** Add `C:\Program Files\nodejs\` to your Windows System `PATH` or run the Node.js installer's Repair option.
- **No Node.js installed?** You do not need Node.js to use AeroFold — just open the live link at [https://thesamuraisteve.github.io/aerofold/](https://thesamuraisteve.github.io/aerofold/) in any modern browser.

</details>

<details>
<summary><strong>Key Features</strong></summary>

- Modular Paper Jet Hangar with 6 wing geometries, 6 tail stabilizers, 6 nose cones, 6 weapon bays, paper stocks, decals, and live aerodynamics radar chart.
- Smooth **Mouse Flight** virtual instructor (sole unified flight mode with horizon-stabilized chase camera, independent per-axis keyboard pitch/roll/yaw overrides that never block each other, sensitivity slider, Invert Y toggle) plus a full **Customizable Keybinds** modal.
- Real-life modeled air-to-air missiles (**AIM-9X Sidewinder** Fox-2 IR, **AIM-120C AMRAAM** Fox-3 Active Radar BVR, and **AIM-7M Sparrow** Fox-1 SARH) with Boost/Sustain/Coast rocket phases, 3D Proportional Navigation guidance, Dynamic Launch Zone (DLZ) HUD, proximity fuzes, 3D cruciform missile bodies, and Flare + Chaff countermeasures.
- Toggleable 3D Chase Camera and First-Person Glass Cockpit HUD (`C`) featuring pitch ladder, bank arc, IAS/Mach tape, altitude/VSI tape, heading compass, and Air-to-Air PPI radar scope.
- Zero runtime dependencies, pure TypeScript + HTML5 Canvas + Web Audio synthesizer, with 42 unit tests.

</details>

<details>
<summary><strong>Flight Controls & Development Scripts</strong></summary>

| Control (Customizable via **⚙ Controls**) | Action |
| :--- | :--- |
| **Mouse** | Smooth Mouse Flight steering (always active) |
| **`W` `S` `A` `D`** | Independent pitch & roll overrides (never block other axes) |
| **`Q` / `E`** | Rudder yaw left / right |
| **`Shift` / `Ctrl`** | Throttle up (hold at 100% for WEP afterburner) / throttle down |
| **`Space` / Left Click** | Fire nose cannon (aim at yellow lead pip) |
| **`F` / Right Click** | Launch locked missile (`AIM-9X`, `AIM-120C`, or `AIM-7M`) |
| **`R`** | Cycle air-to-air missile rack (`AIM-9X` / `AIM-120C` / `AIM-7M`) |
| **`X`** | Deploy Flares + Radar Chaff countermeasures |
| **`C`** | Switch between 3D Chase Cam and DCS Glass Cockpit HUD |
| **`P`** | Pause sortie & open Controls customizer |

```bash
npm run build      # Compile TypeScript and bundle assets/app.js
npm test           # Run all 42 physics, missile PN, radar, and control tests
```

</details>

---

Built by **[Steve (@thesamuraisteve)](https://github.com/thesamuraisteve)** · Copyright (c) 2026 Steve (@thesamuraisteve) · Released under the [MIT License](LICENSE).

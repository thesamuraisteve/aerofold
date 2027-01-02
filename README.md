# AeroFold

Paper plane jet builder and War Thunder / DCS-style 3D web combat flight simulator.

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
- True 3D War Thunder / DCS-style combat flight engine with energy-maneuverability physics (speed bleed in climbs, dive acceleration, G-load induced drag, and stalls).
- Toggleable 3D Chase Camera and DCS Glass Cockpit HUD (`C`) featuring pitch ladder, bank arc, IAS/Mach tape, altitude/VSI tape, and heading compass.
- Air-to-Air PPI Radar scope, dynamic gun lead pip, AIM-9F infrared seeker lock tones, Fox-2 homing missiles (`F`), and hot countermeasure flares (`X`).
- Zero runtime dependencies, pure TypeScript + HTML5 Canvas + Web Audio synthesizer, with 33 unit tests.

</details>

<details>
<summary><strong>Flight Controls & Development Scripts</strong></summary>

| Control | Action |
| :--- | :--- |
| **Mouse / `W` `S` `A` `D`** | Pitch, roll, and instructor aim (toggle Stick vs Mouse-Aim with `V`) |
| **`Q` / `E`** | Rudder yaw left / right |
| **`Shift` / `Ctrl`** | Increase / decrease throttle (hold `Shift` at 100% for WEP afterburner) |
| **`Space` / Left Click** | Fire nose cannon (aim at yellow lead pip) |
| **`F` / Right Click** | Launch Fox-2 IR homing missile when seeker locks |
| **`X`** | Deploy countermeasure flares to spoof incoming missiles |
| **`C`** | Switch between 3D Chase Cam and DCS Cockpit HUD |
| **`P`** | Pause sortie |

```bash
npm run build      # Compile TypeScript and bundle assets/app.js
npm test           # Run all 33 physics, radar, and aerodynamics tests
```

</details>

---

Built by **[Steve (@thesamuraisteve)](https://github.com/thesamuraisteve)** · Copyright (c) 2026 Steve (@thesamuraisteve) · Released under the [MIT License](LICENSE).

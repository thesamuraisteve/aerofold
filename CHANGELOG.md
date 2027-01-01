# Changelog

All notable changes to **aerofold** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2025-01-01

### Added
- **Jet-Style Paper Plane Hangar & Builder** with 5 Wing Geometries, 4 Tails, 4 Noses, 4 Propulsion Boosters, 4 Weapon Pods, 5 Paper Stocks, 5 Squadron Decals, custom hex color pickers, and 4 flight-tested presets.
- **Aerodynamics Physics Engine** (`src/aerodynamics.ts`) computing normalized 5-axis ratings, radar chart geometry, flight profiles, and real flight/combat parameters.
- **Interactive 2.5D Origami Plane Renderer** (`src/renderer/planeRenderer.ts`) with dynamic banking foreshortening, specular spine highlights, valley crease shading, paper stock textures, decals, and afterburner slipstream ribbons.
- **Blueprint Share Codes (`AF1:...`)** with URL-safe Base64 JSON encoding/decoding, validation, and `localStorage` Hangar persistence.
- **60fps HTML5 Canvas Dogfight Arena** (`src/engine/arena.ts`, `src/engine/physics.ts`) with keyboard + mouse-aim flight controls, barrel-roll i-frames, wind gusts, swirling thermal updrafts, parallax clouds, pickups, combo multiplier, confetti explosions, and multi-phase Ace Boss Jets every 4th wave.
- **Web Audio API Procedural Sound Synth** (`src/audio.ts`) with persistent mute toggle.
- **Vitest Unit Test Suite** covering aerodynamics trade-offs, share-code serialization/validation, physics/collisions/thermals/AI/waves, and local storage persistence.
- **GitHub Actions CI & GitHub Pages** static deployment workflows.

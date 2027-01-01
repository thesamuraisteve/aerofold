# Contributing to aerofold

Thanks for your interest in contributing to **aerofold**! Whether you're adding a new origami wing geometry, tuning dogfight AI, or improving canvas rendering performance, we'd love your help.

## Development Workflow

1. Fork the repository and clone your fork:
   ```bash
   git clone https://github.com/<your-username>/aerofold.git
   cd aerofold
   npm install
   ```
2. Create a descriptive feature branch:
   ```bash
   git checkout -b feat/new-wing-fold
   ```
3. Run the dev server while iterating:
   ```bash
   npm run dev
   ```
4. Before opening a Pull Request, ensure all checks pass:
   ```bash
   npm run typecheck
   npm test
   npm run build
   ```

## Guidelines

- **Zero runtime dependencies**: Keep production browser code free of third-party runtime packages so `aerofold` stays fast, lightweight, and 100% static.
- **Strict TypeScript**: Avoid `any`; keep pure game math in `src/aerodynamics.ts` and `src/engine/physics.ts` so it remains unit-testable in Node/Vitest.
- **Unit tests**: Add or update tests in `tests/` whenever modifying aerodynamic stat formulas, blueprint serialization, collision math, or wave scaling.
- **Balanced trade-offs**: Every new modular plane part should introduce a genuine aerodynamic trade-off rather than strictly dominating existing parts.

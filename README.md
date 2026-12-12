# RackCraft Studio Pro

Pallet rack elevation, floor plan, 3D studio, safety checks, and BOM/quoting —
rebuilt as a plain Vite + React + TypeScript single-page app (ported from the
Grackstudio codebase, minus its server/auth/platform layers) and made
phone-friendly: bottom tab bar, specs bottom sheet, 44px touch targets,
safe-area insets, and an installable PWA manifest.

Live: https://brianracks.github.io/rackcraft-studio-pro/
The previous single-file version is preserved at
https://brianracks.github.io/rackcraft-studio-pro/legacy.html

## Develop

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # rack engine unit tests (node --test)
npm run typecheck  # tsc --noEmit
npm run build      # static build into dist/
npm run preview    # serve the production build locally
```

## How it works

- `src/components/rack/` — Studio shell (header, sidebar/specs sheet, tabs)
  and the Elevation / Floor Plan / 3D / BOM / Digitizer views. Heavy views
  are lazy-loaded per tab.
- `src/lib/rack/` — the rack engine: geometry, BOM, steel, part numbers,
  guard rail, building features, floor-plan drawing/import (DXF, PDF, photo
  OCR), projects, design history. Covered by the `*.test.ts` files beside it.
- `src/components/ui/` — button/input/modal/sheet primitives.
- State lives in a zustand store persisted to `localStorage`; saved projects
  and designs are local to the browser. There is no backend and no account.
- The spec digitizer runs on-device (Tesseract OCR + the rack-spec parser);
  scans never leave the phone/computer.

## Deploy (GitHub Pages)

Pushing to `main` runs `.github/workflows/deploy.yml`, which builds with
Vite (`base: "./"`, so asset URLs are relative and work under the
`/rackcraft-studio-pro/` project path) and publishes `dist/` via
`actions/deploy-pages`.

**One-time setup after the rebuild merges:** in the repo on GitHub, go to
**Settings → Pages → Build and deployment → Source** and switch it from
"Deploy from a branch" to **"GitHub Actions"**. Until that switch is flipped,
Pages keeps serving the old branch build. No other settings change is needed.

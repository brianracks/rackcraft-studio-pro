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
npm run test:e2e   # Playwright smoke tests (builds + previews on :4173)
```

The Playwright suite needs a Chromium build: `npx playwright install chromium`
(or point `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` at an existing one). CI
(`.github/workflows/ci.yml`) runs unit tests, typecheck, and the smoke suite on
every PR and push to `main`.

## Catalog & pricing

- `src/lib/rack/catalog-data.ts` is the single source of truth for Source 4's
  CBOS pallet-rack SKUs, purchase-list costs, and retail prices (accepted
  CBOS mapping, price date in `CATALOG_PRICE_DATE`).
- `src/lib/rack/catalog.ts` resolves dimensions → SKU and SKU → cost/retail.
  Part numbers default to the CBOS SKU, falling back to the legacy app pattern
  for sizes the catalog does not carry yet.
- BOM prices default to CBOS retail for the row's SKU. Typing a CBOS SKU into a
  part-number field reprices that row from the catalog; typing a price marks
  the row **Custom price** and scales it from steel weight. Manually typed part
  numbers are preserved when a frame/beam/deck size changes; auto numbers
  follow the size. Designs saved before the catalog migrate on load (untouched
  defaults move to catalog prices, hand-edited prices/part numbers are kept).
- Chain-link fence and gate lines are still placeholder estimates.

## How it works

- `src/components/rack/` — Studio shell (header, sidebar/specs sheet, tabs)
  and the Elevation / Floor Plan / 3D / BOM / Digitizer views. Heavy views
  are lazy-loaded per tab. Below 1280 px, secondary header actions (Save as,
  Import, PDF, Print) collapse into a More (⋯) menu.
- `src/lib/rack/` — the rack engine: geometry, BOM, steel, catalog, part
  numbers, guard rail, building features, floor-plan drawing/import (DXF, PDF,
  photo OCR), projects, design history. Covered by the `*.test.ts` files beside
  it; the Playwright smoke suite lives in `e2e/`.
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

# LMU Livery Design Tool

React/Vite livery design tool for Le Mans Ultimate.

## Local Development

```bash
npm install
npm run dev
```

## Checks

```bash
npm run lint
npm run typecheck
npm run build
```

## Car Templates

Each car needs three lossless-WebP assets in `public/lmutemplates/`, registered as one
entry in [src/lib/vehicles.js](src/lib/vehicles.js):

- `<asset>_UV.webp` — 4096², the guide overlay. Drawn at partial opacity in the editor
  and **never exported**.
- `TOP_<asset>.webp` — 4096², the class/series sticker sheet, on transparency. This
  **is** baked into the exported `.tga`.
- `MASK_<vehicleId>.webp` — 2048², white where the car's panels are. Confines the base
  colour to the body instead of flooding the surround. Its path is derived from `id`,
  so it is not listed per entry.

`id` is persisted to `saved_designs.vehicle_id` as free text with no foreign key, and
an unrecognised id silently falls back to the first vehicle — so **never rename an
existing id**.

### Generating templates from the official PSDs

Templates are extracted from the Studio 397 pack that ships with the game:

```
C:\Program Files (x86)\Steam\steamapps\common\Le Mans Ultimate\Support\LiveryTemplates
```

```bash
# inspect a PSD's layer tree without writing anything
node --max-old-space-size=8192 scripts/psd-inspect.mjs Template_LMP2_Oreca07_2025.psd

# extract one car
node --max-old-space-size=8192 scripts/psd-extract.mjs \
  --psd Template_LMP2_Oreca07_2025.psd --name Oreca07LMP2_2025_WEC --series WEC \
  --out public/lmutemplates

# extract everything listed in scripts/templates.manifest.mjs
node scripts/psd-batch.mjs public/lmutemplates

# ...or just one class / one car, when adding to an existing roster
node scripts/psd-batch.mjs public/lmutemplates GTE

# body-parts masks for every vehicle (includes the 10 hand-made GT3 cars)
node --max-old-space-size=28672 scripts/psd-masks.mjs

# takes the same optional filter, so adding a class need not re-derive every mask
node --max-old-space-size=28672 scripts/psd-masks.mjs public/lmutemplates GTE

# final step: PNG -> lossless WebP, ~55% smaller (74MB -> 34MB)
node scripts/webp-convert.mjs

# check what shipped, from the assets alone - no PSDs needed
npm run audit:assets
npm run test:silhouette
```

The extract/mask scripts write PNG; `webp-convert.mjs` converts and deletes the PNGs,
verifying every file pixel-for-pixel first and keeping the PNG if a check fails. Use
**lossless** only — measured on these assets, lossy WebP shifts hard-edged decals
against transparency by up to 255/255 (which would be baked into exported liveries),
and on the fine 1px UV mesh it is actually *larger* than the PNG.

The check ignores colour behind fully-transparent pixels, which libwebp discards:
that is ~29% of a sticker sheet, none of it visible, and compositing never reads it.
Alpha, and colour anywhere alpha > 0, must match exactly.

Conventions the extractor relies on (verified across the pack, not assumed):

- The UV/wireframe is always the **top-most** layer; its name varies (`UVW`,
  `Wireframe`, `Background`), so it is selected by position.
- `Base` / `Color Fill 1` is the backing colour and is re-rendered white.
- `Mask(Disable for export)` supplies the black surround around the UV islands — it
  belongs in the UV guide but not the sticker sheet. It is read only as a top-level
  masked layer: the Chevrolet Camaro ZL1 (IC) wraps it in a **group** of the same name,
  which is skipped as scaffolding, and its outline is reconstructed from the wireframe
  instead (65%, 0% stranded decals - no override needed).
- `Region` and `Levels *` are authoring scaffolding and are dropped.
- Series plates live under `Number Plates (Don't Move)`, usually shipped hidden;
  `--series WEC|ELMS|LM` picks which subtree to render.

The pack has **no single naming convention** — files disagree on what the base fill is
called (`Base` / `Base Colour` / `Color Fill 1` / a `Car` group), and one even
misspells the mask layer as `Maks(Disable for export)`. Matching is therefore done on
patterns, with genuine one-offs declared per file in
[scripts/templates.manifest.mjs](scripts/templates.manifest.mjs):

- `exclude: ['Car']` — drop a top-level group that would otherwise flood the sticker
  sheet (Ferrari 499P keeps its red paint there; Lamborghini SC63 and Ferrari 488 GTE
  each carry a stray flattened `… copy` of their whole sticker set). It also catches
  material layers sitting outside the groups `SHADING_RE` knows about, which is what
  every GTE file needed: the Porsche RSR's unnamed `Group 2` (a matte-plastic block),
  the Aston Vantage GTE's `Black`/`EXHAUST`, the Ferrari 488 GTE's `DETAILS`/`Skirt`.
  Left in, these bake solid blobs onto the user's livery in the exported `.tga`;
  excluded, GTE sticker-sheet coverage drops from 4.6–6.5% to 1.9–3.3%, matching the
  rest of the pack. Matching is on **top-level** layer names only.
- `silhouette: 'Car Stickers > Michelin > Michelin'` — name the layer carrying the body
  outline, for files with no `Mask(Disable for export)` plate. The extractor reads that
  layer's **mask** first and falls back to its **painted shape** when the mask is not
  the outline. Two files need this, each hiding it differently:

  | Car | Layer | Outline is its |
  |---|---|---|
  | Genesis GMR-001 | `Car Stickers > Michelin > Michelin` | mask (55%) |
  | Ligier JS P325 | `Numplate > Fill layer 1` | painted shape (51%) |

Verify a new override with `scripts/psd-probe-masks.mjs` (mask coverage for every
masked layer) — a body outline typically lands around 40–70%. If nothing shows up
there, the outline may be a fill layer's own pixels with its mask hiding them, as on
the Ligier; `scripts/psd-probe-ligier.mjs` shows how to dump both.

#### The silhouette is cross-checked against the wireframe

The body outline decides both what the guide paints white and what the mask lets you
colour, and a wrong one is nearly invisible: the guide just bakes black over the panels
it dropped, so it reads as a car with a sparse UV layout. The Aston Martin Valkyrie
shipped that way — `region > Region 1` was taken for its outline and is not one (the
`Region` group holds material selectors), so 58% of its texture, including panels the
car's own number plates sit on, came out black and unpaintable.

So the outline is now checked against the mesh before it is used. The wireframe is the
one layer whose meaning never varies between files and it is drawn on exactly the UV
islands, so closing its line work into solid shapes reconstructs the outline
independently (`silhouetteFromWire`). Given a file's authored outline, the extractor:

- **keeps it** when it covers the mesh — every sound template is within a few percent;
- **replaces it with the mesh shape** when it drops more than 15% of the mesh *and*
  sits entirely inside it, which is what a partial outline looks like;
- **keeps it and warns** when the two disagree some other way, since that is a
  different problem and swapping silently would bury it;
- **falls back to the mesh shape** when the file has no usable outline at all.

When it keeps an authored outline, it still adds back any mesh panel the outline left out
**entirely** (one that borders the surround, so not a hole the author cut into a panel),
provided the file's own `Region` material selectors mark it as bodywork. The Genesis
GMR-001's outline drops its roof scoop this way. Its cockpit glass and interior are mesh
too, but no selector covers them, so they are not added.

Do not reach for `silhouette` just because a layer's coverage looks plausible: a body
outline and its own surround both land in the same 40–70% band, so the number cannot
tell them apart. The Ferrari 488 GTE has no `Mask(Disable for export)` and calls that
plate `Color Fill 1`; at 43% it reads like an outline, but it is the surround, and
naming it puts the islands exactly where the car is not — whereupon the wireframe
multiplies into the black and the guide ships with no mesh at all. Left with no
override it reconstructs correctly from the mesh (63%), as the Valkyrie now does.

`npm run test:silhouette` checks both halves without a PSD: it reads the mesh back out
of the shipped guides and measures the reconstruction against those cars' authored
outlines (95–100% recovered, ≤8% over), then runs the decision above over hand-built
layer stacks.

`npm run audit:assets` checks what actually shipped, also without a PSD. It measures
the share of each car's official decals stranded away from its mask — a number plate is
positioned on a body panel, so ink far outside the islands means the outline lost the
panel under it. Sound templates sit at 0–6%; the Valkyrie sits at 37% and fails the
run, and the BMW M Hybrid V8 at 16% is worth a look.

Known limitations:

- Photoshop **layer effects** (drop shadows, strokes, glows) are not reproduced, since
  they are stored as metadata rather than pixels. The extractor prints a `warn` line
  naming every affected layer so they can be checked by eye.
- Material groups (`Carbon`, `Carbon Fibre`, `PARTS`, `plastic`) are dropped from both
  outputs; they vary wildly between files and Porsche 963's covers the whole canvas.

### Car parts

The Car Parts panel reads `public/carparts/<vehicleId>.json`, built from the template's
wireframe and the shipped guide by `scripts/car-parts.mjs`. Every vehicle needs one:

```bash
node --max-old-space-size=6000 scripts/car-parts.mjs aston_martin_gt3 --sheet /tmp/sheet
```

`--sheet` also writes a numbered picture and list of the pieces. Each car's names live in
`scripts/carparts/<vehicleId>.mjs` as a point inside the piece. The same file can split a
panel along a shut line (`cuts`), separate pieces that touch (`walls`), or mark a gap the
guide has painted over (`gaps`). Unnamed pieces go in Other.

### Default region maps

LMU reads `customskin_region.tga` next to `customskin.tga` and picks a material per
pixel from five exact colours: black `#000000` base paint, red `#FF0000` carbon, green
`#00FF00` option 1 (matte), blue `#0000FF` option 2 (satin/chrome), white `#FFFFFF`
stickers/plates. Each official PSD ships its default map as a hidden top-level `Region`
group (`Regions` in the Duqueine, ADESS, Vanwall and Glickenhaus files), which `scripts/psd-regions.mjs` turns into `REGION_<vehicleId>.png`:

```bash
# every car in the manifest plus the 2025 GT3 roster, one child process per PSD
node --max-old-space-size=12288 scripts/psd-regions.mjs public/lmutemplates
# one class / one car
node --max-old-space-size=12288 scripts/psd-regions.mjs public/lmutemplates GTE
# a PSD not in the manifest yet
node --max-old-space-size=12288 scripts/psd-regions.mjs public/lmutemplates \
  --psd Template_IC_CamaroZL1_2023.psd --id chevrolet_camaro_zl1_ic
node scripts/webp-convert.mjs
```

The group's children are solid-colour fill layers confined by masks (`Region 0`..`4`
in most files, named ones such as `Chrome` / `Car Wrap` / `Carbon Fibre` in others).
A child's colour is its **own fill**, never its index or name — `Region 2` is green on
the Oreca but blue on the Camaro, and the Mustang EVO's `Chrome` is green. So the
group is composited bottom→top onto black (layer alpha × mask × opacity, honouring
mask `defaultColor` and offsets) and every pixel is snapped to the nearest palette
colour. The script prints each car's colour mix, warns on a map that is >98% black,
and lists files with no `Region` group (nothing is written for those).

### Repairs without a PSD

`scripts/patch-sheets.mjs` fixes the defects that can be repaired exactly from the
shipped assets: the Ferrari 499P's doubled nose tag, the ADESS AD25's missing ELMS
plates, and the race numbers baked into the 499P, Porsche 963 and Peugeot 9X8 nose plates. It is idempotent, and it writes nothing until it has checked that every pixel
outside the repaired areas is unchanged. If you re-extract one of those cars from its
PSD, re-run the script; it should report `already clean`.

### Mirror axis

The two flanks of the car are unwrapped as a horizontal mirror pair, so the axis they
reflect about is recoverable from the mask alone — reflect it about every candidate row
and keep the row where it best lands on itself:

```bash
node scripts/mirror-axis.mjs            # axis + symmetry for every vehicle
node scripts/mirror-axis.mjs --decals   # cross-check against the official decal sheets
node scripts/mirror-axis.mjs --json     # machine-readable
```

Every car scores 0.66–0.94. The score is a symmetry measure, not a confidence: the
missing share is the genuinely one-sided geometry (driver's window, fuel filler, exhaust
exit) and the top-down bonnet islands, which mirror about their own local line. So the
axis is a default to mirror *layers* about, not a transform for a finished texture.

`--decals` re-derives the axis from `TOP_*.webp` instead, which is an independent signal
— those sheets carry the real WEC door and quarter plates, positioned on body panels. It
agrees with the mask on 28 of 29 cars to the exact pixel (the Alpine A424 is 1px out).
Keep `--size` at the 384 default: at 256 the search settles on a second local optimum for
the Lamborghini SC63 and Ferrari 499P, and `--decals` is what catches it.

## Supabase Setup

Run [supabase-schema.sql](supabase-schema.sql) in the Supabase SQL Editor before enabling saves/login in production.

Supabase Auth notes:

- Enable the Google provider in Supabase Auth if you want the existing "Sign in with Google" button to work.
- Add your local and production URLs to Supabase Auth redirect URLs.
- The current checkout/paywall flow is not connected to a payment provider yet.

## Coolify Deployment

Use Coolify's static site or Nixpacks flow for this repository.

- Install command: `npm ci`
- Build command: `npm run build`
- Publish directory: `dist`
- Node version: 20 or newer

Required environment variables:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key
```

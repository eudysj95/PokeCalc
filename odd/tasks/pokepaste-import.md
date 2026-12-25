# pokepaste-import

Import a team from a pokepaste (Showdown export text or pokepast.es link) into Equipos, and export a saved team back to paste text.
Branch: `feat/pokepaste-import`.

## Specs

- **S1** — The app can import a pokepaste to save a team quickly. User: "un usuario me preguntó que si él no podía importar un pokepaste desde la app para guardar su team rápidamente".
- **S2** — Importing by text or by link is optional at the user's choice. User: "que sea opcional si importarlo por texto o por link".
- **S3** — There is an export button. User: "y que además haya el botón de exportar".

## Tasks

- **T1** (S1, S2) Parser tolerance for real PokePaste/Showdown text — worker — `e6030db`
- **T2** (S2) pokepast.es link resolution with host allowlist and timeout — worker — `d0eacac`
- **T3** (S1, S2, S3) Teams UI: import modal (text or link) + export button + Spanish copy — worker — `9cf7ac8`, `e30fa7e`

## Log

- **L1** (user): "quiero hacer un nuevo feature a la app, un usuario me preguntó que si él no podía importar un pokepaste desde la app para guardar su team rápidamente, no se muy bien qué es un pokepaste, puedes investigar qué es y si es posible implementarlo en la app?"
- **L2** (user, scope answer): "que sea opcional si importarlo por texto o por link y que además haya el botón de exportar"
- **L3** (evidence, explorer): `src/import-export/parser.ts` already implements `parseSmogonPaste`/`parseMultiPaste` for `Species @ Item` / `Ability:` / `Level:` / `EVs:` / `IVs:` / `Nature` / `- Move` plus PokeMMO `★` star moves; `src/import-export/generator.ts` generates the same format (`generateSmogonPaste`). `src/storage/teams.ts` exposes `createTeam` + `saveTeamMember(teamId, slot, {pokemon, moves})` for slots 1..6 with no schema change. Import/export is not wired to any UI; `app/(tabs)/settings.tsx` rows are placeholders. No `expo-clipboard`, `expo-document-picker`, `expo-file-system`; `expo-linking` present; `app.json` scheme `pokecalc`. Teams tab: `app/(tabs)/teams.tsx` list, `src/components/teams/TeamDetail.tsx` slots, Spanish strings in `src/i18n/es.ts` (`UI`).
- **L4** (decision, design):
  - Entry point: an "Importar" button on the Equipos tab (`app/(tabs)/teams.tsx`) opening a modal with one multiline field that accepts either paste text or a `pokepast.es` link (detected automatically), plus an optional team name (default `Mi equipo` when empty).
  - Link import: only `https://pokepast.es/<id>` (optional `www.`, optional `/raw`, optional trailing slash) is fetched, via `https://pokepast.es/<id>/raw`; other hosts are rejected before any network call; abort after 10s; clear Spanish error messages. No new npm dependencies.
  - Import: split with `parseMultiPaste`, save up to 6 resolved members (species found) into a newly created team; show per-block errors from the parser; when no block resolves to a species, save nothing and report the error. Moves unresolved are reported but the member is still saved with the resolved moves.
  - Export: "Exportar" button in `TeamDetail` builds the paste with `generateSmogonPaste` per occupied slot joined by a blank line; opens the system share sheet (React Native `Share`) and shows the text selectable in the modal.
  - Parser tolerance for real PokePaste output: `Nickname (Species) @ Item`, gender markers `(M)`/`(F)`, ignored metadata lines `Tera Type:`, `Shiny:`, `Happiness:`, `Gigantamax:`, `Dynamax Level:`, ignored non-move lines, absent EV/IV lines, `Level: 100` omitted. Existing parse behavior for the documented format must stay (regression tests in `import-export.test.ts`).
  - Risk: item 3 — `parser.ts` is shared code with existing behavior (`import-export.test.ts`). Independent verification required.
- **L5** (verification, item 3): independent verifier met S1, S2, S3; `npx jest` 18 suites / 303 tests passed and `npx tsc --noEmit` clean; no blocking findings. One non-blocking advisory fixed: bare `pokepast.es/<id>` (no scheme) is now accepted as an https link, and `//pokepast.es/<id>` is rejected as an invalid link instead of being parsed as paste text.
- **L6** (native review): lineage `review-173b16135aeef040` (lenses risk, resilience, reliability) approved over `main..feat/pokepaste-import`; acknowledgement burned. Non-blocking advisory findings only (R3-001..R3-005, R4-import-failure-containment); follow-ups, not a reason to re-review this candidate. No push, no APK build. Slice boundaries for delivery: T1 `e6030db` (137 lines), T2 `d0eacac` (323), T3 `9cf7ac8` (376) + UI `e30fa7e` (338), docs `1f2ed0b`; total ~1186 authored lines on `feat/pokepaste-import`, so publishing should pick a delivery shape (single PR or chained slices).

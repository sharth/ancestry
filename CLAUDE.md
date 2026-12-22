# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```sh
npm start              # ng serve (development config), dev server with HMR
npm run build           # ng build (production)
npm run watch           # ng build --watch (development config)
npm test                # ng test --no-watch --no-progress (vitest, runs in a real browser)
npm run lint             # oxlint --fix src && eslint --fix src
```

Requires Node `^22.22.3 || ^24.15.0 || >=26.0.0` (see `@angular/core`'s `engines` field) — a slightly older
Node 22.x will fail with a version-check error before the CLI does anything.

`npm start`, `npm run build` and `npm test` first run `npm ls --depth=0`, which fails if `node_modules` no
longer matches `package.json` (e.g. after pulling a dependency bump). Run `npm ci` when that happens; stale
packages otherwise produce confusing failures in code that relies on the newer version.

Linting is split: oxlint (`.oxlintrc.json`, type-aware via `oxlint-tsgolint`, with `angular-eslint` and
`testing-library` loaded as JS plugins) checks all TypeScript, and ESLint (`eslint.config.js`) only checks
Angular templates (`.html` files and inline `template:` strings), which oxlint can't parse yet. Silence a
TypeScript rule with `// oxlint-disable-next-line <rule>`.

### Running a single test / filtering

```sh
ng test --include "src/app/individual/individual.component.spec.ts"
ng test --filter "IndividualComponent"
```

### Sandboxed environments without `chrome-headless-shell`

The test suite runs in Browser Mode (`@vitest/browser-playwright`), which by default launches the
`chrome-headless-shell` Playwright variant. Some sandboxes only have a plain `chromium` binary
pre-installed. If `npm test` fails with `Executable doesn't exist at .../chromium_headless_shell-*`,
point it at the installed binary instead of downloading anything:

```sh
CHROME_BIN=/opt/pw-browsers/chromium npm test
```

`@angular/build`'s vitest runner reads `CHROME_BIN` directly (`browser-provider.js`) and swaps it into
the `chromium`/`chrome` instance's `launchOptions.executablePath` — no `vitest.config.ts` changes needed.
If results look stale after this, clear `node_modules/.vite .angular/cache .vitest .vitest-attachments`
first.

## Architecture

This is an Angular 22 (zoneless, standalone components) single-page app for browsing and editing GEDCOM
genealogy files, entirely client-side — there is no backend. It's built from three layers:

### 1. GEDCOM parsing (`src/gedcom/`)

`gedcomRecord.ts` parses raw GEDCOM text into a generic `level`/`tag`/`value` tree (`GedcomRecord`), with
no knowledge of what any tag means. Every other file in this directory is one GEDCOM entity (individual,
family, source, source citation, multimedia, repository, name, sex, fact/event, etc.) and follows the same
triad:

- `newGedcomX(fields)` — construct with defaults
- `parseGedcomX(record: GedcomRecord): GedcomX` — validate and convert from the generic tree
- `serializeGedcomX(x: GedcomX): GedcomRecord` — convert back

Parsers are intentionally strict: unexpected child tags call `reportUnparsedRecord`
(`src/util/record-unparsed-records.ts`) rather than silently ignoring or guessing. A record doesn't know
where it sits in the file, so `warnUnparsedRecords` (called at the end of `parseGedcomDatabase`) walks the
file afterwards and warns once per dotted tag path (e.g. `INDI.BIRT._FOO`).

**Only parse/emit tags that are actually in the spec.** `specifications/gedcom-5.5.1.html` and
`specifications/gedcom-7.0.18.html` are the local copies of record of what each GEDCOM record type may
contain. Don't add a field to a `GedcomX` interface (or a tag to its parse/serialize switch) unless that
tag appears under that record in one of those files — e.g. `REPOSITORY_RECORD` in 5.5.1 only defines
`NAME`, `ADDRESS_STRUCTURE`, `NOTE_STRUCTURE`, `REFN`, and `RIN`, so a repository has no `WWW`/URL field
to add. A tag genuinely outside the spec, or one the parser hasn't been taught yet, belongs in
`unknownRecords` (round-tripped untouched) rather than a new typed field.

`gedcomDatabase.ts` is the top-level entity, indexing individuals/families/sources/repositories/multimedia
by xref. Saving an edit doesn't re-serialize the whole file: `compareGedcomDatabase` diffs the
originally-parsed records against the edited in-memory `GedcomDatabase` by `tag xref value` hash, so
records the app doesn't understand (and therefore can't have parsed into typed fields) round-trip
unchanged. `gedcomFactMetadata.ts` holds per-tag metadata (human-readable descriptions, whether a value is
mandatory) used by facts/events across individuals and families.

### 2. Data loading (`src/database/ancestry.service.ts`)

There's no upload step — `AncestryService` stores a `FileSystemFileHandle`/`FileSystemDirectoryHandle`
(File System Access API) for the GEDCOM file and multimedia directory in IndexedDB via Dexie, and re-reads
the live file from disk through an Angular `rxResource()` driven by a Dexie `liveQuery` on that metadata
row, so it reloads whenever the stored data source changes. `ancestryDatabaseGuard` is a `canActivate`
guard on every data-bearing route; it waits for the resource to settle and redirects to `/settings` if no
GEDCOM file is loaded yet.

### 3. Routing and components (`src/app/`)

Routes are configured with `withComponentInputBinding()` and `withRouterResources()` (`app.config.ts`), so
route params (`xref`) and route resources bind directly to matching `input.required<...>()` properties.
Every data-bearing top-level route declares `resources: gedcomResources` (child routes inherit their
parent's resources, so tab routes don't repeat it), which binds
`AncestryService.gedcomResource` to the page's `gedcom` input (the loaded file: handles, records and the
parsed `gedcomDatabase`); pages derive `ancestryDatabase = computed(() => this.gedcom().gedcomDatabase)`.
The router keeps that input in step with the resource, so after a save the page sees the reloaded file in
the same render as the service does, with no reload navigation. Specs build the input with
`newGedcomResourceValue({ gedcomDatabase })`.

Detail pages for individuals and families both follow the same shape: a parent component renders the
identity info that's always visible (name, members, etc.) plus a Bootstrap `nav-tabs` bar and a
`<router-outlet>`, and each tab (Facts, Ancestors, Sources, Gedcom) is a separate routed child component
reading the same `gedcom`/`xref` inputs, which are consumed reactively (via `computed()`), so
Angular's default route reuse strategy keeps working correctly across navigations, including between these
tabs.

UI is plain Bootstrap (classes + `bootstrap-icons`), not a component library — there's no Angular Material
or similar; use `<table class="table table-striped">`, `btn`/`card`/`container` classes, etc. to match the
rest of the app.

### Testing

Specs use `@testing-library/angular/zoneless` (`render()`) with `@angular/core`'s zoneless testing bindings
(`inputBinding`), not TestBed directly. Tests genuinely run in a browser (Playwright), so router tests can
use a real `provideRouter(...)` + `withComponentInputBinding()` and navigate with an injected `Router`,
rather than needing a router testing double.

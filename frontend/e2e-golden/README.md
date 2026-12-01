# Golden (screenshot) UI tests

Each test opens a page with a **fully mocked API** (`fixtures.ts`), takes a screenshot and compares it with the
saved image in `__screenshots__/`. No backend, database or login is needed, and the dev stack is never touched.

Frozen for stable pictures: clock (2026-10-15 10:00), timezone `Asia/Bangkok`, locale `en-US`, animations,
text caret, and fonts (Google Fonts is blocked, so the system font is used). Each shot runs at desktop
(1440×900) and phone (390×844). Phone pages use the collapsed sidebar; the sidebar tests show both states.

## Run

```
cd frontend
npm run golden            # build the app, compare every page with its golden image
npm run golden:update     # re-generate all golden images (after an intended UI change)
```

The first run builds the app (about 10 s). Changed one page only? `npm run golden:update -- -g "System Config"`.

## Read a failure

```
npx playwright show-report playwright-report-golden
```

Open the failed test and pick **Image mismatch**. It shows *Expected* (the golden), *Actual* (now) and *Diff*
(changed pixels in red), with a slider to compare. If the change is intended, run `npm run golden:update`
and commit the new images in `__screenshots__/`. A difference under 1 % of the pixels is tolerated.

## Goldens belong to one OS

Fonts render differently on Windows, macOS and Linux, so the file name ends in the platform
(`...-win32.png`, `...-linux.png`). Generate and check on the same OS. For Linux images that match CI, use the
Playwright container (run from the `frontend` folder; add `-v` and `npm ci` as needed):

```
docker run --rm -v "$PWD":/work -w /work --ipc=host mcr.microsoft.com/playwright:v1.64.0-noble \
  sh -c "npm ci && npm run golden:update"
```

(On Windows PowerShell use `${PWD}` instead of `$PWD`; the container's `node_modules` replaces the host's, so
run `npm ci` again on the host afterwards.) Then check with the same image by replacing `golden:update` with `golden`.

## Add a golden

Add a test to `golden.spec.ts`: `const missed = await open(page, scenario, url)`, wait for something visible,
then `await shot(page, 'my-name', missed)`. If the page calls an API that has no fixture, `shot` fails and lists
the missing request: add it to `fixtures.ts`.

## Component goldens (one image per component state)

`npm run golden:components` (or `npm run golden` for pages + components; `npm run golden:pages` for pages only).
`npm run golden:update` re-writes every baseline. Images: `__screenshots__/components/<Component>/<state>[-phone]-<platform>.png`.

How it works: `gallery/gallery.tsx` is a golden-only page (built by `vite.gallery.config.ts`, never part of the app build).
`?c=<Component>&s=<state>` renders one state inside the app providers; the API is mocked by `fixtures.ts` plus a few extras in `components.spec.ts`.
`cases.ts` lists every image to take.

Add a component: add its `.tsx` file name to `REGISTRY` in `gallery/gallery.tsx` (one render function per state) and one line per state in `cases.ts`.
The last test (`every component file has a golden case`) fails when a component file has no case.
Add a state: one more render function in `REGISTRY` plus one more entry in `cases.ts`.
Case options: `shot` (`dialog`, `page`, or a CSS selector; default is the padded stage), `w`/`h` (stage size), `end` (popover opens upwards),
`phone` (also a 390 px image), `act` (click/hover/pick a file first), `spin` (a spinner is expected).

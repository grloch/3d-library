# Roadmap

What works today, what comes next and what to know before changing the code. The order inside each section is a suggestion, not a commitment.

## Done (1.0)

- [x] Choose one or more folders; projects, versions and downloaded packages are recognized
- [x] The list updates by itself when files change on disk
- [x] 3D viewer for STL and 3MF, with separate parts (exploded view)
- [x] Tags per file, kept when the file is renamed or moved
- [x] Search by name, file, description and tag, with tag filters
- [x] Sort by name, date or size (1.0.3)
- [x] Open a file in the slicer (1.0.3)
- [x] Export and import tags, for backup or a second computer (1.0.3)
- [x] One card per project, with its latest version (1.0.4)
- [x] Assembly guides in Markdown, with the parts moving into place in 3D (1.0.4)
- [x] English, Portuguese and Spanish, following the computer's language
- [x] Installers for Windows and Linux, built by CI
- [x] Automatic updates: close, update and open again (tried from 1.0.4 to 1.1.0)

## Done (1.1)

- [x] Full window width, cards of the same size, icons instead of rows of buttons
- [x] Menu that collapses, folders inside folders, search inside the tags, and a Settings window
- [x] Descriptions of projects, versions and folders edited in the app
- [x] Add files, folders, zips and links, several at once, copying or cutting
- [x] Move projects between folders
- [x] Turn files or a folder into the next version of a project
- [x] Link to the original project, with modified versions marked as remix
- [x] Tag window, slideshow of the parts, manual button, and the view back to the start when the part changes
- [x] Help for first-time users, in the three languages

## Done (1.2)

- [x] Labels for versions, created in Settings, with remix chosen by hand when editing the version
- [x] Print queue, by hand: a list to order by dragging
- [x] Button to clear the filters, and a spinner while a tag is saved
- [x] Look for updates when going back to the window, and a button for it in Settings

## Done (after 1.2)

- [x] Print plates: the parts of a 3MF on the bed, all plates or one at a time
- [x] Palettes: the colors of each filament brand and line, printed as a fan of samples
- [x] Colors out of stock, listed by brand and line
- [x] Material, print settings and notes for each palette
- [x] App title in the window bar, and a menu in layers: Models, Palettes and Settings

## Now: confirm 1.0 on Windows

1.0.2 is the first published version: the releases of the two tags before it stopped on a failing test. The app opens and shows, tags and watches models on Windows. These still need a check:


- [ ] Folder picker with several folders selected
- [ ] **Open folder** and opening PDF and HTML files
- [ ] Install from `3D-Library-Setup-x.y.z.exe`
- [ ] `start.bat` and `dev.bat`

## Next

### Tags
- [ ] Tag several files at once
- [ ] Rename and merge tags

### Assembly
- [ ] Click a part to see its number, to make writing guides easier

### Browsing
- [ ] Favorites
- [ ] Choose which folder names are skipped (today `temp`, `tmp` and `node_modules` are fixed)

### Files
- [ ] Edit status and notes in the app too
- [ ] Accept `project.json` with English keys as well as `projeto.json`
- [ ] Find identical copies. Compare size first, then the whole file: the quick fingerprint only reads both ends

### Upkeep
- [ ] Delete cover pictures of files that changed or no longer exist
- [ ] Separate parts faster in models with hundreds of parts (500 parts take several seconds)
- [ ] Tests for the screen

## Later

- [ ] OBJ files
- [ ] STEP files (needs a CAD engine, much larger than the rest of the app)
- [ ] Show the colors stored in 3MF files
- [ ] Measure distances in the viewer
- [ ] Code signing. Edge and Windows SmartScreen warn about each new installer because it is unsigned and rarely downloaded; no virus was found. The warning may take a while to go away even after signing
  - [ ] Apply to the [SignPath Foundation](https://signpath.org), free for open source (needs the repository owner)
  - [ ] Once approved, sign the Windows installer in the release workflow
  - [ ] Check that automatic updates still work from an unsigned version to a signed one
- [ ] macOS (automatic updates there require a signed app)

## Known limits

- Very large models are read whole into memory, and covers are drawn one at a time.
- Tags follow a file by its content and by its last known place. If a file is both edited and moved between two readings, its tags are not found again. While the app is open, it reads the folders after each change.
- Folders are read up to 10 levels deep.
- Two files with the same content share the same tags, until one is edited.

## Principles

- **Only change the user's folders when asked.** Adding, moving, renaming and editing descriptions happen only through an explicit action, never overwrite a file and never delete one. Tags, settings and covers live in the app's own data folder.
- **Never start a print.** Opening a slicer is fine; sending a job to a printer is not something the app does by itself.
- **Work offline.** The only network access is the update check and a link the user pastes.
- **Respect the sites.** MakerWorld, Printables and Thingiverse ask for a sign-in or block programs. The app opens the page and takes the file from Downloads, and does not work around that.

## Notes for contributors

| Topic | Where |
|---|---|
| How folders become projects | `src/main/varredura.ts` |
| Adding, moving and editing projects | `src/main/organizar.ts` |
| Names suggested from files and links | `src/shared/nomes.ts` |
| Settings, and how tags follow files | `src/main/dados.ts` |
| Folder watching, window and requests from the screen | `src/main/index.ts` |
| Automatic updates | `src/main/atualizacao.ts` |
| What the screen may ask the system | `Api` in `src/shared/tipos.ts` |
| Reading STL and 3MF | `src/renderer/src/modelo/ler.ts` |
| Preparing a model to be drawn | `src/renderer/src/modelo/montar.ts` |
| Exploded view | `src/renderer/src/modelo/explodir.ts` |
| Print plates of a 3MF | `src/renderer/src/modelo/mesas.ts` |
| Filament samples: filling the mold | `src/main/amostra.ts` |
| Texts turned into 3D letters | `src/main/letras.ts` |
| The mold itself, and how to update it | `modelos/` |
| Drawing (plain WebGL, no 3D library) | `src/renderer/src/modelo/visor.ts` |
| Assembly guides and their steps | `src/renderer/src/guia/` |
| Search and filters | `src/renderer/src/filtros.ts` |

- Names and comments in the code are in Portuguese. User-facing text goes in `src/shared/idiomas/`, in all three languages; a missing text is a type error.
- Every path that comes from the screen must pass through `permitido()` in `src/main/index.ts`, which rejects anything outside the chosen folders.
- What the main process imports from npm must be in `dependencies`. Bundled into it, `fflate` stopped the app from opening, and the tests do not see that.
- Models are read in workers, so the screen does not freeze. Covers have their own, so they do not delay the model you open.
- To run with a separate data folder, set `LIBRARY_3D_DADOS`.
- The release tag must match `version` in `package.json`, or the release stops.
- The CI workflow tests and builds the installers on Windows and Linux on every push to `main`. Wait for it to pass before creating a tag.

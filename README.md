# 3D Library

A desktop app to browse your 3D printing files. Pick one or more folders and it finds the STL and 3MF files, groups them into projects, recognizes versions and shows everything in 3D.

Nothing in your folders changes unless you ask. The app can add, move and describe projects, but it never overwrites a file and never deletes a project.

## Install

Download the latest file from [Releases](https://github.com/grloch/3d-library/releases):

- **Windows:** `3D-Library-Setup-x.y.z.exe`. It installs and opens, without asking for an administrator.
- **Linux:** `3D-Library-x.y.z.AppImage`. Make it executable and run it.

The installer is not code signed, so Windows SmartScreen may warn about an unknown publisher the first time.

### Updates

The app looks for a new version when it opens, when you go back to its window and every 4 hours, and downloads it in the background. When it is ready, click **Restart and update**: the app closes, updates and opens again. If you don't click, the update is installed when you close the app. **Settings** has a button to check right away.

## Using it

### Choose folders

Click **Add folders** and select one or more (use Ctrl or Shift to select several). They are remembered for next time. To add or remove folders later, open **Settings**. Removing a folder from the list leaves its files alone.

While the app is open, anything you create, replace, rename or delete in those folders shows up by itself.

### How folders are understood

| What is in the folder | What you see |
|---|---|
| Loose STL or 3MF files | One project named after the folder |
| Version folders: `v1`, `v02-new`, `rev 3` | One project with those versions. A few other folders, such as `extras`, may sit next to them |
| Models inside `files`, `stl`, `models` or similar | One project, as in downloaded packages |
| Other folders with models | Other projects |

A `montagem`, `assembly` or `montaje` folder inside a version holds the guide's pictures and the assembled model. It is not listed with the other files.

The menu on the left has three parts: **Models**, **Palettes** and **Settings**. They start closed, with all your models on the screen, and opening one closes the other. **Models** lists your folders. Click one to see only what is in it. Click the pencil to give it a name and a description, which are used only inside the app. Hidden folders and folders named `temp`, `tmp` or `node_modules` are skipped.

### View in 3D

Each project has one card, with its latest version: the one with the highest number. Click the picture to open it. The other versions are at the top of the window.

- **Rotate:** drag.
- **Zoom:** mouse wheel.
- **Move:** Shift and drag.
- **Reset:** double-click.
- **Separate parts:** the slider appears when the file has more than one part to separate.
- **Plates:** when the version has a 3MF, **Plates** at the top shows the print plates with the parts on them. Click a number to look at one plate and see which parts are on it.

The plates and the bed size are the ones saved by Bambu Studio or OrcaSlicer. If the file does not list its plates, they are worked out from where the parts are, on a 256 × 256 mm bed. STL files do not say where each part goes, so they have no plates.

Click another STL or 3MF in the list to switch models. The view goes back to the start each time. The play button goes through all the parts and versions by itself.

Markdown files (`.md`) open next to the model. PDF, HTML, text and image files open in their default app. A PDF with `manual` in its name gets a **Manual** button, even when it is in an earlier version.

The icon next to an STL or 3MF opens it in your slicer: the file opens in your computer's default app for that type of file. If the wrong app opens, set your slicer as the default for STL and 3MF. Nothing is printed.

### Add models

Click **Add models**, or drag files into the window. There are three steps:

1. **Choose** STL, 3MF or zip files, or whole folders. You can add several at once.
2. **Name** each one. A clean name is suggested from the file name. A description and a link are optional.
3. **Save**: pick the folder, and whether to copy the files or cut them from where they are.

You can also paste a link. If it points straight to an STL, 3MF or zip, the app downloads it. For pages such as MakerWorld, the page opens in your browser: download the file there, and it shows up in the list as soon as it reaches your Downloads folder. These sites ask you to sign in, so the app does not download from them by itself.

Each item becomes a project with a `v01-original` folder. If there is already a folder with that name, the new one gets a number.

### Add a version

Open a project and click the **+** next to its versions, or drag files into its window. What you choose, one or more files or a folder, becomes the next version: after `v02` comes `v03`. Write what changed and it goes into the folder name, as in `v03-taller-base`. The new version can be marked as current, and the one that was current becomes old.

This also works in a project that has no version folders yet. Its files stay where they are and count as the original.

### Edit and move

Open a project and double-click its name, the description on the left or the version description on the right. Enter saves and Esc cancels.

**Move to another folder** takes the whole project, with every version. If the destination already has a folder with the same name, nothing is moved.

### Downloaded projects, remixes and labels

A project with a link to the original shows a link icon on its card.

To mark a version as **Remix**, click the pencil next to its number. The same window has its description, its status and your own labels, such as *Not working*. Create labels and pick their colors in **Settings**.

### Print queue

Click the printer icon on a card, or drag the card to the bottom of the window. The queue shows each piece with its picture, name and version. Drag to change the order, and click the × when a piece is done. It is only a list: nothing is sent to the printer.

### Assembly guides

A file named `montagem.md`, `assembly.md` or `montaje.md` in a version folder adds a **How to assemble** button. The guide opens next to the 3D model, and in each step the parts move into place. What you check off is remembered, and the file is not changed.

A step is a third-level heading with a number. A comment, invisible in other Markdown readers, says what the model shows:

```markdown
### 1. Place the blade

<!-- 3d: 1 3:+z -->

- Hold it by the back edge.
```

| Comment | What you see |
|---|---|
| `3d: 1 3:+z` | Part 1 in place and part 3 arriving from above. The side is `+x`, `-x`, `+y`, `-y`, `+z` or `-z`, in the model's own axes |
| `3d: tudo` or `3d: all` | The whole model |
| `3d: separado` or `3d: apart` | The parts separated |

Parts are numbered in the order they appear in the file. The model is the STL or 3MF with `montado` or `assembled` in its name, or the first one if there is none. Pictures use paths relative to the guide.

### Palettes and filament samples

Click **Palettes** in the menu to keep the colors of each filament brand and line. Paste a list separated by commas to add several colors at once. The app guesses each color from its name, and you can change it. Everything is saved as you type, in the app's own data folder.

Open a palette to print it as a fan of samples: two covers with the brand and line, and one tag per color, with the SKU on the back if you typed one. The colors start selected: click any of them to leave it out, then click the printer icon to open it in the slicer.

- Common brands and materials (PLA, PETG and others) are built in: click the field and type to search. Add others in **Settings**. The material is guessed from the line, and the tag shows both.
- Keep nozzle and bed temperatures, drying, speed, bed preparation and free notes with each palette. They show when you open it and are not printed.
- Each color has a finish (silk, stone, wood, transparent, galaxy and others), guessed from the names and shown on screen only.
- Let the plate cool down before you remove the printed parts: they have thin areas.
- Click the cart on a color when you run out of it. **Out of stock**, in the menu, lists all of them by brand and line.
- The menu searches by brand, material, line, color, SKU or finish (such as `silk`). The button next to the search chooses where to look. You can also show one brand or line at a time.
- To print several lines in one file, check them and use the printer at the top. Lines of the same material share plates; PLA and PETG never do.
- When you click the printer, the app asks if you want the colors, the covers or both.
- The app keeps one sample file and replaces it each time. To keep changes made in the slicer, save them under another name.
- Each plate has up to four tags, one per AMS lite slot, printed one at a time. Choose the filament of each tag in the slicer.
- The file is a Bambu Studio project for the A1, and the texts can still be edited there.

### Tags

With a model open, click the label icon. Click a tag to add or remove it, or type a new one and press Enter. Separate several tags with commas.

A tag belongs to the file and stays with it if you rename, move or edit it. Identical copies of a file share the same tags until one of them is edited.

To back up your tags or take them to another computer, use **Export** and **Import** in **Settings**. Importing adds to the tags you already have. The files are found by their content, so names and folders may differ.

### Search

Search covers names, files, descriptions and tags, and ignores accents and case.

- `vinyl led`: must have both words.
- `#gift`: looks only at tags.
- Click a tag to filter by it. With several selected, a file must have all of them.

### Sort

Sort by name, newest or largest under **Models** in the menu. The choice is remembered.

### Language

The app follows your computer's language: English, Portuguese or Spanish. Any other language falls back to English. You can change it in **Settings**.

### The projeto.json file

Names, descriptions and links are saved in a `projeto.json` file in the project folder. You can also write it by hand. The app keeps anything in it that it does not know, and does not touch a file that has an error:

```json
{
  "nome": "Headphone stand",
  "descricao": "Clips to the side of the desk.",
  "nota": "PLA, 4 walls.",
  "link": "https://example.com/original",
  "versoes": {
    "v01": { "estado": "Antiga", "resumo": "First try." },
    "v02": { "estado": "Atual", "resumo": "Wider hook.", "remix": true, "marcas": ["Not working"] }
  }
}
```

The statuses `Original`, `Atual` (current) and `Antiga` (old) are translated. Any other text is shown as written.

Folder names and descriptions are saved in a `pasta.json` file in that folder.

### Where your data is

Chosen folders, language, tags and cover pictures are stored in `%APPDATA%\3D Library` on Windows and `~/.config/3D Library` on Linux.

## Development

Electron, React and TypeScript, built with electron-vite. You need [Node.js](https://nodejs.org) 22.12 or newer. Yarn is included in the project.

On Windows, double-click `dev.bat`. It installs the dependencies the first time and starts development mode. From a terminal:

```powershell
corepack enable
yarn install
yarn dev
```

While `yarn dev` is running, just save the file:

| You edit | What happens |
|---|---|
| `src/renderer` (screen) | Updates in place |
| `src/preload` | The screen reloads |
| `src/main` (Electron) | The app closes and opens again |
| `src/shared` | Any of the above, depending on who uses it |

| Command | What it does |
|---|---|
| `yarn dev` | Development mode |
| `yarn start` | Builds and opens the app (same as `start.bat`) |
| `yarn test` | Runs the tests |
| `yarn tipos` | Checks types |
| `yarn installer` | Creates the installer for your system in `dist/` |

```
src/main/       window, folder scan, adding and moving, tags, settings and updates
src/preload/    safe bridge between the screen and the system
src/renderer/   React screen and 3D viewer
src/shared/     types, tags and the texts in three languages
testes/         tests
build/          app icon
```

See [ROADMAP.md](ROADMAP.md) for what is planned and for notes on how the code is organized.

To add a language, copy `src/shared/idiomas/en.ts`, translate it and register it in `src/shared/idiomas/index.ts`.

### Publish a new version

1. Change `version` in `package.json`, for example to `1.2.1`.
2. Commit, then create and push the tag:

```powershell
git commit -am "Version 1.2.1"
git tag v1.2.1
git push origin main v1.2.1
```

GitHub Actions builds the installers and publishes the release. Installed copies pick it up by themselves.

The update address is in `electron-builder.yml`. That repository must be public, because installed copies download from it without signing in.

## License

[MIT](LICENSE)

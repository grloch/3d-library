# Files that ship with the app

## amostra-filamento.3mf

The mold for the filament sample fan, a Bambu Studio project. The **Palettes** screen fills it in. To change the shape, the positions, the filament profiles or the print settings, replace this file. No code changes are needed while these rules hold:

- The text parts are found by name. Keep these words in them: `BRAND` and `LINE` on the cover, `Color name`, `Material` and `SKU` on the sample. The old Portuguese names (`MARCA`, `LINHA`, `Nome da cor`) still work.
- The first sample is the one that gets copied. The other samples on the same plate only give the position and the filament slot.
- Every object without a `Color name` part is a cover.
- Each text starts at the font size in the file and shrinks to fit. The room for each one is `LARGURA`, in `src/main/amostra.ts`. Change it if the parts get longer or shorter.

This repository is public. Before replacing the file, clear the `DesignerUserId` in `3D/3dmodel.model`, which is the author's Bambu account number. The tests fail if it is there.

## open-sans-latin-600-normal.woff

Used for the texts when the computer does not have Segoe UI Semibold, which comes with Windows. License in `open-sans-LICENSE.txt`.

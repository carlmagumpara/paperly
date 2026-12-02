# Paperly — Browser PDF Editor

A responsive PDF editor built with React, Vite, Tailwind CSS, `pdfjs-dist` and `pdf-lib`. Documents are read, edited and exported entirely in the browser — no account, upload, backend or database.

## Run locally

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
npm run preview
```

## What works

- **Open** PDFs by file picker or drag and drop (up to 60 MB), including password-protected files for viewing.
- **View** multipage documents with on-demand canvas rendering, thumbnails, continuous scroll, zoom, fit-to-width and text search.
- **Annotate**: text boxes, rectangles, ellipses, lines, freehand drawing, highlights, underlines, strikethroughs, sticky notes, signatures, images, stamps and dates.
- **Edit overlays**: select, move, resize, retype and delete additions; style font, size, weight, colour, alignment, fill, stroke, opacity and stroke width.
- **Extract text** from all searchable pages, copy it to the clipboard or download it as `.txt`.
- **OCR** scanned/image-only pages in-browser (Tesseract.js WASM, no server), **run automatically after importing a PDF**: recognized text is searchable, extractable, editable, and embedded invisibly in exported PDFs.
- **Edit original text**: click on a text run with the *Edit original text* tool (`M`). Its text is prefilled into a movable, editable overlay and a white cover hides the old characters. Both the cover and the replacement are embedded on export.
- **Organise pages**: drag-and-drop reorder, rotate, duplicate, delete, insert blank pages, import/merge PDFs, split by ranges, extract/export selected pages.
- **Export** a valid PDF with original pages preserved, rotations applied and all overlays embedded; exports are reopened in the browser to verify page count.
- **Undo/redo**, keyboard shortcuts, dark mode, responsive desktop/tablet/mobile layouts, toasts and progress indicators.

## How edits are stored

Original pages stay untouched in memory. Each page in the editor references a source document plus an ordered overlay list whose coordinates are normalised to the displayed page. Export copies the original pages with `pdf-lib`, applies rotation and redraws the overlays into PDF user space. Because coordinates are relative, overlays stay aligned at any zoom level and after rotation.

## Limits and privacy

- Overlays are drawn **on top of** the original content. Arbitrary existing PDF text is not rewritten at the content-stream level: the *Edit original text* tool hides the old run with an opaque cover and embeds the edited copy as real text, but the original characters remain extractable/searchable inside the PDF.
- **OCR** for scanned/image-only PDFs runs entirely in your browser (Tesseract.js/WASM — no server, nothing uploaded). **OCR runs automatically after you import a PDF** (open, drag-and-drop, or merge/insert); pages that already have a searchable text layer are skipped. You can re-scan at any time with *Run OCR on scanned pages* in the Extract menu or the text-extraction dialog: recognized text becomes searchable, extractable and editable with *Edit original text*, and exported PDFs embed an invisible OCR text layer. OCR is recognition-on-top — the original scanned image is never altered or replaced, and recognition quality depends on scan quality.
- Encryption that `pdf-lib` cannot parse is reported clearly: such documents can still be viewed, but export is unavailable.
- File contents are never written to `localStorage` or sent to a server. Only the filename, page count, size and open date of recent documents are saved locally. Closing a document destroys render tasks and releases memory.
- Only standard PDF fonts (Helvetica, Times, Courier) are used for embedded text; custom system fonts are not embedded.

## Deploy to Vercel

Paperly is a static Vite app — no server, API routes, environment variables or external services are required.

### Git integration (recommended)

Import the repository in Vercel and accept the detected Vite settings. `vercel.json` pins the framework, build command (`npm run build`) and output directory (`dist`). Every push to the production branch deploys automatically; other branches get preview URLs.

### CLI

```bash
npm install -g vercel@latest
vercel          # preview deployment
vercel --prod   # production deployment
```

`package.json` declares Node `>=22.13.0` (required by `pdfjs-dist`), which matches Vercel's supported Node 22/24/26 runtimes. The PDF.js worker is emitted as a hashed asset in `dist/assets` by Vite and is served as a static file — no special headers or functions are needed.

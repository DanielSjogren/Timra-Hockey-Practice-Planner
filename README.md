# Timrå IK Hockey Practice Planner v1.1.1

One shared HTML/CSS/JavaScript frontend for **web** and **Tauri 2**. No PWA, server API, or database.

## Screenshot

![Timrå IK Hockey Practice Planner](screenshots/MainWindow.png)

## Web

- The publishable website is the entire `src/` folder. Keep `index.html`, `styles.css`, `js/`, `assets/`, and `favicon.png` together.
- Test locally: from `src/`, run `python -m http.server 8000`, then open `http://localhost:8000/`.
- Or publish `src/` as a static site. For GitHub Pages, use a GitHub Actions deployment of `src/`, or copy its contents to `docs/` and publish that folder from the branch.
- Do **not** launch the app with `file://`: ES modules require an HTTP(S) origin in common browsers.
- Browser Save and Save as download a `.drill` file. Open uses the browser file picker. PNG export downloads a PNG. Autosave is local to each browser and origin.

## Desktop

- Install Rust and Tauri 2 prerequisites; `npm install`, then `npm run dev` or `npm run build`.
- The same frontend is loaded by Tauri from `src/` (`frontendDist: ../src`).
- Native file dialogs remain in `src-tauri/src/main.rs`.

## Code organization

- `src/js/app.js`: shared editor, geometry interactions, drawing and export.
- `src/js/storage.js`: Tauri/browser file handling boundary.
- Other JS modules are unchanged from the supplied v1.0.4 source.

## Compatibility

- JSON schema remains version 1. Existing `.drill` files should open unchanged.
- `appVersion` is now 1.1.0, and About reports the same version. Copyright remains 2027 Daniel Sjögren.
- Web storage is not synchronized with Google Drive or other devices. Export `.drill` files to back up and share.

# Bloom — For Cyrell

A procedural Three.js bouquet in a twilight landscape. Drag horizontally to rotate, drag vertically to tilt, or use the arrow keys with the scene focused. Double-click or press Home to face the bouquet forward.

Select Rose, Lily or Cosmos to plant up to 12 blooms. The undo button removes the last bloom or restores a cleared bouquet. Open the envelope to read or edit the note. The music button toggles a synthesized music-box melody.

**Share bouquet** creates a snapshot of the flower order, palette, view and note in the URL fragment. No database or account is required. Anyone you send the URL to can read the message. Customize it before sharing and keep the full link.

## Running locally

Serve the repository root with a static web server such as `python3 -m http.server 3000`, then open http://localhost:3000. Use a browser that supports ES modules. The app uses WebGL 2 when available and falls back to a software renderer with simpler lighting.

GitHub Pages serves this project from the root of the `gh-pages` branch. Publish updates by fast-forwarding that branch to the tested commit on `main`. All paths are relative, and all libraries and fonts are included locally.

## Artwork and credits

The flower, stem, leaf and ribbon meshes are generated in `flowers.js`. The landscape is an AI-generated background. The instrument is built with Web Audio. The Three.js MIT license is included in `vendor/`. Great Vibes, Cormorant Garamond and DM Sans are distributed under the SIL Open Font License, included in `assets/`.

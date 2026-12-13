# Bloom for Cyrell

[Open the bouquet](https://phillipmarcoperez101305-cyber.github.io/FOR-HER/)

The bouquet opens with ten lilies drawn in colored ASCII characters on black. After a few seconds, green stems grow, buds form and the lilies unfold. The sequence repeats about every eight seconds. Reduced motion preferences disable autoplay.

Drag horizontally to rotate, drag vertically to tilt, or use the arrow keys with the scene focused. Double-click or press Home to face the flowers forward. Rotating the bouquet, editing it or opening a dialog holds the flowers open. **Replay** starts the growth animation again.

## Make it yours

- Choose **Customize** to plant roses, lilies and cosmos, up to 30 blooms. Larger bouquets follow a spiral to keep each bloom visible. Undo removes the last flower or restores a cleared bouquet.
- Choose Sunset, Midnight Blue, Pastel Spring or Crimson. Switch between **ASCII** and **Classic 3D** to see the flowers as text or glowing petals at twilight.
- Open the envelope to read or edit the note. Tap the music button to hear “Nights” by Frank Ocean. The Spotify player may offer a preview depending on your account and browser. Use **Open in Spotify** for the full track.
- Use **Share bouquet** to copy a link with the style, flower order, palette, view and note saved in the URL fragment. Anyone with the link can read the message. Previously shared bouquets still open in the classic style.

## Running locally

Serve the repository root with a static web server such as `python3 -m http.server 3000`, then open http://localhost:3000. All bouquet assets and Three.js are included locally. The music button loads Spotify’s official embed on demand. No build step or database is required.

GitHub Pages serves the root of the `gh-pages` branch. Publish updates by fast-forwarding that branch to the tested commit on `main`.

## Artwork and credits

Three.js handles the scene, camera and procedural flower, stem, leaf and ribbon meshes. The ASCII renderer in `lettering.js` projects the geometry through a depth buffer and converts light and color to a grid of characters. The classic style uses WebGL 2 with a software fallback. The landscape is an AI-generated background.

The Three.js MIT license is included in `vendor/`. Great Vibes, Cormorant Garamond and DM Sans are distributed under the SIL Open Font License, included in `assets/`.

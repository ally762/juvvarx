# JUVVA Rx — Website Redesign

Premium redesign of [juvvarx.com](https://juvvarx.com). This first version has the **home page** only.

## Tech
- HTML5, CSS3 (custom design system, no framework)
- Vanilla JavaScript
- [Three.js](https://threejs.org/) r149 — gold particle field (hero) and DNA helix (science section)
- [GSAP 3](https://gsap.com/) + ScrollTrigger — reveals and scroll animations
- [Lenis](https://github.com/darkroomengineering/lenis) — smooth scrolling

All libraries load from public CDNs, so there's no build step.

## Structure
```
index.html
assets/
  css/style.css
  js/main.js          # interactions, loader, scroll animations
  js/three-scenes.js  # WebGL scenes
  img/                # brand logo + imagery
  video/wellness.mp4  # 1920×1080 brand film used in the hero
```

## Run locally
Open `index.html` directly, or serve the folder:

```bash
python -m http.server 5500
# then visit http://localhost:5500
```

## Deploy to GitHub Pages
1. Push this folder to a GitHub repository.
2. Go to **Settings → Pages**, pick the `main` branch and the `/ (root)` folder.
3. The site goes live at `https://<username>.github.io/<repo>/`.

## Brand palette
| Token | Hex |
|---|---|
| Navy (logo) | `#163169` |
| Gold (logo) | `#AF9C6B` |
| Deep navy | `#071330` |
| Ivory | `#F7F4EE` |

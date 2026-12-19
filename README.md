# Odyssey · The observatory

A one-page portfolio for Garv (`nicetrykiddo`). The site runs from this directory as static files. The [implementation plan](docs/OBSERVATORY-PLAN.md) covers the camera route, interaction design and acceptance checks.

## Local preview

From the repository root run

```sh
python3 -m http.server 43721 --bind 127.0.0.1 --directory .
```

Visit [the gate](http://127.0.0.1:43721/) or go straight to [the archive](http://127.0.0.1:43721/#research), [competition results](http://127.0.0.1:43721/#arena), [the workshop](http://127.0.0.1:43721/#projects) or [the summit](http://127.0.0.1:43721/#contact). Serve over HTTP so the browser can load the local ES modules. No package installation or compilation is required to run the site.

## Editing the portfolio

The page copy, public links and demo labels live in [index.html](index.html). Both résumé links open [Garv-Resume.pdf](Garv-Resume.pdf), a public one-page copy without a personal email, phone number or credential IDs. Keep each section's ID and its matching navigation link when editing. The Gitea and ContextForge redirects preserve existing bookmarks.

| Area | What to change |
| --- | --- |
| Research | Each item pairs a disclosure with a direct advisory link. The link works while the disclosure is closed. |
| Competitions | Edit the three individual and team highlights under `#arena`. Additional results, labs and profiles are in `#finishes` and `#labs`. |
| Projects | The three gears open siNUsoid, FROSTBite and nxs. Additional projects, including the other two demos, are under More projects. [examples.js](examples.js) simulates a handoff, a saved counter and a sample path conversion in this tab. It never runs the repositories or sends input to a server. |
| Current work | Change `.current` and its destination as work changes. |
| Notes | Replace the two draft observations under `#field-notes` and the technical explanation under `#behind`. Both start collapsed. |

## Scene

[film.js](film.js) measures page sections, tracks open entries and advances the camera with native document scroll and Lenis. Extra reading space from an expanded example holds the current shot. The navigation stays usable while paused. The five visited positions are kept in memory until the page is reloaded.

[glide.js](glide.js) gently settles near a chapter after wheel input or native touch momentum. The range is 12% of the scene height, up to 126 pixels. Pointer navigation follows the camera path, and keyboard navigation uses ordinary anchors.

[landmarks.js](landmarks.js) projects the interactive marks into a fixed layer. The gate leads to Research, the three marks around the ring open entries, the arena fires open results, and the gears open the featured projects. The final four labels navigate back up the page. Hover or focus previews an item. Touch and click select it. The labels come from each summary. The `cards` lists in [film.js](film.js) assign the `data-artifact` names to positions in the scene.

[expedition.js](expedition.js) constructs a shared Three.js world. The `travel` and `sight` splines control camera position and aim. Intermediate points frame the arch, the rise above the books, the approach to the workshop, and the dish before the view widens. The last camera position adapts to the viewport. On wide screens the route runs diagonally beside the notes. On a phone the route runs down the screen above the links.

[flight.js](flight.js) animates the moth, its flight toward the pointer or a touch, wing joints and birds. [atmosphere.js](atmosphere.js) combines lighting, rain, mist, touch feedback and the research highlight before printing every scene through an ASCII character atlas. The 3D image supplies per-cell brightness and color only. [film.css](film.css) controls the reading column, navigation, controls and portrait layout. The local dependencies and their licenses are in [vendor](vendor/). [Fonts](fonts/) includes Newsreader for the headings, DM Sans for prose and JetBrains Mono for the navigation and ASCII art, with the licenses for all three.

Sound is enabled by default unless the visitor has muted it. Browser autoplay restrictions may require a click, tap or key press before playback starts. The [90-second piano loop](audio/gymnopedie.mp3) adapts the opening of Erik Satie’s Gymnopédie No. 1, first published in [1888](https://imslp.org/wiki/3_Gymnop%C3%A9dies_(Satie%2C_Erik)). The synthesized rendition repeats the melody one octave lower. [sound.js](sound.js) fades in the music, blends wind near the gate and summit and plays soft mechanical clicks on activation. The same speaker mutes everything. The recording keeps playing through navigation. Hiding the tab pauses sound and animation. Visitors can pause the scene independently using the pause control or P. Shift + wheel and + / − adjust zoom. The 0 key resets the view.

Reduced motion and WebGL failures use stills for each location. With JavaScript disabled the gate remains in place and the HTML disclosures and ordinary links work. To refresh the stills after changing geometry or the character shader run the renderer below. It writes the ten files in [art/stills](art/stills/).

```sh
python3 -B qa/render_stills.py --executable /path/to/chromium
```

## Browser checks

The QA scripts use Python, Playwright, Pillow and Chromium. They start a temporary loopback server automatically.

```sh
python3 -B qa/browser_check.py --executable /path/to/chromium --shots /tmp/odyssey-shots
```

The suite checks desktop and phone framing, reverse travel, direct links, keyboard navigation, zoom, audio, ASCII coverage in the active lens, hover and touch targets, magnetic settling, native swipes, sample interactions, layout, reduced motion, and renderer failures. Use `--hardware` for desktop OpenGL or `--axe /path/to/axe.min.js` to include automated accessibility checks.

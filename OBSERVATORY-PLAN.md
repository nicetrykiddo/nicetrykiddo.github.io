# Observatory · implementation plan

## 1. Keep the work easy to reach

The opening has three lines of information available immediately. The handle identifies the author, the role explains the work, and Research jumps directly to the archive. A moth at the top returns to the start. Small text links reach research, team results, projects, and contact from any chapter. Keep browser history, ordinary scrolling and keyboard navigation. Never require sound, a puzzle, a loader, or a completed animation to read anything.

Use the existing near-black palette, JetBrains Mono and the moth mark. Reserve ivory for text, moonlight for architecture and amber for lights and the moth. Keep a quiet reading area on the left of wide scenes. On portrait screens put the landmark above the text. Keep links and headings still and selectable. The renderer owns the scenery, the document owns every piece of writing.

## 2. Block the camera before adding detail

The existing five locations share a fixed diagonal angle and nearly identical scale. Use one perspective camera and a continuous sequence of position and aim keyframes. Derive travel from the measured distance between actual sections. Opening a long example may grow a section. Hold that chapter's composition while reading. The exact same scroll position should give the same framing when travelling backwards.

| Stop | Shot and set | Interaction | Acceptance check |
| --- | --- | --- | --- |
| Gate | Start close to a weathered arch and a warm lantern against a moonlit horizon. Drop to the path and pass under the arch on the way to the archive. | The moth follows the pointer or a touch. Selecting the mark in the arch travels to Research. | The gate reads as a silhouette at phone size. No wall crosses the lens. |
| Research | Move into a cylindrical reading room. Use shelves, fragments of columns, brass rings and a suspended instrument as the focus. | Hovering a dial mark or an entry aims the hand and brightens the characters within the dial. Selecting either opens the same entry. | Switch directly between all three entries. Confirm that the pointer moves, the ASCII light stays on the dial, and the advisory is available immediately. |
| Arena | Rise over the causeway to show a sunken arena, concentric tiers, pennants, and a firelit central disc. | Selecting a fire highlights its result. The team name links to the existing team record. | The angle and silhouette visibly differ from the archive. Verify rank and event associations with and without motion. |
| Workshop | Approach the machinery from the side. Use meshing wheels, shafts and warm light. | Each open project displays an editable or selectable miniature example. Selecting a gear opens the matching example. | All three examples work locally on touch and keyboard. Real source links remain next to the examples. |
| Summit | Pass the dish and pull the camera up to look back along the entire route. | The four labeled map lights link back to the earlier sections. The final reading area contains contact and a short account of the build. | The route fits the frame and reads in both orientations. Direct navigation to Contact still works. |

## 3. Build the world in layers

1. Reuse the local Three.js build, geometry batching and seeded terrain. Give the sites different profiles. Keep architectural detail large enough to resolve through the character grid. Place distant ridges, pines, and moonlight behind the structures. Leave clear sight lines at each camera stop.
2. Shade geometry with cool directional light, dark recesses, distance haze and warm local pools at lanterns. Sample the scene once per character cell. Apply lighting, weather and the projected instrument highlight before printing through the ASCII glyph mask. Use that same mask for every frame and every fallback.
3. Model two independently hinged pairs of wings around a body. Bank into the flight path, vary wing amplitude, and allow rest near a light. Use sparse silhouettes of birds, mist, angled rain, expanding rings in water and an occasional muted illumination of the clouds. Keep the sky quiet near the text.
4. Record visits only in memory. Use each actual disclosure's open state for inspection. Support touch, Enter, Space, bookmarks and history equally. Pause time when hidden or paused. Keep a still for reduced motion and failures.

## 4. Put useful material in the rooms

- Keep the supplied research identifiers and public links. Reuse known topic labels from the workspace. Add dates where supported and leave unknown dates open for editing. No invented disclosures.
- Present the supplied 2026 competition record as a season timeline with all three team placements. Add short field notes about the actual design and build. Add a current project note that is easy to replace.
- Use clearly labelled, self-contained examples. ContextForge demonstrates a saved decision across two sessions. FrostBite illustrates a counter surviving a simulated restart. LuaToolsLinux shows an example file transformation or workflow. Do not upload input, execute pasted scripts, or imply the examples run the real applications.
- Keep the text and public URLs in index.html. Use separate small scripts for the examples and sound so they still work without graphics. Explain how the scene, character printing, and soundtrack work in an optional section at the end.

## 5. Score and resilience

Use the original 144-second stereo loop Kiln. Synthesize short mechanical clicks for controls and quieter taps on the ASCII scenery. Mix in synthesized wind, a different musical layer for each area, workshop ticks and distant thunder. Smoothly crossfade by camera progress, avoid restarting the base loop, and silence all layers when muted or hidden. No network audio until the visitor chooses sound. Keep the base track playable without Web Audio.

Retain native anchors, Shift + wheel, + / −, 0 and P. Provide a visible motion control for touch. Honor system reduced motion. Keep the key content and links in HTML even if scripts fail. Adapt render resolution to sustained slow frames and avoid creating objects inside the hot loop.

## 6. Review and delivery

- Compare all five shots, the flight between them, the archive highlight and the ending on desktop and phone. Adjust camera, geometry, contrast, and wrapping based on actual captures.
- Check all four section shortcuts and old bookmarks, forward and reverse travel, touch, keyboard, expanded rows, demo behavior, pause, zoom, muted sound, playback, loop, reduced motion, and failed WebGL. Check narrow layouts down to 320 px and short landscape screens.
- Keep the deployable directory static. Update the readme and browser checks, identify demo material, provide a working local preview and report any limitations. Do not publish externally.

## 7. Adjustments after the first preview

The wide contact shot originally left an expanse of water between two small links and the island. At 1919 × 962, the revised camera looks across the route diagonally. The gate appears near the middle of the frame and the dish fills the lower right. Field notes open beside the route by default. For phones the camera moves behind the island, and the playback controls share the header so the expanded text remains clear.

The competition dates link to [Nullcon Goa HackIM](https://ctftime.org/event/3066/), [RITSEC CTF](https://ctftime.org/event/3096/) and [Platypwn](https://ctftime.org/event/3082/). The existing portfolio supplies the ranks and research identifiers. The project controls are local examples. The notes and current-work line are editable drafts.

See [the editing guide](portfolio/README.md) for the file map and the commands to run the browser checks or regenerate the static fallback frames.

## 8. Pointer, touch and scroll

Keep the canvas decorative. Project the interactive locations into the page as focusable links and buttons with at least 44 pixels of target width and height. Show a preview on hover or keyboard focus. Let taps open the corresponding HTML entry, select a team finish or navigate to a section. Keep vertical swipes and pinch zoom available over the art.

Let the camera ease into the nearest stop when the gesture ends within 12% of a screen, capped at 126 pixels. Leave a deliberate scroll away from a stop alone. Avoid automatic corrections while reading an expanded entry. Pause and reduced motion return control to native scrolling.

# NO EASY PASSES — animation (0:42 to 2:58)

`out/no-easy-passes.mp4` — 1920×1080, 30 fps, 2:16 (4080 frames), no audio. Lay it under Àlec's voice starting at 0:42.

## Preview / sync check
Serve this folder and open `index.html` (fonts load better over http than from a file):

    python3 -m http.server 8000   # then open http://localhost:8000

Scrub, jump to any scene, and load the voice recording to play along
("audio time at 0:42": 42 if the file is the whole video, 0 if it starts at 0:42).

## Things still to swap in
| What | Where |
|---|---|
| Real photos | put `recording.jpg`, `el-nonno-cover.jpg`, `game-screenshot.jpg`, `mural.jpg` in `assets/` (until then a labelled placeholder shows in the frame) |
| Mini-me hair + kit colours | `KIT` at the top of `anim.js` (must stay within the 5 colours in `C`) |
| Timing | moments are placed on estimated word timings at a natural pace. To nudge one, change its time in that scene's function in `anim.js` (times are seconds from 0:42) |

## Render
    node render.js                 # full MP4 into out/ (~1 min, needs ffmpeg + Playwright)
    node render.js --stills 12,45  # single PNG frames for checking

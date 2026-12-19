# Stickframe — 2D Stickman Animation Studio

A browser studio for making 2D stickman story videos. Create characters,
animate actions, build multi-scene stories, add dialogue, real spoken
voiceovers, narration, props, camera moves, music and sound effects, then
export a real 1080p MP4 with all audio in sync.

Everything runs on your device. There is no account, server, or API key.

The first visit loads **Skyline Showdown**, a 23-second, four-scene short film
with three characters, all twelve actions, props, camera moves, transitions,
dialogue, narration, music, and sound effects. Its 13 lines have bundled demo
voices, so you can press **Play** to watch and hear it at once. Open
**Dialogue** in the left library to edit the lines or generate new voices with
Kokoro, then **Export** to render the MP4. **Reset demo** restores the sample
story.

## Editor layout

A dark, cinema-style desktop editor that adapts to smaller screens:

- **Top bar** — brand, project title, undo/redo, save state, **Preview**
  (plays from the start) and **Export**.
- **Left library** — Characters, Scenes & backgrounds, Props & assets,
  Dialogue & narration, and Audio library (narrator, demo tracks, SFX).
- **Stage** — a large 16:9 preview with a visible frame border, zoom and fit
  controls, safe guides, and transport controls (play, step, jump, time).
- **Properties panel** — edits whatever is selected: scene, camera, actor
  clip (action, movement, rotation, scale, facial expression), character
  (look and voice), dialogue/narration line (text plus voiceover), prop,
  title, music, SFX or narrator voice.
- **Timeline** — scene blocks, one lane per character, prop lanes, camera,
  dialogue, narration, voiceover, music and SFX. Drag clips to move them,
  drag clip edges to trim them, and drag a scene's right edge to change its
  length. Playhead, ruler, zoom slider and **Fit all**.
- On screens under 1024 px the library and properties panels become drawers,
  opened from the top bar.

## Voiceover and text-to-speech

- **Engine** — [Kokoro 82M](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX)
  (`onnx-community/Kokoro-82M-v1.0-ONNX`, Apache 2.0) through the
  [`kokoro-js`](https://www.npmjs.com/package/kokoro-js) package. It runs in
  the browser on WebAssembly with the `q8` model.
- **Free, no API key** — no account, no cloud service, no usage fees. The
  first time a voice is generated (or previewed), the browser downloads the
  model (about 90 MB) from Hugging Face and keeps it in the browser cache.
  After that, speech is generated offline on your device.
- **Voices** — 28 English voices: American and British, female and male
  (for example Heart, Nova and Sky; Michael, Puck and George).
- **Per-character voice** — every character keeps one voice for the whole
  story. The narrator has its own voice. Open a character or **Audio →
  Narrator** to pick a voice, try a delivery preset (Neutral, Warm, Excited,
  Calm, Dramatic), set speed, pitch, volume and the pause between sentences,
  and use **Preview voice** to hear a sample before assigning it.
- **Per-line voiceover** — select any dialogue or narration line and press
  **Generate voice**. Kokoro has no emotion parameter, so the delivery
  presets and sliders set real speed, pitch and pause values. **Voice all
  lines** generates every line that has no voice, in order; later lines in a
  scene start after the previous line ends, and scenes grow when a line needs
  more room (characters and music stretch with them).
- **Recordings** — press **Upload recording** to use your own MP3, WAV, M4A,
  OGG, FLAC or WebM file (up to 12 MB) for any line.
- **Sync** — the voice clip shares the line's block on the timeline, so the
  subtitle or speech bubble always shows for exactly as long as the speech.
  Drag the clip to move it; trim its edges to cut the start or end of the
  audio (the subtitle follows). Remove or replace the voice at any time.
- **Storage** — generated speech and recordings are stored in the browser's
  IndexedDB; the project file keeps only the voice settings and clip timing.
- **Music ducking** — while a voice speaks, music drops by the scene's
  ducking amount (60% by default, adjustable 0–90% in Scene properties).
  Ducking is applied to preview playback and to the exported MP4.
- **Export** — voices, dialogue, narration, music (ducked) and effects are
  mixed into the stereo soundtrack of the exported MP4, in sync with the
  picture. The export dialog lists the voiced lines and ducking value.

## Other features

- **Cast** — restyle the skin, shirt, pants, accent colour, hair (8 styles),
  and accessory (glasses, scarf, cape, wristbands). The character editor has
  a live animated preview for every action.
- **Actions** — 12 keyframe-blended procedural animations: idle, walk, run,
  jump, punch, kick, block, hit, fall, wave, dance, and cheer. Each actor clip
  has its own start time, duration, path, facing, position, size, rotation
  and facial expression (auto or a fixed look).
- **Scenes** — 8 fully drawn backgrounds (rooftop dawn, city night, forest,
  dojo, desert, space, beach, snow peaks). Scenes can be added, renamed,
  resized, reordered, or deleted. Each scene has an entry transition (cut,
  fade, wipe, slide, flash).
- **Props** — 10 vector stage props (crate, barrel, treasure chest, traffic
  cone, football, street sign, street lamp, park bench, tree, training
  sword) with position, scale, timing and size controls.
- **Camera** — zoom in, zoom out, pan left, pan right, and impact shake, with
  adjustable strength and timing. The view eases back to a wide shot.
- **Words** — speaker-tagged dialogue bubbles that follow the character,
  narration captions, and large multi-line title cards.
- **Sound** — four built-in synthesized music beds, ten synthesized sound
  effects, plus your own MP3, WAV, M4A, or OGG uploads (up to 2.5 MB each).
- **Timeline** — scrub the ruler, drag clips to move them, drag clip edges to
  trim them, drag scene edges to change length, zoom from 32 to 170 px/s, and
  use **Fit all**.
- **Undo / redo** — every edit can be undone (up to 80 steps).
- **Export MP4** — renders every frame at 1920 × 1080, 30 fps, and encodes
  H.264 video with WebCodecs (no screen recording). Audio is encoded as AAC
  when the browser's AAC encoder works, with Opus-in-MP4 as an automatic
  fallback. The download starts when the file is ready and can be played in
  the export dialog.
- **Auto-save** — the project is stored in this browser's local storage and
  voice audio in IndexedDB. Projects saved by earlier versions of Stickframe
  load normally; new fields such as voices, props and ducking get defaults.

### Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Space` | Play or pause (when focus is not on a button or text field) |
| `←` / `→` | Step one frame (or move the slider when focused) |
| `Home` / `End` | Jump to the start or end of the story |
| `Delete` / `Backspace` | Delete the selected clip |
| `Ctrl+D` / `Cmd+D` | Duplicate the selected clip |
| `Ctrl+Z` / `Cmd+Z` | Undo |
| `Ctrl+Shift+Z` / `Ctrl+Y` | Redo |
| `Escape` | Close a drawer or dialog |

## Technologies

- **React 19 + TypeScript + Vite 8** for the interface and app state.
- **Canvas 2D** for the scene renderer: a small bone rig with blended poses,
  secondary motion, eight standalone backgrounds, props, camera transforms,
  transitions, and text layouts. The stage and export code use the same
  `renderFrame` function, so what you preview is what is exported.
- **Kokoro 82M with kokoro-js 1.2** (ONNX Runtime Web, WASM) for on-device
  text-to-speech.
- **Web Audio API** for synthesized music and sound effects, the preview
  player, voice preview and ducking, and offline soundtrack mixing.
- **Mediabunny 1.66** with **WebCodecs** for frame-by-frame H.264/AAC (or
  H.264/Opus) MP4 encoding in the browser.
- **lucide-react** for icons and bundled **Fraunces** / **Plus Jakarta Sans**
  fonts.

## Run it

You need [Bun](https://bun.sh) 1.3.14 (recommended, matches `bun.lock`) or
Node.js 20.19+ / 22.12+ with npm. No environment variables or API keys are
needed.

```sh
bun install --frozen-lockfile
bun run dev       # Vite, preferred port 5185 (see vite.config.ts)
bun run typecheck
bun run build     # writes the static site to dist/
bun run preview
```

With npm, use `npm install`, `npm run dev`, `npm run typecheck`,
`npm run build`, and `npm run preview` instead.

Use a current Chromium-based browser (Chrome or Edge) for exporting. The
editor and preview work in other modern browsers, but MP4 export needs
WebCodecs H.264 support and an audio encoder. If AAC encoding is unavailable,
Stickframe writes Opus audio into the MP4; desktop Chrome, Edge, and Firefox
can play it, while some older video editors expect AAC.

Voice generation needs a network connection the first time to download the
Kokoro model from Hugging Face (about 90 MB). Later sessions use the browser
cache.

Uploaded tracks count toward the browser's roughly 5 MB local-storage limit.
If the storage is full, the save chip shows **Not saved — storage is full**;
remove an uploaded track to free space. Voice audio does not use local
storage; it lives in IndexedDB, which has a much larger quota.

## Deploy to Cloudflare Pages

Stickframe is a static single-page app. Cloudflare Pages serves the `dist/`
folder directly. You do not need a server, database, API key, or environment
variables. `public/_redirects` adds the single-page fallback automatically.

### Option A — Connect the GitHub repository (automatic deploys)

1. Put this source at the root of `chrono12-pixel/stickframe-studio` and push
   it to the `main` branch. The archive root is the `stickframe-studio`
   project folder, so push its contents, not the folder itself.
2. In the Cloudflare dashboard, open **Workers & Pages → Create → Pages →
   Connect to Git** and select the repository.
3. Enter these build settings:
   - **Project name:** `stickframe-studio`
   - **Production branch:** `main`
   - **Framework preset:** `Vite` (or `None`)
   - **Build command:** `bun install --frozen-lockfile && bun run build`
   - **Build output directory:** `dist`
   - **Root directory:** leave empty (the repository root)
4. Add a build environment variable if Cloudflare does not already use
   Bun 1.3.14: **`BUN_VERSION` = `1.3.14`**. Cloudflare Pages uses the
   included `bun.lock`, so no npm lockfile is needed.
5. Select **Save and Deploy**. Later pushes to `main` deploy automatically.

No preview or production environment variables are required. The first voice
generation downloads the Kokoro model from Hugging Face in the visitor's
browser; the model is not bundled in this repository.

### Option B — Direct upload from your computer

Build locally, then upload the output folder to Cloudflare Pages:

```sh
bun install --frozen-lockfile
bun run typecheck
bun run build
npx wrangler pages deploy dist --project-name stickframe-studio
```

The first Wrangler command opens a browser to sign in to your Cloudflare
account. You can also drag the `dist` folder into the Cloudflare dashboard
under **Workers & Pages → Create → Pages → Upload assets** (use the project
name `stickframe-studio`).

### After deployment

Open the `*.pages.dev` address. Wait for the stage to appear, press **Play**,
and allow sound in the browser. If you change the source, commit and push it
(for Git deploys) or run the build and deploy commands again (for direct
uploads).

## Project structure

```text
src/
  main.tsx                 App entry; loads fonts and studio.css
  studio/
    StudioApp.tsx          State, layout, history, playback, voice jobs, shortcuts
    types.ts               Project, scenes, characters, voices, clips, props
    constants.ts           Actions, backgrounds, hair, camera, SFX, music, props
    project.ts             Factories, validation, timing helpers, save/load
    sample.ts              Skyline Showdown demo project
    animation.ts           Pose rig and the 12 procedural actions
    stickman.ts            Character renderer and animated editor preview
    props.ts               Stage prop drawings and library thumbnails
    backgrounds.ts         8 procedural Canvas 2D backgrounds
    scene.ts               renderFrame: camera, props, transitions, bubbles, titles
    tts.ts                 Kokoro loading, sentence splitting, WAV encoding, previews
    voice.ts               Voice catalog, delivery presets, voice settings limits
    voiceStore.ts          IndexedDB store for generated speech and recordings
    edits.ts               Immutable project edit helpers
    audio.ts               Music/SFX synthesis, voices, ducking, offline mix, player
    exporter.ts            1080p H.264 + AAC/Opus MP4 encoder
    format.ts              Time, file-size, and filename helpers
    studio.css             Dark editor theme, responsive rules, animations
    components/
      Stage.tsx            Preview canvas, zoom/fit/guides, transport controls
      Library.tsx          Left sidebar: characters, scenes, props, words, audio
      Inspector.tsx        Right sidebar: properties for the current selection
      VoiceControls.tsx    Voice settings editor and per-line voiceover editor
      Timeline.tsx         Ruler, scene blocks, clip lanes, voiceover, drag/trim
      ExportModal.tsx      Quality picker, progress, preview, download
      controls.tsx         Sliders, number fields, segmented controls, swatches
      PropThumb.tsx        Prop thumbnails for the library
      CharacterPreview.tsx Live character preview canvas
      BackgroundThumb.tsx  Background thumbnails
      useTts.ts            React hook for voice engine load state
index.html                 Page title, description, favicon
public/
  demo-voice/*.wav         Bundled demo voice clips
  _redirects               Cloudflare Pages single-page fallback
```

## How the export works

1. Fonts are loaded and the browser's H.264 encoder is checked. AAC is tested
   with a short real encode because some browsers claim AAC support and then
   fail; Opus is used automatically when that happens.
2. The project soundtrack is mixed offline at 48 kHz stereo: voices from
   IndexedDB, ducked music, sound effects and uploaded tracks.
3. The project is drawn onto a 1920 × 1080 canvas at 30 fps. Each frame is
   passed to `CanvasSource` and encoded as H.264.
4. Video and audio are muxed by Mediabunny into a fast-start MP4. The result
   is played in the dialog and downloaded as `<project-title>-1080p.mp4`.

Nothing leaves the browser during export.

# Phonics Pals

A small offline-capable web app that teaches letter sounds to early readers.
Activities: Sound Board, Memory, Find the Sound. Settings sit behind a grown-up maths gate.

## Run it
    python3 -m http.server 8000
Then open http://localhost:8000. No build step and no dependencies.

## Install
Serve it over HTTPS (for example GitHub Pages).
- iPad: open the address in Safari, Share, Add to Home Screen. Open it once while online.
- Mac: Safari, File, Add to Dock.

To keep a child inside the app on iPad, use Guided Access (Settings, Accessibility).

## Letter sounds
`sounds/*.mp3` are synthesized from phoneme codes with espeak-ng (`python3 tools/make_sounds.py`).
Settings also offers the device voice (Web Speech API) as an alternative.

When files change, bump `VERSION` in `sw.js`.

Font: Andika (SIL Open Font License, see `fonts/OFL.txt`), chosen for its single-story a and g.

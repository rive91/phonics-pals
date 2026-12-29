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
`sounds/*.mp3` are built by `python3 tools/make_sounds.py`: held sounds (f l m n r s v z) are generated
directly as one continuous sound (as are a, o, d), the rest with espeak-ng phoneme codes.
The device voice is used only for example words.

When files change, bump `VERSION` in `sw.js`.

Font: Andika (SIL Open Font License, see `fonts/OFL.txt`), chosen for its single-story a and g.

# The people's voices

Everything anybody says in Kerala was spoken beforehand and comes with the game: no service, no key, nothing to install, and
the same voices on every device.

1. `lines.mjs` lists every line and whose it is, from the story, the characters' lives and the street's (`src/story`): the
   cast each have their own voice, the street four (a younger and an older woman and man, each a little higher or lower from
   one person to the next), the radio and the police nine of their own, and you have one for the answers you tap. `tools/dev/mind.mjs` checks in thousands of random
   talks that nothing's ever answered that isn't on the list.
2. `speak.py` speaks them, phrase by phrase (`src/audio/phrases.js` cuts them the same way for the subtitles), has a separate
   speech recogniser listen to each, says it again if it wasn't clear, and packs each voice's clips into one file with a list of
   where each is and when each phrase ends. The game fetches a line's few kilobytes as it's needed (`src/audio/Voice.js`).

What you type yourself isn't spoken, and a name or a liking you've told them is in the subtitle, not in the voice.

    export VOICE_DIR=some/folder           # with m/google.onnx and m/google.onnx.json in it, from
                                           # huggingface.co/rhasspy/piper-voices: ml/ml_IN/google/medium
    pip install piper-tts torch transformers scipy pyworld
    node tools/voice/lines.mjs > $VOICE_DIR/lines.json
    python tools/voice/speak.py cast       # who sounds like what
    python tools/voice/speak.py speak      # only what's new or changed; --part 0/3 to share it out
    python tools/voice/speak.py pack
    node tools/dev/voices.mjs              # listens to the game

After changing a line in `src/story`, do the last four again, or it's only in the subtitles.

The credits are in `public/assets/audio/CREDITS.md`.

# The people's voices

Everything anybody says in Kerala was spoken beforehand and comes with the game: no service, no key, nothing to install, and
the same voices on every device.

1. `lines.mjs` lists every line and whose it is, from the story, the characters' lives and the street's (`src/story`): the
   cast each have their own voice, the street four (a younger and an older woman and man, each a little higher or lower from
   one person to the next), the radio and the police nine of their own, and you have one for the answers you tap. `tools/dev/mind.mjs` checks in thousands of random
   talks that nothing's ever answered that isn't on the list.
2. `sounds.py` turns a line into the sounds it's made of, the words joined as people join them (ഞാൻ ഇവിടെ is said ഞാനിവിടെ). Told of a
   gap after every written word, the voice stopped at every one: that, more than its sound, was what made it a machine.
   `speak.py` takes out what's left of it: a stop of over 0.17 s where there's no comma is made shorter, and so is the half second of rumble,
   too low to hear, that two of the voices put before and after their words.
3. `speak.py` speaks them, phrase by phrase (`src/audio/phrases.js` cuts them the same way for the subtitles), has a separate
   speech recogniser listen to each, says it another way if it wasn't clear (a little slower, the words less run together), and packs each voice's clips into one file with a list of
   where each is and when each phrase ends. The game fetches a line's few kilobytes as it's needed (`src/audio/Voice.js`).

What you type yourself isn't spoken, and a name or a liking you've told them is in the subtitle, not in the voice.

    export VOICE_DIR=some/folder           # with m/model.onnx (its onnx/model.onnx), m/voices.npz and m/config.json in it, from
                                           # huggingface.co/nuhmanpk/mozhi-tts-v1
    pip install onnxruntime torch transformers scipy
    node tools/voice/lines.mjs > $VOICE_DIR/lines.json
    python tools/voice/speak.py cast       # who sounds like what
    python tools/voice/speak.py speak      # only what's new or changed; --part 0/4 to share it out (four at once: 10 GB, an hour and a half for all)
    python tools/voice/speak.py pack
    node tools/dev/voices.mjs              # listens to the game

After changing a line in `src/story`, do the last four again, or it's only in the subtitles.

A line's mood (angry, afraid, sad, happy) goes by what kind of line it is: `MOOD` in `lines.mjs`. The voice was taught moods for one woman and one
man; what a mood does to theirs is done to the others' too.

The credits are in `public/assets/audio/CREDITS.md`.

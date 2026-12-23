# The people's model

A small model, trained for this game, that the people in Kerala's streets think with: how they walk and run, when they cross a
road, how they drive and ride, and what they say to each other and to you. It runs in the browser in plain JavaScript
(`src/ai/Brain.js`), about 0.7 million numbers, 700 KB.

| part | what it decides | how often |
|---|---|---|
| `walk` | speed up, slow down, step left or right: from the way ahead, who's about, their friend, you | 5 times a second each |
| `cross` | step off the kerb now, or wait for the next gap | twice a second at the kerb |
| `turn` | turn across the traffic now, or wait | while waiting to turn |
| `drive` | the foot on the pedal, from what they saw a moment ago | 5 times a second each |
| `talk` | what they talk about, and every word of it, with a nod or a wave of the hand where it goes | about a word a frame |

Each is told who the person is: age, man or woman, how bold; the talking also their work, temper, the hour and the rain.

## What it was trained on

Not recordings of anybody. It's:

- **streets**: 43 stretches of pavement from the game's own Kannur and Thalassery (`pave.json`), with people put on them;
  walking and driving are trained by playing them through and correcting the numbers by what went wrong;
- **published figures by age**: walking speeds (Bohannon & Andrews 2011), gaps taken when crossing (Guio-Burgos et al. 2023) and
  when turning (an FHWA study of older drivers, `dot_68123`). The gap a driver turns in starts from the game's own 4.6 s, with
  the study's differences by age added. Its reaction times hardly change with age, so everybody has the same;
- **figures set by hand** where none was found: how fast each age runs, how far behind they follow, how much room they want
  round them, how much of the road's speed they drive at. Marked `by hand` in `body.py`;
- **conversations written for the game** (`talk.txt`): some 75 subjects, 35 jobs, four ages (18-27, 28-44, 45-62, 63 and over).
  The model learns from millions of shuffled versions, and picks the subject and the words itself.

Everybody is a grown-up, 18 or over. There are no children in the streets, since people can be hit by cars and there are guns.

## Training it again

    python3 -m venv env && env/bin/pip install jax optax numpy
    env/bin/python body.py walk        # or cross, turn, drive, all; --steps N; walk --on goes on from the last
    env/bin/python talk.py train       # talk.py show: what it learns from; say: what it says; check: how much of it is right
    env/bin/python pack.py             # -> public/assets/brain/people.json, people.bin

The numbers go to `out/` (or `$BRAIN_OUT`), which isn't kept in the repository. A processor is enough: about an hour in all.
Port Halvern keeps its own written lines, and everything falls back on the older rules till the model has loaded.

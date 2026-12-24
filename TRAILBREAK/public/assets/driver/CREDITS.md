# The people: the drivers, and those about the camps

**Arjun** (`man.glb`) is "indian man" by madmak21199,
https://sketchfab.com/3d-models/0304e3ede6f346adbe92439042ee7758, from Sketchfab, used under the Creative Commons
Attribution 4.0 license (https://creativecommons.org/licenses/by/4.0/), modified: converted for real-time use for
NIGHTSHIFT (animations removed, textures re-encoded as WebP, geometry compressed with meshoptimizer); and by the game as it
loads him: his eyelids made to close, the skin of his hands brought to the colour of his face.

**The other nine** are from the Microsoft Rocketbox avatar library, https://github.com/microsoft/Microsoft-Rocketbox,
used under the MIT License (below), converted by `tools/people.mjs`: one skeleton with standard names, the face's own
bones folded into the head, nine shapes of the face kept (the blink, four of the mouth, a smile, a frown, the brows up, the
eyes narrowed), the shine as roughness with what is skin, hair and cloth marked beside it, textures as WebP, geometry
compressed with meshoptimizer. The names are the game's.

| Driver | File | Rocketbox avatar |
| --- | --- | --- |
| Freya | `freya.glb` | Female_Adult_04 |
| Tomas | `tomas.glb` | Delivery_Male_01 |
| Amara | `amara.glb` | Business_Female_01 |
| Kenji | `kenji.glb` | Male_Adult_10 |
| Walter | `walter.glb` | Male_Adult_05 |
| Nina | `nina.glb` | Female_Adult_08 |
| Marcus | `marcus.glb` | Male_Adult_12 |
| Zoe | `zoe.glb` | Female_Adult_12 |
| Ravi | `ravi.glb` | Wood_Male_01 |

**The people about the camps, the villages and in their own trucks** are from the same library, under the same license,
converted the same way. The game makes each of them somebody of their own as it loads them (`src/game/Looks.js`,
`src/render/Individual.js`): the shape of the face, the skin, hair, beard and eyes, the build, the colours of the clothes,
and hats, scarves, glasses, gloves and packs of its own making.

| File | Rocketbox avatar |
| --- | --- |
| `sawyer.glb` | Construction_Male_01 |
| `foreman.glb` | Construction_Male_02 |
| `fitter.glb` | Construction_Male_03 |
| `dungarees.glb` | Construction_Male_04 |
| `hivis.glb` | Construction_Male_08 |
| `engineer.glb` | Construction_Female_01 |
| `guard.glb` | Police_Male_01 |
| `warden.glb` | Security_Male_01 |
| `patrol.glb` | Security_Female_01 |
| `rescuer.glb` | Medical_Female_03 |
| `medic.glb` | Medical_Male_02 |
| `clerk.glb` | Business_Male_06 |
| `teacher.glb` | Business_Female_02 |
| `elder.glb` | Male_Adult_03 |
| `curls.glb` | Male_Adult_04 |
| `trader.glb` | Male_Adult_07 |
| `ponytail.glb` | Male_Adult_09 |
| `knit.glb` | Male_Adult_13 |
| `uncle.glb` | Male_Adult_14 |
| `kurta.glb` | Male_Adult_15 |
| `anorak.glb` | Male_Adult_17 |
| `hood.glb` | Male_Adult_18 |
| `sheikh.glb` | Male_Adult_19 |
| `hoodie.glb` | Male_Adult_20 |
| `keffiyeh.glb` | Male_Adult_21 |
| `aunt.glb` | Female_Adult_02 |
| `hijab.glb` | Female_Adult_06 |
| `cardigan.glb` | Female_Adult_09 |
| `abaya.glb` | Female_Adult_10 |
| `bun.glb` | Female_Adult_11 |
| `shawl.glb` | Female_Adult_14 |
| `longhair.glb` | Female_Adult_15 |

The game lays a seat belt on each of them and poses them (seated, their arms reaching the steering wheel, their fingers
round its rim).

## Microsoft Rocketbox license

MIT License

Copyright (c) 2020 Microsoft

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

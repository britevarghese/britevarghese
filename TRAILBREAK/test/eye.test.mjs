// How wide the eye opens on 'low' graphics (render/Eye.js), told without a picture; and what 'low' does with a car's glass.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { eyeFor, shadeAhead } from '../src/render/Eye.js';

test('in the open at noon the picture is as it was; the darker the place, the wider the eye, and never glaring', () => {
  assert.ok(Math.abs(eyeFor({ el: 60 }) - 1) < 1e-9);
  const woods = eyeFor({ shade: 0.8, el: 45 }), cab = eyeFor({ shade: 0.8, cab: true, el: 45 }), dusk = eyeFor({ shade: 0.8, cab: true, sun: 0.2, el: 8 });
  assert.ok(woods > 1.15 && woods < cab && cab < dusk && dusk <= 1.4, `${woods} ${cab} ${dusk}`);
  assert.ok(eyeFor({ sun: 0 }) > 1.1, 'under cloud');
  // (the night's exposure is its own)
  assert.equal(eyeFor({ shade: 1, cab: true, sun: 0, el: -10 }), 1);
});

test('the shade is told along the way one looks, most by where one is', () => {
  const wood = (x, z) => (z > 5 ? 1 : 0); assert.equal(shadeAhead(() => 0.5, 3, 4, 0, 1), 0.5);
  const into = shadeAhead(wood, 0, 0, 0, 1), out = shadeAhead(wood, 0, 0, 0, -1); assert.equal(out, 0); assert.ok(into > 0.6 && into < 0.8, `${into}`);
});

test('glass shuts out as much light drawn straight onto the screen as it does with post-processing', () => {
  const T = readFileSync(new URL('../src/render/TruckModel.js', import.meta.url), 'utf8'); assert.match(T, /#if defined\( TONE_MAPPING \) && NUM_DIR_LIGHTS > 1\s+gl_FragColor\.a = 1\.0 - pow\( clamp\( 1\.0 - gl_FragColor\.a, 0\.0, 1\.0 \), 0\.4545 \);/);
  // a white sky through a pane of 0.38: as the screen's number, about the same either way
  const a = 0.38, low = 1 - (1 - (1 - a) ** 0.4545), right = (1 - a) ** (1 / 2.2); assert.ok(Math.abs(low - right) < 0.01); assert.ok(1 - a < right - 0.15, 'as it was: darker by far');
});

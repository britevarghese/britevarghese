// Make package.json build a small TRAILBREAK of a given version, for trying the installer and the updates on in minutes:
// node test/small.cjs <version>. The game's pages and code without its models, pictures and maps, and 150 MB of nothing in
// their place (an install takes long enough to be seen). Only for the workflow's own checkout: nothing is put back.
'use strict';
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), file = path.join(root, 'package.json'), p = JSON.parse(fs.readFileSync(file, 'utf8'));
p.version = process.argv[2];
const pub = p.build.extraResources.find((r) => r.to === 'game/public'); pub.filter = ['**/*', '!assets/**'];
fs.mkdirSync(path.join(root, 'filler'), { recursive: true });
if (!fs.existsSync(path.join(root, 'filler', 'a.bin'))) for (const n of ['a', 'b', 'c']) fs.writeFileSync(path.join(root, 'filler', `${n}.bin`), crypto.randomBytes(50e6));
if (!p.build.extraResources.some((r) => r.to === 'filler')) p.build.extraResources.push({ from: 'filler', to: 'filler' });
fs.writeFileSync(file, JSON.stringify(p, null, 2));

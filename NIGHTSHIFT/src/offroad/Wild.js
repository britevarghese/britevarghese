// The country off the road, close by: its ground (Patch.js), what is seen of it (WildView.js) and the 4x4s on it (Rig.js, fetched when there's one to
// drive). KeralaWorld has it as `wild`: whoever asks the world for the ground's height gets it with the humps and the ruts.
import { Patch } from './Patch.js';
import { WildView } from './WildView.js';
import { Deck } from './Deck.js';
import { Flora } from './Flora.js';
import { Beasts } from './Beasts.js';

export class Wild {
  constructor(game, world) { this.game = game; this.world = world; this.patch = new Patch(world); this.off = game.rm.backend === 'webgpu';   /* (its ground is drawn by WebGL's shaders) */ this.mod = null; this.ground = null; this.rigs = new Map(); world.wild = this; this._at = []; this.deck = new Deck(game, this); this.view = this.flora = this.beasts = null; this.level = ''; if (!this.off) this.setPreset(game.preset); }
  // all of it there from the start, unseen till it's wanted: its shaders are made with the rest, before one drives off (Game.play), and none in the middle of a drive
  setPreset(p) {
    if (this.off) return; const G = this.game, r = p?.grass?.r || 0, lv = r <= 15 ? 'low' : r <= 21 ? 'medium' : 'high'; if (lv === this.level) return; this.level = lv; this.view?.dispose(); this.flora?.dispose(); for (const q of [this.patch.rowsC, this.patch.rowsF]) q.fill(1);
    this.view = new WildView(G.scene, this.world.M, this.patch, { low: lv === 'low' }); this.flora = new Flora(G.scene, this.patch, this.view, { low: lv === 'low', high: lv === 'high' }); if (!this.beasts) { this.beasts = new Beasts(G, this, { quality: lv }); this.beasts._bring('chital'); } else { this.beasts.quality = lv; this.beasts.view?.setQuality(lv); }
  }
  /** Is the ground's own lie at (x, z) worked out yet (or never to be: too far off)? */
  knows(x, z) { if (this.off) return true; const f = this.game.focusState; return Math.max(Math.abs(x - f.x), Math.abs(z - f.z)) > 100 || this.patch.farC > Math.max(Math.abs(x - f.x), Math.abs(z - f.z)) + 2; }
  /** The ground at (x, z), h what it'd be without the humps and the ruts of open country. */
  over(x, z, h) { return this.off ? h : this.patch.over(x, z, h); }
  /** Is it the new ground that's seen and stood on at (x, z), not the map's own with what's laid on it? */
  lies(x, z) { return !this.off && this.patch.lies(x, z); }
  /** Once a picture: the ground kept worked out round whoever's played. */
  update(dt) {
    const G = this.game, f = G.focusState; this.deck.update(dt, G.state.mode === 'drive' && !G.story?.cinema?.active); if (!f || this.off || !this.world.tileAt(f.x, f.z)?.ready) return; const P = this.patch, wet = this.world.wet || 0;
    P.wet = wet; const quick = f.vx * f.vx + f.vz * f.vz > 150 && !(f.soft > 0.2); P.update(f.x, f.z, f.y, P.farC > 40 ? 1.2 : 4, !quick); this.ground?.tick(wet);
    // (soft mud runs back into its ruts, but not under a car)
    if (this.ground && P.ruts.fresh.size) { const L = this._at; L.length = 0; L.push(f); this.ground.settle(Math.min(dt, 0.1), L); }
    this.view.update(dt, f, P); this.flora.update(dt, f, G.camera, G.onFoot?.active ? null : G.player); if (G.state.mode === 'drive' || G.state.mode === 'cutscene') this.beasts.update(dt, f);
    const v = G.player; if (v?.physics.rigId && !this.mod && !this._load) this._load = import('./Rig.js').then((m) => { this.mod = m; this.ground = new m.RigGround(this.world, P); this.ground.tick(wet); }).catch((e) => console.error('[Wild] ' + e.message));
  }
  /** The simulation of car V (VehiclePhysics), if it has one and it's here yet. */
  rig(V) { if (!this.mod) return null; if (!V.rig) V.rig = new this.mod.Rig(V, V.rigId, this.ground); return V.rig; }
  /** Is it off the tar, on ground that's been worked out? */
  takes(V) { const s = V.s; return !this.off && (s.soft || 0) >= 0.5 && s.onGround && this.patch.known(s.x, s.z, 3.5); }
}

#!/usr/bin/env python3
# The drivers: a small network with its foot on the pedals of every car, auto, bike, bus and lorry, trained in a simulator (this file) and built into the game (src/ai/DriveNet.js; used by src/ai/Driver.js with the same sums).
# It reads the road as a driver does: how sharp the bends are over the next 80 m, what's ahead (a vehicle, a red light, somebody crossing), how fast that comes nearer and whether it brakes, how fast one may go;
# and has learnt from 40-second drives, thousands of them, to get on well and smoothly: slow before the bend, not in it; off the pedal early; a proper distance; no jerk. By age and nerve each a little differently.
#
#   pip install torch;  python3 tools/brain/driver.py train [minutes] [--on: from where it was]     then   python3 tools/brain/driver.py test
import base64, os, sys, time
import torch
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); OUT = os.path.join(ROOT, 'src/ai/DriveNet.js'); PT = os.path.join(os.path.dirname(__file__), 'out', 'driver.pt')
torch.manual_seed(3); torch.set_num_threads(4); DT = 0.2; N_IN, N_H = 19, 24
CELL = 4.0; WIN = [(0, 2), (2, 4), (4, 7), (7, 11), (11, 15), (15, 20)]; NEAR = torch.tensor([1.0, 8.0, 16.0, 28.0, 44.0, 60.0]); ALAT = 2.2; VTOP = 25.0

class Net(torch.nn.Module):
    def __init__(s): super().__init__(); s.a = torch.nn.Linear(N_IN, N_H); s.b = torch.nn.Linear(N_H, N_H); s.c = torch.nn.Linear(N_H, 1)
    def forward(s, x): return s.c(torch.tanh(s.b(torch.tanh(s.a(x)))))[:, 0]
def foot(o, K): return torch.where(o > 0, torch.tanh(o) * K, torch.tanh(o * 0.4) * 8)

def roads(n, cells=170):
    # stretches of straight and bend: village lanes with corners one creeps round, main roads that sweep; as sharp as the map's
    k = torch.zeros(n, cells); town = torch.rand(n)
    for i in range(n):
        c = 0; t = town[i].item()
        while c < cells:
            c += int(1 + torch.rand(1).item() ** 1.5 * (34 if t > 0.5 else 14)); l = int(1 + torch.rand(1).item() * 6); r = 3.2 * (60 if t > 0.5 else 30) ** (torch.rand(1).item()); k[i, c:c + l] = min(1 / r, 1.75 / (l * CELL)); c += l
    return k
def look(R, s, idx):
    # the sharpest bend in each stretch ahead, as the speed that's comfortable in it
    j = (s / CELL).long(); out = []
    for a, b in WIN: out.append(R[idx[:, None], (j[:, None] + torch.arange(a, b)).clamp(max=R.shape[1] - 1)].max(1).values)
    k = torch.stack(out, 1); return torch.sqrt(ALAT / k.clamp(min=ALAT / VTOP ** 2))
def sees(v, want, vc, gap, dv, a0, la, who, K, rain):
    g = gap.clamp(0, 80); need = ((v[:, None] ** 2 - vc ** 2) / (2 * NEAR)).max(1).values.clamp(0, 6)
    return torch.cat([torch.stack([v / 8 - 1, (want - v) / 5], 1), ((vc - v[:, None]) / 5).clamp(-2, 2), torch.stack([torch.log1p(g) / 2 - 1, (dv / 4).clamp(-3, 5), (g - v * 1.2).clamp(-10, 30) / 10, (dv.clamp(min=0) ** 2 / (2 * (g - 1.5).clamp(min=0.5))).clamp(0, 9) / 3, a0 / 3, (la / 3).clamp(-2, 1), who[:, 0], who[:, 1], K - 1.6, rain, need / 3], 1)], 1)

def world(n):
    who = torch.stack([(18 + 60 * torch.rand(n) - 50) / 25, torch.rand(n) * 2 - 1], 1); W = dict(R=roads(n), who=who, K=0.9 + 2.0 * torch.rand(n), rain=(torch.rand(n) < 0.2).float() * torch.rand(n), want=3 + 17 * torch.rand(n) ** 1.2)
    W['on'] = torch.rand(n) < 0.6; W['gap'] = 4 + 90 * torch.rand(n) ** 1.5; W['stop'] = torch.where(torch.rand(n) < 0.6, 20 + 300 * torch.rand(n), torch.full((n,), 1e5)); W['green'] = 4 + 22 * torch.rand(n); W['seen'] = 18 + 60 * torch.rand(n)
    open_ = torch.rand(n) < 0.3; W['R'] = W['R'] * (~open_).float()[:, None]; W['on'] &= ~open_; W['stop'] = torch.where(open_, torch.full((n,), 1e5), W['stop']); return W   # (three in ten: an open road, to use it)
def drive(net, n, T=200, W=None, rule=False):
    W = W or world(n); idx = torch.arange(n); R, who, K, rain, want = W['R'], W['who'], W['K'], W['rain'], W['want']; v = want * torch.rand(n) * 0.95; vc = look(R, torch.zeros(n), idx); v = torch.minimum(v, vc[:, 0]); s = torch.zeros(n); a = torch.zeros(n); a0 = torch.zeros(n)
    lv = (v + torch.randn(n) * 1.5).clamp(min=0); gap0 = torch.maximum(W['gap'], v * v / 6 + 3); ls = torch.where(W['on'], gap0, torch.full((n,), 1e4)); goal = want * (0.4 + 0.7 * torch.rand(n)); wait = torch.zeros(n); lave = torch.zeros(n); mem = None
    al_lim = (2.7 + 0.6 * who[:, 1] - 0.2 * who[:, 0]) * (1 - 0.3 * rain); head = 1.25 - 0.35 * who[:, 1] + 0.15 * who[:, 0] + 0.5 * rain; loss = 0; M = dict(hard=0, bend=0, hit=0, dist=0, jerk=0, close=0); hb = torch.zeros(n, dtype=torch.bool); bb = hb.clone(); hh = hb.clone(); pa = a
    for t in range(T):
        # the one ahead: goes, brakes, stops, drives on; bends slow it as well
        nw = torch.rand(n) < 0.012; want = torch.where(nw, 2 + 18 * torch.rand(n) ** 1.2, want)   # (another road, a tight squeeze, a speed breaker)
        ch = torch.rand(n) < 0.02; goal = torch.where(ch, want * (torch.rand(n) * 1.25 - 0.2).clamp(min=0), goal); lr = R[idx, (ls / CELL).long().clamp(max=R.shape[1] - 1)]; lg = torch.minimum(goal, torch.sqrt(2.6 / lr.clamp(min=2.6 / VTOP ** 2))); la = ((lg - lv) * 1.1).clamp(-4.2 if t % 50 < 6 else -2.6, 1.8); lv2 = (lv + la * DT).clamp(min=0); la = (lv2 - lv) / DT; lv = lv2; ls = ls + lv * DT
        far_ = W['stop'] - s; W['on2'] = W.get('on2', torch.zeros(n, dtype=torch.bool)) | ((far_ < W['seen']) & (far_ > v.detach() ** 2 / 6 + v.detach() * 0.5 + 2)); red = (s < W['stop'] + 1) & (W['green'] > 0) & W['on2'];   # (nobody is asked to stop where they couldn't any more: then they're through)
        W['green'] = W['green'] - DT * (W['stop'] - s < W['seen']).float()
        g1, g2 = ls - s, torch.where(red, W['stop'] - s, torch.full((n,), 1e4)); lead = g1 < g2; gap = torch.minimum(g1, g2); ov = torch.where(lead, lv, torch.zeros(n)); oa = torch.where(lead, la, torch.zeros(n)); now = (gap, v - ov, oa); mem = mem or now; sg, sd, sa = mem; mem = now   # (seen a fifth of a second ago)
        vc = look(R, s.detach(), idx)
        if rule: b = 3.5; ss = 2.2 + (v * 1.3 + v * (v - ov) / (2 * (2.2 * b) ** 0.5)).clamp(min=0); vb = torch.minimum(want, torch.sqrt(torch.where(vc < VTOP - 1, torch.tensor(7.5), torch.tensor(VTOP)) ** 2 + 6 * (NEAR - 1)).min(1).values); u = (2.2 * (1 - (v / vb.clamp(min=0.1)) ** 4 - (ss / gap.clamp(min=0.1)) ** 2)).clamp(-9, 2.2)
        else: u = foot(net(sees(v, want, vc, sg, sd, a0, sa, who, K, rain)), K)
        a0 = u; a = a + (u - a) * 0.6; nv = v + a * DT; a = torch.where(nv < 0, -v / DT, a); v = nv.clamp(min=0); s = s + v * DT; gap = gap - (v - ov) * 0
        k = R[idx, (s / CELL).long().clamp(max=R.shape[1] - 1)]; al = v * v * k; j = (a - pa) / DT; star = 2.0 + v * head
        l = torch.relu(al / al_lim - 0.95) ** 2 * 14 + torch.relu((want - v) / (want + 2)) ** 2 * 4.5 + torch.relu(want - v) / (want + 2) * 1.2 + torch.relu(v - want * 1.04) ** 2 * 0.5 + (a / 2) ** 2 * 0.10 + torch.relu(-a - 2.2) ** 2 * 0.7 + j ** 2 * 0.012 + (torch.relu(star - gap) / star) ** 2 * 3 + torch.relu(1.0 - gap) ** 2 * 14
        loss = loss + l.clamp(max=60).mean(); pa = a
        with torch.no_grad(): h = (a < -4); M['hard'] += (h & ~hb).sum().item(); hb = h | (hb & (a < -1.5)); h = al > 3.6; M['bend'] += (h & ~bb).sum().item(); bb = h | (bb & (al > 2)); h = gap < 0; M['hit'] += (h & ~hh).sum().item(); hh = h; M['dist'] += v.sum().item() * DT; M['jerk'] += (j ** 2).mean().item() / T
    return loss / T, M
def say(name, M, n, T=200): k = M['dist'] / 1e4; print(f"{name}: {M['dist'] / (n * T * DT) * 3.6:.1f} km/h · in 10 km: braked hard {M['hard'] / k:.1f}, too fast in a bend {M['bend'] / k:.1f}, ran into the one ahead {M['hit'] / k:.2f} · jerk {M['jerk'] ** 0.5:.2f}", flush=True)
def train(minutes, on=False):
    net = Net()
    if on: net.load_state_dict(torch.load(PT))   # (from what it knows already)
    opt = torch.optim.Adam(net.parameters(), 4e-3); t0 = time.time(); it = 0
    while time.time() - t0 < minutes * 60:
        f = (time.time() - t0) / (minutes * 60); T = 200 if on else 60 if f < 0.15 else 120 if f < 0.4 else 200
        for g in opt.param_groups: g['lr'] = (2.5e-3 if on else 4e-3) * (1 - f) ** 1.3 + 5e-5
        l, M = drive(net, 384, T); opt.zero_grad(); l.backward(); torch.nn.utils.clip_grad_norm_(net.parameters(), 1.0); opt.step(); it += 1
        if it % 40 == 0: print(f'{time.time() - t0:5.0f} s  {l.item():.3f}  ', end=''); say('', M, 384, T)
    os.makedirs(os.path.dirname(PT), exist_ok=True); torch.save(net.state_dict(), PT); return net
def write(net):
    q = torch.cat([p.detach().flatten() for p in (net.a.weight, net.a.bias, net.b.weight, net.b.bias, net.c.weight, net.c.bias)]); k = q.abs().max().item(); b = (q / k * 32767).round().short().numpy().tobytes()
    open(OUT, 'w').write("// The drivers' network (tools/brain/driver.py): %d inputs, %d, %d, the foot. Trained, not written: don't edit.\nexport const DRIVE = { n: [%d, %d, %d, 1], k: %.6f, w: '%s' };\n" % (N_IN, N_H, N_H, N_IN, N_H, N_H, k, base64.b64encode(b).decode())); print(os.path.getsize(OUT), 'bytes,', len(q), 'numbers')
if __name__ == '__main__':
    if sys.argv[1:2] == ['train']: net = train(float(sys.argv[2]) if len(sys.argv) > 2 else 10, '--on' in sys.argv)
    else: net = Net(); net.load_state_dict(torch.load(PT))
    with torch.no_grad():
        for rule in (True, False): torch.manual_seed(99); _, M = drive(net, 2500, rule=rule); say('by the old rule' if rule else 'the trained one ', M, 2500)
    write(net)

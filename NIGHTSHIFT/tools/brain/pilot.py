#!/usr/bin/env python3
# The pilots: a small network that flies the approach and the landing, trained in a flight simulator (this file) and built into the game (src/air/PilotNet.js; flown by src/air/Pilot.js with the same sums).
# It sees what a pilot does - how far off the glide path and the centre line, how fast it's sinking and drifting, speed, attitude, height - and moves elevator, ailerons, rudder and throttles.
# Trained by flying: thousands of approaches at once through wind, gusts and shear, the error of each carried back through the whole flight to what the hands did.
#
#   pip install torch;  python3 tools/brain/pilot.py train [minutes]     then   python3 tools/brain/pilot.py test
import base64, json, math, os, sys, time
import torch
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); OUT = os.path.join(ROOT, 'src/air/PilotNet.js'); PT = os.path.join(os.path.dirname(__file__), 'out', 'pilot.pt')
torch.manual_seed(5); torch.set_num_threads(4); G = 9.81; DT = 0.1; N_IN, N_H, N_OUT = 14, 26, 4
# (approach speed, m/s; how the engines spool up, s; the most and the least they push, in g; roll and pitch rates, rad/s)
KINDS = torch.tensor([[69.0, 2.6, 0.30, 0.02, 0.24, 0.10], [56.0, 0.9, 0.34, 0.01, 0.30, 0.12]])

class Net(torch.nn.Module):
    def __init__(s): super().__init__(); s.a = torch.nn.Linear(N_IN, N_H); s.b = torch.nn.Linear(N_H, N_H); s.c = torch.nn.Linear(N_H, N_OUT)
    def forward(s, x): return torch.tanh(s.c(torch.tanh(s.b(torch.tanh(s.a(x))))))

def glide(d): return 0.0524 * d - 0.0 * d            # the slope, d: how far before the point where it meets the runway
AIM = 300.0                                           # that point, past the runway's start
def sees(S, K):
    # S: d (to the aim point), c, h, v, gam, chi, phi, th, p, q, T, psi (nose off the runway's way), hd, cd (the last seen sink and drift)
    d, c, h, v, gam, chi, phi, th, p, q, T, psi, hd, cd = S.unbind(1); vr = K[:, 0]
    e = (h - glide(d.clamp(min=0))) / (6 + 0.018 * d.clamp(min=0)); near = torch.exp(-h / 9)
    return torch.stack([torch.tanh(e) * (1 - near), hd / 4 + 0.9, near, torch.tanh(h / 40), (v - vr) / 6, th * 8, q * 12, torch.tanh(c / (5 + 0.012 * d.clamp(min=0))), cd / 5, phi * 5, p * 5, T * 6 - 0.8, psi * 8, chi * 8], 1)
def fly(S, K, u, W):
    # one step: u the hands (-1..1): elevator, ailerons, throttles, rudder; W: wind along, across, up (m/s, against it / to the right / rising)
    d, c, h, v, gam, chi, phi, th, p, q, T, psi, hd, cd = S.unbind(1); vr, tau, tmax, tmin, pm, qm = K.unbind(1); r = v / vr
    q = q + (u[:, 0] * qm - q) * DT / 0.45; th = (th + q * DT).clamp(-0.25, 0.35); p = p + (u[:, 1] * pm - p) * DT / 0.35; phi = (phi + p * DT).clamp(-0.6, 0.6); T = T + ((u[:, 2] * 0.5 + 0.5) * (tmax - tmin) + tmin - T) * DT / tau
    al = th - gam + W[:, 2] / v; ge = 1 + 0.09 * torch.exp(-h.clamp(min=0) / 9); n = r * r * (0.62 + al * 5.4) * ge; dr = 0.075 * r * r + 0.052 * n * n / (r * r)
    v = v + (T - dr - torch.sin(gam)) * G * DT; gam = (gam + G / v * (n * torch.cos(phi) - torch.cos(gam)) * DT).clamp(-0.3, 0.3); chi = (chi + G / v * n * torch.sin(phi) * DT).clamp(-0.6, 0.6)
    psi = psi + (chi - psi) * DT / 0.8 + u[:, 3] * 0.09 * torch.exp(-h.clamp(min=0) / 14) * DT * 4
    hd = v * torch.sin(gam) + W[:, 2] * 0.5; cd = v * torch.sin(chi) + W[:, 1]; d = d - (v * torch.cos(gam) - W[:, 0]) * DT; c = c + cd * DT; h = h + hd * DT
    return torch.stack([d, c, h, v, gam, chi, phi, th, p, q, T, psi, hd, cd], 1)
def start(n, far=None):
    k = (torch.rand(n) < 0.4).long(); K = KINDS[k]; d = far if far is not None else 400 + 8200 * torch.rand(n) ** 1.6; z = torch.randn(n, 14); sp = (d / 2500).clamp(0.12, 1.3); h = (glide(d) * (1 + 0.10 * z[:, 0] * sp) + z[:, 1] * 6 * sp).clamp(min=8)
    v = K[:, 0] + z[:, 2] * 3.5; gam = -0.052 + z[:, 3] * 0.015; S = torch.stack([d, z[:, 4] * 60 * sp, h, v, gam, z[:, 5] * 0.05, z[:, 6] * 0.07, gam + 0.075 + z[:, 7] * 0.015, z[:, 8] * 0.02, z[:, 9] * 0.01, 0.12 + z[:, 10] * 0.03, z[:, 11] * 0.04, v * gam, torch.zeros(n)], 1); return S, K
def wind(n, hard=1.0):   # steady, and how it gusts
    a = torch.rand(n, 1); return dict(m=torch.cat([torch.rand(n, 1) * 9 - 2, (torch.rand(n, 1) * 2 - 1) * 8.5, torch.zeros(n, 1)], 1) * hard, s=torch.cat([0.3 + 1.7 * a, 0.3 + 1.7 * a, 0.15 + 0.75 * a], 1) * hard, g=torch.zeros(n, 3))
def blow(W, h):
    tau = torch.tensor([3.2, 2.6, 1.3]); W['g'] = W['g'] * (1 - DT / tau) + torch.randn_like(W['g']) * W['s'] * torch.sqrt(2 * DT / tau); return W['m'] * (0.55 + 0.45 * torch.tanh(h.clamp(min=0) / 120))[:, None] + W['g'] * torch.tensor([1.0, 1.0, 1.0]) * torch.tanh(h.clamp(min=0) / 6)[:, None]
def want_sink(h, vr, gs): return -torch.minimum(gs * 0.0524, 0.62 + h.clamp(min=0) / 4.6)

def train(minutes):
    net = Net(); opt = torch.optim.Adam(net.parameters(), 3e-3); t0 = time.time(); it = 0; best = 1e9
    while time.time() - t0 < minutes * 60:
        f = min(1.0, (time.time() - t0) / (minutes * 60)); n = 320; far = None
        if it % 2: far = 500 + 900 * torch.rand(n)   # (every other round the last of it, down on to the wheels)
        for gq in opt.param_groups: gq['lr'] = 3e-3 * (1 - f) ** 1.2 + 6e-5
        S, K = start(n, far); W = wind(n, min(1.0, 0.25 + f * 1.6)); loss = 0; live = torch.ones(n); pu = torch.zeros(n, 4)
        for t in range(230):
            u = net(sees(S, K)); w = blow(W, S[:, 2]).detach(); S = fly(S, K, u, w); d, c, h, v, gam, chi, phi, th, p, q, T, psi, hd, cd = S.unbind(1); near = torch.exp(-h.clamp(min=0) / 9); dc = d.clamp(min=0)
            gs = v - w[:, 0]; e = (h - glide(dc)) / (6 + 0.018 * dc); ws = want_sink(h, K[:, 0], gs); l = (1 - near) * (e ** 2 * 1.6).clamp(max=6) + ((hd - ws) / 1.1) ** 2 * (0.12 + 1.6 * near) + ((v - K[:, 0]) / 4) ** 2 * (0.35 * (1 - near)) + ((v - K[:, 0] + 3) / 6) ** 2 * 0.12 * near
            l = l + ((c / (4 + 0.012 * dc)) ** 2).clamp(max=9) * 0.8 + (cd / 4) ** 2 * (0.05 + 0.25 * near) + (phi / 0.16) ** 2 * (0.05 + 0.9 * near) + ((phi.abs() - 0.42).clamp(min=0) * 20) ** 2 + (psi / 0.06) ** 2 * 0.9 * near ** 2 + ((u - pu) ** 2 * torch.tensor([1.2, 0.8, 0.5, 0.4])).sum(1) * 0.5 + (q / 0.05) ** 2 * 0.03 + (torch.relu(-(th - 0.02)) / 0.03) ** 2 * near ** 2 + (torch.relu(th - 0.17) / 0.03) ** 2
            loss = loss + (l * live).sum() / n; live = live * (h > 0).float(); pu = u; S = torch.where((live > 0)[:, None], S, S.detach())
            if live.sum() < 1: break
        loss = loss / 100; opt.zero_grad(); loss.backward(); torch.nn.utils.clip_grad_norm_(net.parameters(), 1.0); opt.step(); it += 1
        if it % 60 == 0: print(f'{time.time() - t0:5.0f} s  round {it}  {loss.item():.3f}', flush=True)
    os.makedirs(os.path.dirname(PT), exist_ok=True); torch.save(net.state_dict(), PT); return net

@torch.no_grad()
def test(net, n=3000, hard=1.0, say=True, seed=77):
    torch.manual_seed(seed); far = torch.full((n,), 8200.0); S, K = start(n, far); W = wind(n, hard); done = torch.zeros(n, dtype=torch.bool); R = torch.zeros(n, 6); worst = torch.zeros(n)
    for t in range(2600):
        P = S; S = fly(S, K, net(sees(S, K)), blow(W, S[:, 2])); down = (S[:, 2] <= 0) & ~done; R[down] = torch.stack([AIM - S[down, 0], S[down, 1], S[down, 12], S[down, 6] * 57.3, S[down, 11] * 57.3, S[down, 7] * 57.3], 1); done |= down; m = ~done & (S[:, 2] > 40) & (S[:, 0] < 5000); worst[m] = torch.maximum(worst[m], (S[m, 2] - glide(S[m, 0])).abs()); S = torch.where(done[:, None], P, S)
        if done.all(): break
    ok = done & (R[:, 0] > 60) & (R[:, 0] < 950) & (R[:, 1].abs() < 9) & (R[:, 2] > -2.6) & (R[:, 3].abs() < 5) & (R[:, 5] > -0.5); soft = ok & (R[:, 2] > -1.6)
    if say: q = lambda x: ' / '.join(f'{v:.1f}' for v in torch.quantile(x, torch.tensor([0.05, 0.5, 0.95])).tolist()); print(f'wind x{hard}: {n} approaches from 8.2 km: down {done.float().mean() * 100:.1f} %, safely {ok.float().mean() * 100:.1f} %, softly {soft.float().mean() * 100:.1f} %\n   5 % / middle / 95 %: down at {q(R[:, 0])} m · off the line {q(R[:, 1])} m · sink {q(R[:, 2])} m/s · bank {q(R[:, 3])} deg · nose off {q(R[:, 4])} deg · nose up {q(R[:, 5])} deg · furthest off the slope {q(worst)} m')
    return ok.float().mean().item()
def write(net):
    q = torch.cat([p.detach().flatten() for p in (net.a.weight, net.a.bias, net.b.weight, net.b.bias, net.c.weight, net.c.bias)]); k = q.abs().max().item(); b = (q / k * 32767).round().short().numpy().tobytes()
    open(OUT, 'w').write("// The pilots' network (tools/brain/pilot.py): %d inputs, %d, %d, %d hands. Trained, not written: don't edit.\nexport const PILOT = { n: [%d, %d, %d, %d], k: %.6f, w: '%s' };\n" % (N_IN, N_H, N_H, N_OUT, N_IN, N_H, N_H, N_OUT, k, base64.b64encode(b).decode())); print(os.path.getsize(OUT), 'bytes,', len(q), 'numbers')
if __name__ == '__main__':
    if sys.argv[1:2] == ['train']: net = train(float(sys.argv[2]) if len(sys.argv) > 2 else 10)
    else: net = Net(); net.load_state_dict(torch.load(PT))
    for h in (0.0, 0.5, 1.0, 1.4): test(net, hard=h)
    write(net)

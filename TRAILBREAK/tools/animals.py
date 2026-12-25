#!/usr/bin/env python3
"""The animals' bodies: from their models to the game's own files, all on one skeleton (src/render/Wild.js draws them).

usage: python3 tools/animals.py <download dir> public/assets/wild [species ...]        (needs Blender's bpy, numpy, Pillow)

<download dir> holds a folder for each model listed in public/assets/wild/CREDITS.md. Each body is taken standing at rest,
turned to face +z with y up, scaled to life (its shoulder's height in m), and its skin's weights carried over from the
bones it came with to the game's 32 (BONES). It is written at three levels of detail, with one picture for all of it; a coat
painted here over the model's own where it asks for one (a tiger's stripes on a leopard's body, a chital's spots on a doe's).
"""
import json, math, os, sys
import numpy as np
from PIL import Image

BONES = ['hips', 'spine', 'chest', 'neck1', 'neck2', 'head', 'jaw', 'tail1', 'tail2', 'tail3', 'FL1', 'FL2', 'FL3', 'FR1', 'FR2', 'FR3', 'BL1', 'BL2', 'BL3', 'BR1', 'BR2', 'BR3',
         'earL', 'earR', 'T1', 'T2', 'T3', 'T4', 'T5', 'wingL', 'wingR', 'horn']
IX = {b: i for i, b in enumerate(BONES)}
# (Blender's x, y, z to the game's: the way each model faces)
AX = {'-y': lambda p: np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1), '+y': lambda p: np.stack([-p[:, 0], p[:, 2], p[:, 1]], 1), 'z': lambda p: p.copy()}


def legs(f, b, L, R):
    """f, b: the source's three bones of a front and a hind leg, {s} its side's name."""
    out = {}
    for s, n in ((L, 'L'), (R, 'R')):
        for k in range(3):
            for x in f[k].split('|'): out[x.replace('{s}', s)] = f'F{n}{k + 1}'
            for x in b[k].split('|'): out[x.replace('{s}', s)] = f'B{n}{k + 1}'
    return out


E = lambda n: f'Bone.{n:03d}_Armature.001'
CAT = {'b_root_02': 'hips', 'b_spine_bn_skn_01_03': 'hips', 'b_spine_bn_skn_02_04': 'spine', 'b_spine_bn_skn_03_05': 'spine', 'b_spine_bn_skn_04_06': 'chest', 'b_spine_bn_skn_05_07': 'chest',
       'b_R_scapula_08': 'chest', 'b_L_scapula_019': 'chest', 'b_R_F_Leg_01_09': 'FR1', 'b_R_F_leg_02_010': 'FR2', 'b_L_F_Leg_01_020': 'FL1', 'b_L_F_Leg_02_021': 'FL2',
       'b_R_B_leg_01_053': 'BR1', 'b_R_B_leg_02_054': 'BR2', 'b_L_B_Leg_01_063': 'BL1', 'b_L_B_Leg_02_064': 'BL2', '~b_R_F_': 'FR3', '~b_L_F_': 'FL3', '~b_R_B_': 'BR3', '~b_L_B_': 'BL3',
       'b_neck_bn_skn_01_030': 'neck1', 'b_neck_bn_skn_02_031': 'neck1', 'b_neck_bn_skn_03_032': 'neck1', 'b_neck_bn_skn_04_033': 'neck2', 'b_neck_bn_skn_05_034': 'neck2',
       'b_jaw_036': 'jaw', '~b_tongue': 'jaw', 'b_lips_lower_041': 'jaw', 'b_L_ear_044': 'earL', 'b_R_ear_045': 'earR',
       'b_tail_01_071': 'tail1', 'b_tail_02_072': 'tail1', 'b_tail_03_073': 'tail1', 'b_tail_04_074': 'tail2', 'b_tail_05_075': 'tail2', 'b_tail_06_076': 'tail2', '~b_tail': 'tail3', '~b_': 'head'}
CATJ = {'chest': 'b_spine_bn_skn_04_06', 'neck1': 'b_neck_bn_skn_01_030', 'neck2': 'b_neck_bn_skn_04_033', 'head': 'b_head_035', 'jaw': 'b_jaw_036', 'hips': 'b_spine_bn_skn_01_03', 'spine': 'b_spine_bn_skn_02_04', 'FL3': 'b_L_F_leg_03_022', 'FR3': 'b_R_F_leg_03_011', 'BL3': 'b_L_B_Leg_03_065', 'BR3': 'b_R_B_leg_03_055', 'tail1': 'b_tail_01_071', 'tail2': 'b_tail_04_074', 'tail3': 'b_tail_07_077'}
DEER = {'Hip': 'hips', 'Backbone': 'spine', 'Backbone.001': 'chest', 'Backbone.002': 'neck1', 'Head': 'head', 'Head_L.001': 'earL', 'Head_R.001': 'earR',
        **legs(['Frontleg_{s}', 'Frontleg_{s}.001', 'Frontleg_{s}.002'], ['Backleg_{s}', 'Backleg_{s}.001', 'Backleg_{s}.002'], 'L', 'R')}
SPECIES = {
    'elephant': dict(file='elephantwalk/elephantwalk.glb', face='-y', high=2.35, tris=(11000, 2600, 620), arm='Armature.001',
                     map={'Bone_Armature.001': 'chest', E(1): 'neck1', E(41): 'head', E(2): 'T1', E(3): 'T2', E(4): 'T3', E(5): 'T4', E(6): 'T5', E(7): 'T5',
                          **{E(n): 'head' for n in (8, 9, 55, 56, 57, 58)}, **{E(n): 'horn' for n in (10, 12, 14, 16, 11, 13, 15, 17)}, **{E(n): 'jaw' for n in (52, 53, 54)},
                          **{E(n): 'earR' for n in (42, 44, 46, 48, 50)}, **{E(n): 'earL' for n in (43, 45, 47, 49, 51)}, E(18): 'chest', E(19): 'spine', E(20): 'hips', E(23): 'hips', E(24): 'hips',
                          E(29): 'BR1', E(31): 'BR2', E(33): 'BR3', E(30): 'BL1', E(32): 'BL2', E(34): 'BL3', E(21): 'chest', E(22): 'chest', E(35): 'FR1', E(37): 'FR2', E(39): 'FR3', E(36): 'FL1', E(38): 'FL2', E(40): 'FL3',
                          E(25): 'tail1', E(26): 'tail1', E(27): 'tail2', E(28): 'tail3'},
                     joint={'chest': E(18), 'neck1': E(1), 'head': E(41), 'neck2': E(41), 'jaw': E(52), 'earL': E(45), 'earR': E(44), 'hips': E(20), 'horn': E(8)}, coat='elephant'),
    'leopard': dict(file='leopard/leopard.glb', face='z', high=0.66, tris=(8200, 2000, 480), map=CAT, joint=CATJ, skip=['Icosphere', 'Object_7']),
    'tiger': dict(file='leopard/leopard.glb', face='z', high=0.98, tris=(8200, 2000, 480), map=CAT, joint=CATJ, skip=['Icosphere', 'Object_7'], coat='tiger', bulk=1.13),
    'chital': dict(file='deer-female/doe.blend', face='-y', high=0.86, tris=(4800, 1500, 420), map=DEER, joint={}, skip=['Plane'], coat='chital', antlers=True, pics={'body': 'doe-body', 'head': 'doe-head'}),
    'sambar': dict(file='old-deer-male/deer1.blend', face='-y', high=1.38, tris=(5600, 1700, 440), map=DEER, joint={}, skip=['Plane.001'], horn=['Horns'], coat='sambar', pics={'Body': 'body', 'Head': 'head', 'Antlers': 'deer-antlers.png'}),
    'boar': dict(file='boar/boar_0.blend', face='+y', high=0.84, tris=(4200, 1300, 380), smooth=1,
                 map={'Hips': 'hips', 'body': 'spine', 'body.001': 'chest', 'body.002': 'neck1', 'head': 'head', 'nose': 'head', 'body.001_L': 'chest', 'body.001_R': 'chest', 'body_L': 'hips', 'body_R': 'hips',
                      **legs(['body.001_{s}.001', 'body.001_{s}.003', 'body.001_{s}.002'], ['body_{s}.001', 'body_{s}.003', 'body_{s}.002'], 'L', 'R'), 'tail': 'tail1', 'tail.001': 'tail1', 'tail.002': 'tail2', 'tail.003': 'tail3', 'ROOT': 'hips'}, joint={'tail1': 'tail.001'}, coat='boar', pics={'Material': 'boar'}),
    'fowl': dict(file='chicken-animated/x/chickenV2.blend', face='-y', high=0.27, tris=(2600, 900, 260), skip=['Cylinder'], biped=True,
                 map={'Hip': 'hips', 'Backbone': 'chest', 'Bone.003': 'neck1', 'Bone.004': 'neck2', '~Head': 'head', 'Bone.006': 'tail1', 'Leg_L.001': 'BL2', 'Leg_R.001': 'BR2', 'Leg_L.002': 'BL3', 'Leg_R.002': 'BR3',
                      **{f'~Finger{k}_{s}': f'B{s}3' for k in (1, 2, 3, 4) for s in 'LR'}}, joint={'BL3': 'Leg_L.002', 'BR3': 'Leg_R.002', 'head': 'Head'}, coat='fowl', pics={'Chicken': 'Chicken-tex', 'Comb': 'Chicken-tex', 'Material': 'Chicken-tex'}),
}
# Bodies made here, of flesh laid along the bones (sculpt): (bone, from, to, radius at each end[, how far it is squashed in
# x, y, z]); those with a third coordinate list are laid on both sides. In life size, the feet on the ground, facing +z.
def both(*L): return [q for b, p0, p1, r0, r1, *s in L for q in ((b.replace('*', 'L'), p0, p1, r0, r1, *s), (b.replace('*', 'R'), [-p0[0], *p0[1:]], [-p1[0], *p1[1:]], r0, r1, *s))]
GAUR = [('hips', (0, 1.24, -.82), (0, 1.27, -.4), .30, .37, (.82, 1, 1)), ('spine', (0, 1.17, -.4), (0, 1.14, .2), .42, .45, (.84, 1, 1)), ('chest', (0, 1.18, .2), (0, 1.14, .72), .45, .38, (.78, 1, 1)),
        ('chest', (0, 1.56, .62), (0, 1.5, .0), .17, .11, (.6, 1, 1)), ('spine', (0, 1.5, .0), (0, 1.42, -.35), .11, .1, (.6, 1, 1)), ('neck1', (0, 1.32, .72), (0, 1.33, 1.05), .31, .23, (.72, 1, 1)), ('neck2', (0, 1.33, 1.05), (0, 1.38, 1.28), .22, .18, (.8, 1, 1)),
        ('neck1', (0, .9, .8), (0, 1.02, 1.12), .11, .09, (.35, 1, 1)), ('head', (0, 1.42, 1.3), (0, 1.16, 1.66), .165, .1, (.92, 1, 1)), ('head', (0, 1.12, 1.71), (0, 1.1, 1.75), .1, .092), ('head', (0, 1.56, 1.3), (0, 1.5, 1.38), .09, .09, (1.25, 1, 1)), ('jaw', (0, 1.24, 1.38), (0, 1.05, 1.68), .09, .055, (.8, 1, 1)),
        *both(('head', (.1, 1.56, 1.3), (.31, 1.53, 1.26), .05, .048), ('head', (.31, 1.53, 1.26), (.47, 1.6, 1.25), .045, .038), ('head', (.47, 1.6, 1.25), (.53, 1.76, 1.28), .036, .025), ('head', (.53, 1.76, 1.28), (.47, 1.92, 1.33), .022, .004), ('ear*', (.15, 1.4, 1.26), (.4, 1.36, 1.16), .035, .055, (1, 1, .4)),
              ('F*1', (.2, 1.12, .62), (.25, .74, .58), .22, .115), ('F*2', (.25, .74, .58), (.24, .42, .62), .11, .068), ('F*3', (.24, .42, .62), (.24, .1, .62), .062, .055), ('F*3', (.24, .055, .64), (.24, .05, .69), .072, .062),
              ('B*1', (.18, 1.2, -.72), (.25, .78, -.56), .29, .15), ('B*2', (.25, .78, -.56), (.23, .47, -.86), .135, .066), ('B*3', (.23, .47, -.86), (.23, .1, -.78), .062, .055), ('B*3', (.23, .055, -.76), (.23, .05, -.71), .072, .062)),
        ('tail1', (0, 1.36, -1.1), (0, 1.1, -1.2), .04, .03), ('tail2', (0, 1.1, -1.2), (0, .8, -1.2), .028, .024), ('tail3', (0, .8, -1.2), (0, .52, -1.18), .03, .045)]
# (the langur's tail: a long even curve, laid in short lengths so it bends without a corner)
def curve(P, r0, r1, bones, n=14):
    P = np.array(P, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; u = np.linspace(0, d[-1], n + 1); Q = np.stack([np.interp(u, d, P[:, k]) for k in range(3)], 1)
    for _ in range(3): Q[1:-1] = (Q[:-2] + 2 * Q[1:-1] + Q[2:]) / 4
    r = lambda k: r0 + (r1 - r0) * k / n
    return [(bones[min(len(bones) - 1, int(k * len(bones) / n))], tuple(Q[k]), tuple(Q[k + 1]), r(k), r(k + 1)) for k in range(n)]
LANGUR = [('hips', (0, .45, -.25), (0, .465, -.17), .082, .084, (.92, 1, 1)), ('spine', (0, .462, -.17), (0, .468, .03), .084, .094, (.88, 1, 1)), ('chest', (0, .465, .03), (0, .46, .165), .1, .092, (.88, 1, 1)), ('neck1', (0, .5, .165), (0, .555, .225), .08, .068), ('neck2', (0, .555, .225), (0, .61, .255), .068, .064),
          ('head', (0, .65, .262), (0, .648, .285), .073, .07, (1, 1, .95)), ('head', (0, .688, .285), (0, .676, .312), .03, .026, (1.5, .8, 1)), ('head', (0, .63, .315), (0, .612, .36), .046, .031, (.95, 1, 1)), ('head', (0, .657, .33), (0, .657, .336), .03, .028, (1.6, .5, 1)), ('jaw', (0, .6, .305), (0, .59, .35), .036, .025),
          *both(('head', (.05, .632, .27), (.062, .606, .262), .036, .028), ('ear*', (.068, .655, .25), (.084, .663, .238), .018, .016, (.5, 1, 1)), ('F*1', (.068, .455, .16), (.084, .275, .135), .05, .03), ('F*2', (.084, .275, .135), (.086, .065, .18), .028, .0175), ('F*3', (.086, .04, .185), (.086, .013, .265), .0175, .0135),
                ('B*1', (.058, .445, -.215), (.092, .265, -.09), .07, .04), ('B*2', (.092, .265, -.09), (.088, .065, -.25), .036, .019), ('B*3', (.088, .042, -.258), (.088, .013, -.13), .0195, .0145)),
          *curve([(0, .49, -.31), (0, .60, -.41), (0, .72, -.51), (0, .81, -.64), (0, .85, -.79), (0, .82, -.94), (0, .72, -1.06)], .021, .0165, ['tail1', 'tail2', 'tail3']), ('tail3', (0, .735, -1.05), (0, .7, -1.08), .02, .021)]
PEA = [('hips', (0, .42, -.1), (0, .45, .02), .085, .1, (.9, 1, 1)), ('chest', (0, .45, .02), (0, .47, .12), .1, .085, (.9, 1, 1)), ('neck1', (0, .5, .15), (0, .64, .20), .055, .033), ('neck2', (0, .64, .20), (0, .80, .19), .031, .024), ('head', (0, .83, .2), (0, .835, .225), .03, .026), ('head', (0, .828, .245), (0, .815, .285), .013, .005),
       *[('head', (.0, .85, .19), (.022 * k, .93, .17 - .01 * abs(k)), .004, .006, (1, 1, 1)) for k in (-1.5, -.5, .5, 1.5)],
       *both(('wing*', (.085, .46, .08), (.06, .42, -.24), .05, .022, (.45, 1, 1)), ('B*1', (.045, .4, -.02), (.055, .3, .04), .05, .03), ('B*2', (.055, .3, .04), (.055, .17, -.03), .026, .012), ('B*3', (.055, .17, -.03), (.055, .02, .0), .0095, .009), ('B*3', (.055, .012, .0), (.055, .01, .065), .008, .005), ('B*3', (.055, .012, .0), (.085, .01, .05), .008, .005), ('B*3', (.055, .012, .0), (.028, .01, .05), .008, .005)),
       ('tail1', (0, .46, -.12), (0, .4, -.42), .07, .085, (1, .45, 1)), ('T1', (0, .4, -.42), (0, .28, -.75), .09, .115, (1, .3, 1)), ('T2', (0, .28, -.75), (0, .16, -1.1), .12, .15, (1, .2, 1)), ('T3', (0, .16, -1.1), (0, .1, -1.5), .155, .15, (1, .14, 1))]
SPECIES.update({
    'gaur': dict(body=GAUR, high=1.72, tris=(6500, 1800, 460), step=.026, soft=.045, coat='gaur'),
    'langur': dict(body=LANGUR, high=.52, tris=(4600, 1300, 380), step=.0075, soft=.011, coat='langur'),
    'peafowl': dict(body=PEA, high=.52, tris=(4200, 1300, 380), step=.008, soft=.009, coat='peafowl', biped=True),
})
# ---- the new countries' (world/maps/norbu.js, slackwater.js, ngurumo.js)
def hoof(b, x, z, r): return ((b, (x, r * .75, z + .01), (x, r * .7, z + .05), r, r * .86),)
YAK = [('hips', (0, 1.06, -.66), (0, 1.09, -.3), .30, .34, (.85, 1, 1)), ('spine', (0, 1.03, -.3), (0, 1.03, .15), .37, .41, (.85, 1, 1)), ('chest', (0, 1.07, .15), (0, 1.04, .56), .43, .36, (.8, 1, 1)), ('chest', (0, 1.38, .46), (0, 1.3, .08), .2, .15, (.65, 1, 1)),
       # (the skirt of long hair, to its knees)
       ('hips', (0, .84, -.72), (0, .74, -.4), .27, .29, (.8, 1, 1)), ('spine', (0, .72, -.4), (0, .7, .15), .31, .34, (.74, 1, 1)), ('chest', (0, .7, .15), (0, .72, .55), .34, .29, (.74, 1, 1)),
       ('neck1', (0, 1.13, .56), (0, 1.02, .86), .31, .22, (.76, 1, 1)), ('neck1', (0, .8, .66), (0, .78, .9), .2, .14, (.5, 1, 1)), ('neck2', (0, 1.02, .86), (0, 1.0, 1.02), .21, .18, (.86, 1, 1)),
       ('head', (0, 1.03, 1.02), (0, .76, 1.32), .16, .1, (.95, 1, 1)), ('head', (0, .73, 1.35), (0, .71, 1.385), .1, .09), ('head', (0, 1.15, 1.05), (0, 1.03, 1.17), .115, .1, (1.15, 1, 1)), ('jaw', (0, .84, 1.12), (0, .68, 1.33), .09, .055, (.8, 1, 1)),
       *both(('head', (.1, 1.14, 1.01), (.3, 1.14, .98), .043, .041), ('head', (.3, 1.14, .98), (.45, 1.23, 1.01), .039, .033), ('head', (.45, 1.23, 1.01), (.49, 1.41, 1.09), .031, .021), ('head', (.49, 1.41, 1.09), (.41, 1.57, 1.12), .019, .004), ('ear*', (.14, 1.03, .98), (.33, .95, .92), .03, .045, (1, 1, .45)),
             ('F*1', (.19, .95, .48), (.22, .6, .46), .21, .15), ('F*2', (.22, .6, .46), (.22, .34, .48), .135, .09), ('F*3', (.22, .34, .48), (.22, .09, .48), .076, .066), *hoof('F*3', .22, .48, .074),
             ('B*1', (.18, 1.0, -.6), (.23, .64, -.46), .27, .17), ('B*2', (.23, .64, -.46), (.21, .38, -.7), .145, .09), ('B*3', (.21, .38, -.7), (.21, .09, -.64), .076, .066), *hoof('B*3', .21, -.64, .074)),
       ('tail1', (0, 1.2, -.94), (0, 1.0, -1.03), .05, .07), ('tail2', (0, 1.0, -1.03), (0, .72, -1.05), .085, .125), ('tail3', (0, .72, -1.05), (0, .4, -1.02), .13, .06)]
ZEBRA = [('hips', (0, 1.08, -.56), (0, 1.1, -.25), .265, .285, (.84, 1, 1)), ('spine', (0, 1.04, -.25), (0, 1.03, .15), .285, .3, (.85, 1, 1)), ('chest', (0, 1.04, .15), (0, 1.05, .46), .305, .27, (.78, 1, 1)),
         ('neck1', (0, 1.05, .46), (0, 1.38, .8), .245, .148, (.58, 1, 1)), ('neck2', (0, 1.38, .8), (0, 1.58, .99), .142, .112, (.66, 1, 1)), ('head', (0, 1.61, 1.02), (0, 1.33, 1.37), .112, .07, (.84, 1, 1)), ('head', (0, 1.53, 1.05), (0, 1.44, 1.15), .108, .09, (.78, 1, 1)), ('head', (0, 1.295, 1.4), (0, 1.278, 1.425), .072, .066), ('jaw', (0, 1.47, 1.08), (0, 1.265, 1.34), .068, .045, (.8, 1, 1)),
         ('neck1', (0, 1.34, .46), (0, 1.58, .76), .035, .045, (.4, 1, 1)), ('neck2', (0, 1.58, .76), (0, 1.76, .96), .045, .045, (.4, 1, 1)), ('head', (0, 1.76, .98), (0, 1.7, 1.06), .042, .03, (.5, 1, 1)),
         *both(('ear*', (.06, 1.69, .99), (.09, 1.86, .96), .03, .026, (1, 1, .5)), ('F*1', (.15, .96, .42), (.17, .66, .4), .15, .085), ('F*2', (.17, .66, .4), (.165, .36, .42), .07, .048), ('F*3', (.165, .36, .42), (.165, .08, .42), .036, .036), *hoof('F*3', .165, .42, .052),
               ('B*1', (.14, 1.0, -.5), (.18, .66, -.4), .215, .1), ('B*2', (.18, .66, -.4), (.165, .4, -.62), .085, .048), ('B*3', (.165, .4, -.62), (.165, .08, -.57), .041, .037), *hoof('B*3', .165, -.57, .052)),
         ('tail1', (0, 1.16, -.82), (0, .95, -.89), .035, .028), ('tail2', (0, .95, -.89), (0, .72, -.9), .026, .03), ('tail3', (0, .72, -.9), (0, .42, -.88), .045, .028)]
GNU = [('hips', (0, 1.0, -.6), (0, 1.04, -.25), .235, .27, (.82, 1, 1)), ('spine', (0, 1.04, -.25), (0, 1.08, .15), .285, .33, (.8, 1, 1)), ('chest', (0, 1.1, .15), (0, 1.1, .5), .35, .3, (.72, 1, 1)), ('chest', (0, 1.33, .42), (0, 1.27, .1), .13, .1, (.6, 1, 1)),
       ('neck1', (0, 1.06, .5), (0, 1.22, .82), .25, .17, (.62, 1, 1)), ('neck2', (0, 1.22, .82), (0, 1.26, .98), .165, .14, (.72, 1, 1)), ('head', (0, 1.3, 1.02), (0, .97, 1.31), .128, .083, (.82, 1, 1)), ('head', (0, .925, 1.345), (0, .91, 1.37), .086, .078), ('head', (0, 1.42, 1.0), (0, 1.38, 1.05), .06, .06, (1.5, 1, 1)), ('jaw', (0, 1.16, 1.07), (0, .93, 1.29), .07, .05, (.8, 1, 1)),
       ('neck1', (0, .9, .7), (0, .98, .98), .09, .1, (.3, 1, 1)), ('neck1', (0, 1.42, .48), (0, 1.43, .82), .05, .05, (.35, 1, 1)),
       *both(('head', (.05, 1.42, 1.0), (.25, 1.35, .99), .052, .045), ('head', (.25, 1.35, .99), (.37, 1.39, 1.01), .041, .032), ('head', (.37, 1.39, 1.01), (.33, 1.57, 1.03), .028, .005), ('ear*', (.12, 1.3, .97), (.29, 1.22, .91), .026, .04, (1, 1, .45)),
             ('F*1', (.15, 1.0, .45), (.17, .68, .42), .165, .085), ('F*2', (.17, .68, .42), (.165, .38, .44), .068, .046), ('F*3', (.165, .38, .44), (.165, .08, .44), .035, .033), *hoof('F*3', .165, .44, .047),
             ('B*1', (.14, .94, -.54), (.17, .64, -.42), .2, .095), ('B*2', (.17, .64, -.42), (.165, .4, -.64), .078, .044), ('B*3', (.165, .4, -.64), (.165, .08, -.58), .037, .034), *hoof('B*3', .165, -.58, .047)),
       ('tail1', (0, 1.08, -.82), (0, .9, -.9), .03, .028), ('tail2', (0, .9, -.9), (0, .65, -.92), .03, .045), ('tail3', (0, .65, -.92), (0, .33, -.9), .055, .028)]
def scaled(body, k): return [(b, tuple(np.array(p0) * k), tuple(np.array(p1) * k), r0 * k, r1 * k, *s) for b, p0, p1, r0, r1, *s in body]
# (a buffalo of the plains: the gaur without its ridge and dewlap; its horns a boss over the brow, down, out and up again)
BUFFALO = [q for q in scaled(GAUR, .9) if not (q[0] == 'head' and abs(q[2][0]) > .2) and q[0] not in ('earL', 'earR') and not (q[0] in ('chest', 'spine') and q[1][1] > 1.3)] + [('chest', (0, 1.3, .5), (0, 1.26, .0), .2, .16, (.7, 1, 1))] + both(
    ('head', (.03, 1.44, 1.2), (.17, 1.42, 1.17), .085, .08, (1, .7, 1)), ('head', (.17, 1.42, 1.17), (.38, 1.24, 1.11), .064, .05), ('head', (.38, 1.24, 1.11), (.54, 1.24, 1.1), .046, .036), ('head', (.54, 1.24, 1.1), (.58, 1.4, 1.12), .032, .02), ('head', (.58, 1.4, 1.12), (.48, 1.54, 1.15), .019, .004), ('ear*', (.15, 1.24, 1.12), (.36, 1.08, 1.02), .035, .055, (1, 1, .4)))
GIRAFFE = [('hips', (0, 2.15, -.68), (0, 2.27, -.3), .33, .39, (.8, 1, 1)), ('spine', (0, 2.3, -.3), (0, 2.46, .15), .41, .46, (.78, 1, 1)), ('chest', (0, 2.5, .15), (0, 2.58, .58), .48, .4, (.7, 1, 1)), ('neck1', (0, 2.76, .62), (0, 3.66, 1.14), .35, .19, (.58, 1, 1)), ('neck2', (0, 3.66, 1.14), (0, 4.46, 1.5), .18, .125, (.74, 1, 1)),
           ('head', (0, 4.53, 1.52), (0, 4.3, 2.0), .142, .072, (.84, 1, 1)), ('head', (0, 4.265, 2.04), (0, 4.25, 2.09), .078, .07), ('head', (0, 4.62, 1.58), (0, 4.55, 1.7), .075, .06, (.9, 1, 1)), ('jaw', (0, 4.41, 1.64), (0, 4.245, 1.99), .07, .045, (.8, 1, 1)), ('neck1', (0, 3.05, .55), (0, 3.86, 1.03), .04, .05, (.4, 1, 1)), ('neck2', (0, 3.86, 1.03), (0, 4.6, 1.38), .05, .04, (.4, 1, 1)),
           *both(('head', (.055, 4.64, 1.5), (.07, 4.86, 1.42), .036, .034), ('head', (.07, 4.86, 1.42), (.071, 4.875, 1.415), .042, .04), ('ear*', (.1, 4.57, 1.42), (.29, 4.62, 1.35), .03, .052, (1, 1, .4)),
                 ('F*1', (.2, 2.3, .5), (.23, 1.55, .5), .25, .12), ('F*2', (.23, 1.55, .5), (.22, .85, .52), .1, .074), ('F*3', (.22, .85, .52), (.22, .14, .52), .061, .055), *hoof('F*3', .22, .52, .092),
                 ('B*1', (.18, 2.0, -.62), (.22, 1.42, -.5), .3, .145), ('B*2', (.22, 1.42, -.5), (.21, .85, -.74), .118, .068), ('B*3', (.21, .85, -.74), (.21, .14, -.66), .063, .056), *hoof('B*3', .21, -.66, .092)),
           ('tail1', (0, 2.24, -.98), (0, 1.92, -1.1), .04, .03), ('tail2', (0, 1.92, -1.1), (0, 1.5, -1.12), .022, .02), ('tail3', (0, 1.5, -1.12), (0, 1.05, -1.1), .03, .05)]
CROC = [('hips', (0, .34, -.55), (0, .36, -.2), .2, .25, (1.15, .78, 1)), ('spine', (0, .36, -.2), (0, .36, .3), .265, .275, (1.2, .72, 1)), ('chest', (0, .355, .3), (0, .345, .7), .265, .215, (1.18, .76, 1)), ('neck1', (0, .345, .7), (0, .345, .9), .2, .17, (1.12, .8, 1)), ('neck2', (0, .345, .9), (0, .355, 1.05), .17, .165, (1.1, .8, 1)),
        ('head', (0, .37, 1.05), (0, .345, 1.36), .165, .12, (1.12, .66, 1)), ('head', (0, .335, 1.36), (0, .305, 1.84), .115, .078, (1.12, .5, 1)), ('head', (0, .345, 1.83), (0, .345, 1.86), .045, .045, (1.3, 1, 1)), ('jaw', (0, .275, 1.1), (0, .25, 1.8), .125, .07, (1.12, .4, 1)),
        *both(('head', (.075, .455, 1.15), (.075, .45, 1.2), .038, .034), ('F*1', (.19, .33, .62), (.36, .27, .57), .09, .07), ('F*2', (.36, .27, .57), (.38, .1, .62), .064, .046), ('F*3', (.38, .1, .62), (.39, .035, .68), .046, .036), *[('F*3', (.39, .03, .68), (.39 + .07 * k, .02, .79 - .02 * abs(k)), .026, .012) for k in (-1, 0, 1)],
              ('B*1', (.19, .32, -.5), (.39, .28, -.4), .115, .088), ('B*2', (.39, .28, -.4), (.4, .1, -.55), .074, .05), ('B*3', (.4, .1, -.55), (.41, .035, -.45), .05, .038), *[('B*3', (.41, .03, -.45), (.41 + .08 * k, .02, -.32 - .02 * abs(k)), .028, .012) for k in (-1, 0, 1)],
              # (the ridges down its back in rows, and the two crests of the tail that run into one)
              *[(b, (x, y, z), (x, y + .012, z - .02), .026, .012) for x, z0, z1 in ((.05, -.55, .72), (.125, -.5, .66), (.19, -.35, .5)) for z in np.arange(z0, z1, .105) for b, y in ((('hips' if z < -.2 else 'spine' if z < .3 else 'chest'), .545 - 1.5 * x * x - .1 * max(0, abs(z - .1) - .2) ** 1.0),)],
              *[('tail1' if z > -1.2 else 'tail2', (.075 * (1 - (-.65 - z) / 1.1), .455 - .15 * (-.65 - z), z), (.075 * (1 - (-.65 - z) / 1.1), .5 - .15 * (-.65 - z), z - .035), .026, .01) for z in np.arange(-.65, -1.72, -.1)]),
        *[('tail3', (0, .27 - .12 * (-1.75 - z), z), (0, .33 - .12 * (-1.75 - z), z - .04), .028, .01) for z in np.arange(-1.75, -2.2, -.09)],
        ('tail1', (0, .32, -.6), (0, .275, -1.2), .205, .145, (.86, .9, 1)), ('tail2', (0, .275, -1.2), (0, .21, -1.75), .145, .092, (.62, 1, 1)), ('tail3', (0, .21, -1.75), (0, .15, -2.35), .09, .025, (.42, 1, 1))]
SPECIES.update({
    'yak': dict(body=YAK, high=1.5, tris=(6800, 1700, 440), step=.018, soft=.05, coat='yak'), 'zebra': dict(body=ZEBRA, high=1.33, tris=(5600, 1500, 400), step=.017, soft=.03, coat='zebra'), 'gnu': dict(body=GNU, high=1.4, tris=(5600, 1500, 400), step=.018, soft=.03, coat='gnu'),
    'buffalo': dict(body=BUFFALO, high=1.5, tris=(6600, 1700, 440), step=.018, soft=.04, coat='buffalo'), 'giraffe': dict(body=GIRAFFE, high=3.0, tris=(6200, 1700, 440), step=.03, soft=.04, coat='giraffe'), 'croc': dict(body=CROC, high=.46, tris=(7000, 1800, 420), step=.0165, soft=.012, coat='croc'),
    'lion': dict(file='leopard/leopard.glb', face='z', high=1.0, tris=(7600, 1900, 460), map=CAT, joint=CATJ, skip=['Icosphere', 'Object_7'], coat='lion', bulk=1.12, mane=True),
    'gazelle': dict(file='deer-female/doe.blend', face='-y', high=.66, tris=(4400, 1400, 400), map=DEER, joint={}, skip=['Plane'], coat='gazelle', spikes=True, pics={'body': 'doe-body', 'head': 'doe-head'}),
})
TINT = {'eye': (24, 17, 12)}


def read(name, S, src):
    """The model at rest, turned, not yet scaled: per level of detail (p, uv, weights, material, triangles); the joints; its pictures."""
    import bpy
    bpy.context.preferences.filepaths.use_scripts_auto_execute = False
    f = os.path.join(src, S['file'])
    if f.endswith('.blend'): bpy.ops.wm.open_mainfile(filepath=f, load_ui=False, use_scripts=False)
    else: bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f)
    scene = bpy.context.scene; ax = AX[S['face']]
    def bone(n):
        if n in S['map']: return S['map'][n]
        for k in sorted((k for k in S['map'] if k[0] == '~'), key=len, reverse=True):
            if n.startswith(k[1:]): return S['map'][k]
    J = {}
    for o in scene.objects:
        if o.type != 'ARMATURE' or (S.get('arm') and o.name != S['arm']): continue
        o.data.pose_position = 'REST'; W = o.matrix_world
        for b in o.data.bones:
            m = bone(b.name)
            if m is None: continue
            h, t = ax(np.array([W @ b.head_local, W @ b.tail_local]))
            if S['joint'].get(m) == b.name or (m not in S['joint'] and m not in J): J[m] = (h, t)
    objs = [o for o in scene.objects if o.type == 'MESH' and o.name not in S.get('skip', []) and not o.name.startswith('Icosphere')]
    pics, mats = [], []
    for o in objs:
        for s in o.material_slots:
            m = s.material
            if m is None or m.name in [q[0] for q in mats]: continue
            im = None
            if m.use_nodes:
                im = next((n.image for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and n.image.size[0] and 'normal' not in n.image.name.lower()), None)
            mats.append((m.name, im))
    def picture(im):
        w, h = im.size; a = np.array(im.pixels[:], 'f4').reshape(h, w, -1)[::-1]
        return Image.fromarray((np.clip(a[..., :3], 0, 1) * 255).astype('u1'))
    print(name, 'materials', [(n, im and im.name) for n, im in mats], 'images', [(i.name, tuple(i.size)) for i in bpy.data.images][:9])
    def find(n): return next((i for i in bpy.data.images if i.name == n and i.size[0]), None)
    pics = [(n, (picture(im) if im else picture(find(S['pics'][n])) if S.get('pics', {}).get(n) and find(S['pics'][n]) else None)) for n, im in mats]
    levels = []
    for goal in S['tris']:
        P, U, WT, M, T, base = [], [], [], [], [], 0
        full = sum(max(1, len(o.data.polygons)) for o in objs)
        for o in objs:
            for m in list(o.modifiers):
                if m.type == 'ARMATURE' or m.name.startswith('lod'): o.modifiers.remove(m) if m.name.startswith('lod') else setattr(m, 'show_viewport', False)
            if S.get('smooth') and not any(m.type == 'SUBSURF' for m in o.modifiers):
                q = o.modifiers.new('sub', 'SUBSURF'); q.levels = q.render_levels = S['smooth']
                for m in o.modifiers:
                    if m.type == 'EDGE_SPLIT': m.show_viewport = False
            dg = bpy.context.evaluated_depsgraph_get(); me = o.evaluated_get(dg).to_mesh(); me.calc_loop_triangles(); n = len(me.loop_triangles); o.evaluated_get(dg).to_mesh_clear()
            o['n'] = n
        total = sum(o['n'] for o in objs)
        for o in objs:
            r = min(1, goal / total)
            if r < 0.999:
                m = o.modifiers.new('lod', 'DECIMATE'); m.ratio = r if o['n'] > 400 else max(r, min(1, 60 / o['n'])); m.use_collapse_triangulate = True
            dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles()
            v = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); mw = np.array(o.matrix_world); v = v @ mw[:3, :3].T + mw[:3, 3]
            tl = np.empty(len(me.loop_triangles) * 3, 'i4'); me.loop_triangles.foreach_get('loops', tl); lv = np.empty(len(me.loops), 'i4'); me.loops.foreach_get('vertex_index', lv)
            mi = np.empty(len(me.loop_triangles), 'i4'); me.loop_triangles.foreach_get('material_index', mi)
            lay = me.uv_layers.get(S.get('uv', 'UVMap')) or me.uv_layers.active; uv = np.zeros(len(me.loops) * 2, 'f4')
            if lay: lay.data.foreach_get('uv', uv)
            uv = uv.reshape(-1, 2); w = np.zeros((len(v), len(BONES)), 'f4'); g = [bone(x.name) for x in o.vertex_groups]
            for i, q in enumerate(me.vertices):
                for x in q.groups:
                    if x.group < len(g) and g[x.group]: w[i, IX[g[x.group]]] += x.weight
            if o.name in S.get('horn', []): w[:] = 0; w[:, IX['horn']] = 1
            names = [s.material.name if s.material else None for s in o.material_slots] or [None]; mid = np.array([next((k for k, q in enumerate(mats) if q[0] == a), 0) for a in names])
            tri_mat = mid[np.clip(mi, 0, len(mid) - 1)]
            # one vertex for each (corner, picture place, material)
            key = {}; ids = np.empty(len(tl), 'i4'); src_v = []; src_l = []; src_m = []
            for q, l in enumerate(tl):
                k = (lv[l], round(float(uv[l, 0]), 4), round(float(uv[l, 1]), 4), tri_mat[q // 3])
                if k not in key: key[k] = len(src_v); src_v.append(lv[l]); src_l.append(l); src_m.append(k[3])
                ids[q] = key[k]
            P.append(ax(v[src_v])); U.append(uv[src_l]); WT.append(w[src_v]); M.append(np.array(src_m)); T.append(ids.reshape(-1, 3) + base); base += len(src_v)
            e.to_mesh_clear()
        levels.append([np.concatenate(a) for a in (P, U, WT, M, T)])
    return levels, J, pics


def sculpt(name, S):
    """A body of S['body']: its flesh run together softly, skinned by what is nearest, unwrapped, at each level of detail."""
    import bpy
    from skimage.measure import marching_cubes
    B = S['body']; k = S['soft']; J = {}
    for b, p0, p1, *_ in B:
        if b not in J: J[b] = (np.array(p0, float), np.array(p1, float))
        elif b.startswith('tail'): J[b] = (J[b][0], np.array(p1, float))
    def dist(q):
        D = []
        for b, p0, p1, r0, r1, *s in B:
            s = np.array(s[0] if s else (1, 1, 1), float); a, c = np.array(p0) / s, np.array(p1) / s; d = c - a; x = q / s - a
            t = np.clip(x @ d / max(1e-9, d @ d), 0, 1); D.append((np.linalg.norm(x - t[..., None] * d, axis=-1) - (r0 + (r1 - r0) * t) / s.max()) * s.min() if s.min() < .5 else np.linalg.norm((x - t[..., None] * d) * s, axis=-1) - (r0 + (r1 - r0) * t) * (np.linalg.norm((x - t[..., None] * d) * s, axis=-1) / np.maximum(1e-9, np.linalg.norm(x - t[..., None] * d, axis=-1))))
        return np.stack(D, -1)
    pts = np.array([p for b, p0, p1, *_ in B for p in (p0, p1)]); R = max(b[3] for b in B) + .1; lo, hi = pts.min(0) - R, pts.max(0) + R; h = S['step']; n = np.ceil((hi - lo) / h).astype(int)
    f = np.empty(n, 'f4')
    for i in range(n[0]):
        g = np.stack(np.meshgrid([lo[0] + i * h], lo[1] + np.arange(n[1]) * h, lo[2] + np.arange(n[2]) * h, indexing='ij'), -1)[0]; D = dist(g); m = D.min(-1); f[i] = m - k * np.log(np.exp(-np.minimum(20, (D - m[..., None]) / k)).sum(-1))
    v, t, *_ = marching_cubes(f, 0, spacing=(h, h, h)); v = v + lo
    bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('b'); me.from_pydata(v.tolist(), [], t[:, ::-1].tolist()); o = bpy.data.objects.new('b', me); bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o; o.select_set(True); levels = []
    for i, goal in enumerate(S['tris']):
        m = o.modifiers.new('lod', 'DECIMATE'); m.ratio = min(1, goal / max(1, sum(len(p.vertices) - 2 for p in o.data.polygons))); m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='lod')
        if i == 0: bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.006); bpy.ops.object.mode_set(mode='OBJECT')
        me = o.data; me.calc_loop_triangles(); V = np.array([q.co[:] for q in me.vertices], 'f4'); U = np.array([q.uv[:] for q in me.uv_layers.active.data], 'f4'); key, sv, su, T = {}, [], [], []
        for tr in me.loop_triangles:
            for l in tr.loops:
                a = me.loops[l].vertex_index; q = (a, round(float(U[l, 0]), 4), round(float(U[l, 1]), 4))
                if q not in key: key[q] = len(sv); sv.append(a); su.append(l)
                T.append(key[q])
        p = V[sv]; D = dist(p); soft = 2.2 * k; W = np.exp(-np.minimum(20, (D - D.min(-1, keepdims=True)) / soft)); w = np.zeros((len(p), len(BONES)), 'f4')
        for j, q in enumerate(B): w[:, IX[q[0]]] = np.maximum(w[:, IX[q[0]]], W[:, j])
        w[w < .04] = 0; levels.append([p, U[su], w / w.sum(1, keepdims=True), np.zeros(len(p), int), np.array(T, 'i4').reshape(-1, 3)])
    return levels, J, [(name, Image.new('RGB', (1024, 1024), (120, 110, 100)))]


def finish(name, S, levels, J):
    """What the source left out: weights where it had none, a neck in two bones, a tail; the joints the same."""
    for L in levels:
        p, uv, w, m, t = L
        z0 = w.sum(1) < 1e-4
        w[z0, IX['head' if z0.mean() < 0.3 else 'chest']] = 1
        w /= w.sum(1, keepdims=True)
        def split(a, b, at, to, soft=0.22):
            """What hangs on bone a, past the middle of the way at to to, goes over to b."""
            d = to - at; s = np.clip(((p - at) @ d / (d @ d) - 0.5) / soft * 0.5 + 0.5, 0, 1); s = s * s * (3 - 2 * s); mv = w[:, IX[a]] * s; w[:, IX[b]] += mv; w[:, IX[a]] -= mv
        if name in ('chital', 'sambar', 'boar'): split('neck1', 'neck2', *J['neck1'])
        if name in ('chital', 'sambar'):
            y = p[:, 2]; tail = (y < J['BL1'][0][2] - (1.02 if name == 'chital' else 0.9)) & (np.abs(p[:, 0]) < 0.3) & (p[:, 1] > J['BL1'][0][1] - 0.7) & (w[:, IX['hips']] > 0.5)
            w[tail] = 0; w[tail, IX['tail1']] = 1
    if 'horn' not in J:
        # (horns and tusks grow or shrink from where they are rooted: without a joint of their own it was from the ground under it)
        p, w = levels[0][0], levels[0][2]; q = p[w[:, IX['horn']] > 0.5]
        if len(q): d = np.linalg.norm(q - J['head'][0], axis=1); r = q[d <= np.quantile(d, 0.12)].mean(0); r[0] = J['head'][0][0]; J['horn'] = (r, r + [0, 0, 0.2])
    if 'neck2' not in J: h, t = J['neck1']; J['neck2'] = ((h + t) / 2, t)
    if 'neck1' in J and S.get('body'): return
    if 'tail1' not in J:
        hip = J['BL1'][0]; at = np.array([0, hip[1] + 0.3, hip[2] - 1.0]); J['tail1'] = (at, at + [0, -0.6, -0.2])


COATS = {}


def coat(f): COATS[f.__name__] = f; return f


def noise(p, f, seed):
    """Smooth noise in space, 0 to 1."""
    q = p * f + seed * 17.13; i = np.floor(q).astype('i8'); r = q - i; u = r * r * (3 - 2 * r); out = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                h = ((i[..., 0] + a) * 374761393 + (i[..., 1] + b) * 668265263 + (i[..., 2] + c) * 2147483647 + seed * 1274126177) & 0xffffffff
                h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff; h = ((h ^ (h >> 16)) & 0xffff) / 65535
                out = out + h * (u[..., 0] if a else 1 - u[..., 0]) * (u[..., 1] if b else 1 - u[..., 1]) * (u[..., 2] if c else 1 - u[..., 2])
    return out


def st(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def mix(a, b, k): return a * (1 - k[..., None]) + np.asarray(b, 'f4') * k[..., None]


@coat
def tiger(c, p, n, w, H, J):
    # (over the leopard's own picture, for what light and shade it has: its face's lines, its nose, its pads)
    lum = c.mean(-1) / 255; fine = noise(p, 90, 5); back = st(0.42 * H, 0.98 * H, p[..., 1] - 0.05 * H * n[..., 1] * 0)
    legs_ = w[..., IX['FL1']:IX['BR3'] + 1].sum(-1); head = w[..., IX['head']] + w[..., IX['jaw']]
    o = mix(np.array([226, 150, 74.]) * np.ones(p.shape), (190, 98, 36), back)
    white = np.maximum(st(-0.25, -0.75, n[..., 1]) * (1 - 0.5 * legs_), legs_ * st(0.25, -0.35, n[..., 0] * np.sign(p[..., 0])) * 0.8)
    hd = p - J['head'][0]; cheek = head * st(0.02, 0.09, np.abs(p[..., 0]) / H) * st(0.12, -0.05, hd[..., 1] / H); muzzle = head * st(0.17, 0.24, hd[..., 2] / H)
    brow = head * st(0.05, 0.012, np.abs(np.abs(p[..., 0]) / H - 0.062)) * st(0.03, 0.0, np.abs(hd[..., 1] / H - 0.075)) * st(0.05, 0.14, hd[..., 2] / H)
    white = np.clip(np.maximum.reduce([white, cheek * 0.8, muzzle * 0.75 * st(0.06, -0.02, hd[..., 1] / H), brow]), 0, 1)
    o = mix(o, (238, 226, 204), white)
    # the stripes: across the body down its sides, round the legs and the tail, wandering, broken, in pairs
    a = p[..., 2] / H; y = p[..., 1] / H; wob = 0.075 * (noise(p, 5.5 / H, 1) - 0.5) + 0.03 * (noise(p, 15 / H, 2) - 0.5); lean = 0.12 * (y - 0.6)
    s = np.abs(((a + lean + wob) * 7.2) % 1 - 0.5) * 2; wide = 0.24 + 0.24 * noise(p, 7 / H, 3) - 0.2 * st(0.62, 0.35, y) - 0.05
    body = st(wide + 0.10, wide - 0.02, s) * st(0.20, 0.36, noise(p * np.array([1, 0.5, 1.6]), 9 / H, 4))
    s2 = np.abs(((y + 0.4 * wob) * 9.5) % 1 - 0.5) * 2; band = st(0.44, 0.26, s2 + 0.18 * (noise(p, 9 / H, 6) - 0.5)) * st(0.3, 0.5, noise(p, 7 / H, 7)) * st(-0.55, 0.1, n[..., 0] * np.sign(p[..., 0]) + 0.3)
    k = body * (1 - legs_) + band * legs_ * st(0.13, 0.3, y)
    tail = w[..., IX['tail1']:IX['tail3'] + 1].sum(-1); s3 = np.abs((a * 9.0) % 1 - 0.5) * 2; k = np.where(tail > 0.5, st(0.6, 0.4, s3), k)
    s4 = np.abs(((hd[..., 1] / H * 1.0 + np.abs(p[..., 0]) / H * 0.9 + 0.25 * wob) * 22) % 1 - 0.5) * 2; k = np.where(head > 0.5, st(0.42, 0.26, s4) * st(0.2, 0.06, hd[..., 2] / H) * st(0.35, 0.5, noise(p, 16 / H, 8)) , k)
    o = mix(o, (22, 16, 13), np.clip(k, 0, 1) * 0.94)
    o *= (0.86 + 0.24 * fine)[..., None]
    dark = head * st(0.30, 0.16, lum) * st(0.1, 0.2, hd[..., 2] / H)
    return mix(o, (26, 20, 18), dark * 0.85) * (0.97 + 0.0 * lum[..., None])


@coat
def chital(c, p, n, w, H, J):
    y = p[..., 1] / H; legs_ = w[..., IX['FL1']:IX['BR3'] + 1].sum(-1); head = w[..., IX['head']] + 0.0; neck = w[..., IX['neck1']] + w[..., IX['neck2']]
    o = mix(np.array([176, 108, 60.]) * np.ones(p.shape), (132, 74, 38), st(0.7, 1.0, y) * (1 - head)); o = mix(o, (150, 104, 66), head * 0.8)
    under = np.maximum(st(-0.15, -0.7, n[..., 1]) * (1 - legs_ * 0.6), legs_ * st(0.3, -0.4, n[..., 0] * np.sign(p[..., 0])) * 0.85); throat = neck * st(0.1, 0.6, n[..., 2]) * st(0.6, 0.95, y - 0.35)
    o = mix(o, (232, 220, 200), np.clip(np.maximum(under, throat * 0.9), 0, 1))
    # the spots in rows along its sides (a lattice, jittered), and the dark line down its back between two rows of them
    q = np.stack([p[..., 2] / H * 11 + 0.35 * np.floor(y * 13), y * 13 + 0.35 * np.sin(p[..., 2] / H * 9)], -1); cell = np.floor(q); r = q - cell - 0.5
    jit = np.stack([noise(np.stack([cell[..., 0], cell[..., 1], cell[..., 0] * 0], -1), 1.7, k) - 0.5 for k in (11, 12)], -1) * 0.5; d = np.hypot(r[..., 0] - jit[..., 0], (r[..., 1] - jit[..., 1]) * 0.9)
    spot = st(0.25, 0.15, d) * st(0.45, 0.56, y) * (1 - head) * (1 - legs_ * st(0.62, 0.5, y)) * (1 - 0.75 * neck) * (1 - under)
    o = mix(o, (238, 224, 200), np.clip(spot, 0, 1) * 0.92); o = mix(o, (64, 38, 24), st(0.035, 0.012, np.abs(p[..., 0]) / H) * st(0.5, 0.9, n[..., 1]) * (1 - head) * 0.8)
    hd = p - J['head'][0]; o = mix(o, (28, 22, 20), head * st(0.36, 0.42, hd[..., 2] / H)); o = mix(o, (70, 48, 34), legs_ * st(0.1, 0.05, y))
    return o * (0.86 + 0.24 * noise(p, 90, 5))[..., None]


@coat
def sambar(c, p, n, w, H, J):
    y = p[..., 1] / H; horn = w[..., IX['horn']]; legs_ = w[..., IX['FL1']:IX['BR3'] + 1].sum(-1); neck = w[..., IX['neck1']] + w[..., IX['neck2']]; head = w[..., IX['head']]
    o = mix(np.array([112, 82, 58.]) * np.ones(p.shape), (74, 54, 40), np.clip(st(0.75, 1.05, y) + neck * 0.7, 0, 1)); o = mix(o, (150, 124, 94), np.maximum(st(-0.2, -0.75, n[..., 1]), legs_ * st(0.3, -0.4, n[..., 0] * np.sign(p[..., 0])) * 0.7))
    hd = p - J['head'][0]; o = mix(o, (34, 27, 24), head * st(0.36, 0.44, hd[..., 2] / H)); o = mix(o, (46, 35, 28), legs_ * st(0.1, 0.05, y))
    o *= (0.76 + 0.44 * noise(p * np.array([1, 0.45, 1]), 70, 5))[..., None]
    return mix(o, np.array([128, 104, 78.]) * (0.7 + 0.5 * noise(p, 34, 9))[..., None], horn)


@coat
def boar(c, p, n, w, H, J):
    y = p[..., 1] / H; g = noise(p * np.array([1, 0.4, 1]), 60, 5) * 0.6 + noise(p, 130, 6) * 0.4
    o = mix(np.array([86, 74, 64.]) * np.ones(p.shape), (42, 36, 33), st(0.55, 1.0, y)); o = mix(o, (120, 100, 84), st(0.62, 0.8, g) * 0.6); hd = p - J['head'][0]
    o = mix(o, (122, 92, 82), w[..., IX['head']] * st(0.52, 0.62, hd[..., 2] / H)); return o * (0.66 + 0.6 * g)[..., None] * (0.72 + 0.28 * c.mean(-1) / max(1, c.mean()))[..., None].clip(0.6, 1.25)


@coat
def elephant(c, p, n, w, H, J):
    # (the skin's own folds from its picture; greyer and darker, an Asian elephant's; pink and freckled at the ears' edge and the trunk)
    lum = c.mean(-1, keepdims=True); g = lum / max(1, float(lum.mean())); y = p[..., 1] / H; horn = w[..., IX['horn']]
    o = np.array([132, 124, 118.]) * g ** 0.95; o = o * (0.9 + 0.2 * noise(p, 5, 3))[..., None]
    ear = (w[..., IX['earL']] + w[..., IX['earR']]) * st(0.45, 0.62, np.abs(p[..., 0]) / H * 1.4); trunk = w[..., IX['T1']:IX['T5'] + 1].sum(-1)
    o = mix(o, (176, 132, 118), np.clip(ear * 0.5 + trunk * 0.22, 0, 1) * st(0.45, 0.75, noise(p, 24, 4)))
    o = mix(o, (122, 92, 70), st(0.35, 0.02, y) * 0.45)                                              # (red earth on its feet)
    return mix(o, np.array([222, 208, 178.]) * np.clip(g, 0.7, 1.15), st(0.5, 0.9, horn))


@coat
def fowl(c, p, n, w, H, J):
    y = p[..., 1]; head = w[..., IX['head']]; neck = w[..., IX['neck1']] + w[..., IX['neck2']]; tail = w[..., IX['tail1']]; leg = w[..., IX['BL2']] + w[..., IX['BR2']] + w[..., IX['BL3']] + w[..., IX['BR3']]; g = noise(p * np.array([1, 1, 0.4]), 160, 5)
    o = mix(np.array([150, 54, 18.]) * np.ones(p.shape), (212, 128, 34), np.clip(neck * 1.2, 0, 1)); o = mix(o, (26, 34, 30), np.clip(tail * 1.4, 0, 1)); o = mix(o, (40, 28, 24), st(-0.1, -0.7, n[..., 1]) * (1 - neck))
    o *= (0.6 + 0.75 * g)[..., None]; o = mix(o, (176, 28, 22), head * 0.9); hz = p - J['head'][0]; o = mix(o, (190, 150, 90), head * st(0.02, 0.05, hz[..., 2] - 0.012))
    foot = w[..., IX['BL3']] + w[..., IX['BR3']]; return mix(o, (136, 116, 96), np.clip(foot, 0, 1))


@coat
def gaur(c, p, n, w, H, J):
    y = p[..., 1] / H; legs_ = w[..., IX['FL2']:IX['FL3'] + 1].sum(-1) + w[..., IX['FR2']:IX['FR3'] + 1].sum(-1) + w[..., IX['BL2']:IX['BL3'] + 1].sum(-1) + w[..., IX['BR2']:IX['BR3'] + 1].sum(-1); head = w[..., IX['head']] + w[..., IX['jaw']]; hd = p - J['head'][0]
    o = mix(np.array([58, 40, 30.]) * np.ones(p.shape), (30, 23, 20), st(0.55, 0.95, y)); o = mix(o, (206, 186, 146), np.clip(legs_, 0, 1) * st(0.36, 0.29, y)); o = mix(o, (30, 24, 21), st(0.075, 0.05, y))
    o = mix(o, (150, 122, 86), head * st(0.02, 0.1, hd[..., 1]) * st(0.22, 0.12, np.abs(p[..., 0]))); o = mix(o, (176, 158, 140), head * st(0.36, 0.42, hd[..., 2]) * st(-0.05, -0.2, hd[..., 1]))
    o = mix(o, (28, 22, 22), head * st(0.43, 0.46, hd[..., 2])); out = head * st(0.13, 0.17, np.abs(p[..., 0])) * st(0.06, 0.1, hd[..., 1]); tip = st(0.34, 0.44, hd[..., 1]); o = mix(o, (182, 168, 122), out); o = mix(o, (34, 30, 26), out * tip)
    eye = st(0.034, 0.024, np.linalg.norm(np.stack([np.abs(p[..., 0]) - 0.142, hd[..., 1] + 0.045, hd[..., 2] - 0.15], -1), axis=-1)); o = mix(o, (12, 9, 8), eye * head)
    return o * (0.8 + 0.36 * noise(p * np.array([1, 0.4, 1]), 60, 5))[..., None]


@coat
def langur(c, p, n, w, H, J):
    y = p[..., 1]; head = np.clip(w[..., IX['head']] + w[..., IX['jaw']], 0, 1); hd = p - J['head'][0]; neck = np.clip(w[..., IX['neck2']] + 0.4 * w[..., IX['neck1']], 0, 1)
    # grey along the back and down the arms, buff beneath, the head and ruff cream; hands, feet, ears and face black
    o = mix(np.array([150, 141, 126.]) * np.ones(p.shape), (104, 96, 86), st(0.42, 0.55, y) * (1 - head)); o = mix(o, (196, 184, 160), st(-0.1, -0.7, n[..., 1]) * (1 - head)); o = mix(o, (208, 197, 172), np.maximum(neck * 0.7, head))
    o = mix(o, (24, 21, 21), st(0.1, 0.055, y)); f = lambda a, b, v: st(a, b, v); at = hd - np.array([0, -0.01, 0.038]); r = np.hypot(at[..., 0] / 0.052, (at[..., 1] + 0.004) / 0.052)
    face = head * f(-0.012, 0.012, at[..., 2]) * f(1.08, 0.86, r); face = np.maximum(face, head * f(0.028, 0.042, at[..., 2]) * f(0.045, 0.025, at[..., 1])); o = mix(o, (27, 23, 23), face); ear = w[..., IX['earL']] + w[..., IX['earR']]; o = mix(o, (32, 28, 28), np.clip(ear * 1.6 - 0.5, 0, 1))
    e = np.hypot(np.abs(p[..., 0]) - 0.0215, at[..., 1] - 0.006); o = mix(o, (112, 70, 30), f(0.0095, 0.007, e) * face); o = mix(o, (6, 5, 5), f(0.0052, 0.0036, e) * face); o = mix(o, (64, 54, 50), face * f(0.052, 0.062, at[..., 2]) * f(0.0, -0.02, at[..., 1]))
    return o * (0.74 + 0.46 * noise(p * np.array([1, 0.45, 1]), 220, 5))[..., None]


@coat
def peafowl(c, p, n, w, H, J):
    neck = np.clip(w[..., IX['neck1']] + w[..., IX['neck2']] + w[..., IX['head']] + st(0.02, 0.12, p[..., 2]) * w[..., IX['chest']], 0, 1); train = w[..., IX['tail1']] + w[..., IX['T1']:IX['T3'] + 1].sum(-1); leg = w[..., IX['BL3']] + w[..., IX['BR3']]; wing = w[..., IX['wingL']] + w[..., IX['wingR']]
    o = mix(np.array([38, 62, 54.]) * np.ones(p.shape), (18, 58, 150), neck); bar = np.abs((p[..., 2] * 60 + 3 * noise(p, 30, 2)) % 1 - 0.5) * 2; o = mix(o, np.array([150, 132, 104.]) * (0.45 + 0.7 * st(0.35, 0.65, bar))[..., None], wing)
    # the train: bronze green barbs, an eye at the end of every feather
    t = mix(np.array([62, 104, 40.]) * np.ones(p.shape), (128, 104, 44), noise(p, 40, 3)); q = np.stack([p[..., 0] / 0.052 + 0.5 * np.floor(p[..., 2] / 0.075), p[..., 2] / 0.075], -1); r = q - np.floor(q) - 0.5; d = np.hypot(r[..., 0] * 0.9, r[..., 1])
    e = st(-0.4, -0.6, p[..., 2]) * st(-0.2, 0.3, n[..., 1]); t = mix(t, (150, 104, 36), e * st(0.40, 0.33, d)); t = mix(t, (24, 132, 130), e * st(0.27, 0.21, d)); t = mix(t, (20, 24, 104), e * st(0.15, 0.1, d)); o = mix(o, t, np.clip(train, 0, 1))
    o *= (0.68 + 0.6 * noise(p * np.array([1, 1, 0.35]), 200, 5))[..., None]; hd = p - J['head'][0]; o = mix(o, (226, 224, 216), w[..., IX['head']] * st(0.016, 0.02, np.abs(p[..., 0])) * st(0.012, 0.006, np.abs(np.abs(hd[..., 1]) - 0.011))); o = mix(o, (112, 100, 88), w[..., IX['head']] * st(0.05, 0.056, hd[..., 2]))
    return mix(o, (120, 104, 88), np.clip(leg * 1.3 - 0.2, 0, 1))


LEGS = [f'{e}{s}{k}' for e in 'FB' for s in 'LR' for k in (1, 2, 3)]
def shins(w): return np.clip(sum(w[..., IX[b]] for b in LEGS if b[-1] != '1'), 0, 1)
def eyes(o, p, hd, head, x, y, z, r, dark=(12, 9, 8), white=None):
    d = np.linalg.norm(np.stack([np.abs(p[..., 0]) - x, hd[..., 1] - y, hd[..., 2] - z], -1), axis=-1)
    if white: o = mix(o, white, st(r * 2.1, r * 1.5, d) * head)
    return mix(o, dark, st(r * 1.25, r * .85, d) * head)


@coat
def yak(c, p, n, w, H, J):
    y = p[..., 1] / H; head = w[..., IX['head']] + w[..., IX['jaw']]; hd = p - J['head'][0]; hair = noise(p * np.array([1, .12, 1]), 46, 5) * .6 + noise(p * np.array([1, .2, 1]), 95, 6) * .4
    o = mix(np.array([78, 58, 46.]) * np.ones(p.shape), (46, 36, 31), st(.45, .95, y)); o = mix(o, (128, 98, 70), st(.5, .8, hair) * st(1.0, .35, y) * .6); o = mix(o, (30, 24, 20), shins(w) * .5)
    o = mix(o, (150, 138, 124), head * st(.3, .4, hd[..., 2]) * .85); o = mix(o, (40, 32, 30), head * st(.385, .42, hd[..., 2]))
    horn = head * st(.17, .2, np.abs(p[..., 0])) * st(.03, .07, hd[..., 1]); o = mix(o, (164, 152, 128), horn); o = mix(o, (36, 32, 29), horn * st(.34, .46, hd[..., 1])); o = mix(o, (34, 28, 25), st(.075, .05, y))
    return eyes(o, p, hd, head, .128, -.06, .13, .022) * (.62 + .7 * hair)[..., None]


@coat
def zebra(c, p, n, w, H, J):
    y = p[..., 1] / H; z = p[..., 2]; head = np.clip(w[..., IX['head']] + w[..., IX['jaw']], 0, 1); neck = np.clip(w[..., IX['neck1']] + w[..., IX['neck2']], 0, 1); hd = p - J['head'][0]; s = shins(w); leg = np.clip(s + .9 * sum(w[..., IX[b]] for b in LEGS if b[-1] == '1') * st(.72, .55, y), 0, 1); wob = .018 * (noise(p, 9, 1) - .5) + .01 * (noise(p, 24, 2) - .5)
    # down the barrel upright, over the rump swept back and round into the legs' rings, up the neck square across it, on the face along it
    hip = st(-.18, -.62, z); k = (z + .85 * hip * (p[..., 1] - 1.12) + wob) / .088; up = (p[..., 1] + wob - .55 * hip * (z + .4)) / (.066 + .03 * hip); nk = ((p[..., 1] - 1.0) * .72 + (z - .45) * .69 + wob) / .068
    tri = lambda q: np.abs((q % 1) - .5) * 2
    b = st(.36, .5, tri(k) - .05 * (noise(p, 14, 3) - .5)); l = st(.36, .5, tri(up)); q = st(.38, .52, tri(nk)); f = st(.3, .5, tri(np.arctan2(np.abs(p[..., 0]) + .01, hd[..., 1] + .16) * 4.6 + hd[..., 2] * 3))
    leg = st(.42, .58, leg); m = b * (1 - leg) + l * leg; nx = st(.42, .58, neck / np.maximum(1e-3, 1 - head)); m = m * (1 - nx) + q * nx; hx = st(.42, .58, head); m = m * (1 - hx) + f * hx; belly = st(-.75, -.95, n[..., 1]) * (1 - leg)
    o = mix(np.array([28, 24, 23.]) * np.ones(p.shape), (228, 221, 208), np.clip(np.maximum(m, belly), 0, 1)); o = mix(o, (34, 28, 27), head * st(.27, .33, hd[..., 2])); mane = neck * st(.03, .015, np.abs(p[..., 0])) * st(.3, .8, n[..., 1]); o = mix(o, (30, 26, 25), mane * .4)
    tail = w[..., IX['tail3']]; o = mix(o, (30, 26, 25), np.clip(tail * 1.4 - .2, 0, 1)); o = mix(o, (40, 36, 34), st(.06, .045, y)); return eyes(o, p, hd, head, .088, -.045, .1, .017) * (.86 + .22 * noise(p * np.array([1, .5, 1]), 90, 5))[..., None]


@coat
def gnu(c, p, n, w, H, J):
    y = p[..., 1] / H; z = p[..., 2]; head = np.clip(w[..., IX['head']] + w[..., IX['jaw']], 0, 1); neck = np.clip(w[..., IX['neck1']] + w[..., IX['neck2']], 0, 1); hd = p - J['head'][0]
    o = mix(np.array([118, 104, 92.]) * np.ones(p.shape), (96, 82, 72), st(.75, 1.0, y)); bar = np.abs(((z + .02 * noise(p, 11, 1)) / .085) % 1 - .5) * 2; o = mix(o, (52, 43, 38), st(.55, .8, bar) * st(-.15, .25, z) * (1 - head) * st(.45, .6, y) * .8)
    o = mix(o, (30, 25, 23), head * st(.02, .1, hd[..., 2])); o = mix(o, (28, 23, 21), neck * st(.045, .02, np.abs(p[..., 0])) * st(.2, .7, np.abs(n[..., 1])) * .0 + neck * st(.05, .02, np.abs(p[..., 0])) * np.maximum(st(1.28, 1.34, p[..., 1]), st(1.0, .92, p[..., 1])))
    o = mix(o, (104, 84, 66), shins(w)); tail = w[..., IX['tail2']] + w[..., IX['tail3']]; o = mix(o, (24, 20, 19), np.clip(tail, 0, 1)); horn = head * st(.135, .16, np.abs(p[..., 0])) * st(-.02, .03, hd[..., 1]); o = mix(o, (70, 62, 54), horn); o = mix(o, (26, 23, 21), horn * st(.1, .2, hd[..., 1])); o = mix(o, (32, 27, 25), st(.06, .045, y))
    return eyes(o, p, hd, head, .1, -.05, .1, .018) * (.76 + .42 * noise(p * np.array([1, .4, 1]), 80, 5))[..., None]


@coat
def buffalo(c, p, n, w, H, J):
    y = p[..., 1] / H; head = np.clip(w[..., IX['head']] + w[..., IX['jaw']], 0, 1); hd = p - J['head'][0]; o = mix(np.array([92, 78, 69.]) * np.ones(p.shape), (62, 54, 50), st(.4, .95, y)); o = mix(o, (134, 110, 88), st(.55, .8, noise(p, 7, 3)) * st(.75, .3, y) * .6)
    boss = head * np.clip(st(.02, .08, hd[..., 1]) * st(.05, -.02, hd[..., 2]) + st(.17, .21, np.abs(p[..., 0])), 0, 1); o = mix(o, (120, 110, 97), boss); o = mix(o, (30, 26, 25), head * st(.38, .42, hd[..., 2])); o = mix(o, (30, 26, 24), st(.07, .05, y))
    return eyes(o, p, hd, head, .128, -.045, .13, .021) * (.72 + .5 * noise(p * np.array([1, .6, 1]), 50, 5))[..., None]


@coat
def giraffe(c, p, n, w, H, J):
    y = p[..., 1]; head = np.clip(w[..., IX['head']] + w[..., IX['jaw']], 0, 1); hd = p - J['head'][0]; s = shins(w); size = .23 - .09 * np.clip(w[..., IX['neck2']] + s, 0, 1)
    # its patches: the plane parted among scattered points, a pale line along every border
    q = p / .205; i = np.floor(q); best = np.full(p.shape[:-1], 9.); nxt = best.copy(); own = best.copy()
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            for d in (-1, 0, 1):
                g = i + [a, b, d]; j = np.stack([np.modf(np.sin(g @ v) * 43758.5453)[0] % 1 for v in ((127.1, 311.7, 74.7), (269.5, 183.3, 246.1), (113.5, 271.9, 124.6))], -1); e = np.linalg.norm(q - g - j, axis=-1); near = e < best; nxt = np.where(near, best, np.minimum(nxt, e)); own = np.where(near, j[..., 0], own); best = np.where(near, e, best)
    edge = st(.1, .2, nxt - best); fade = (1 - st(1.0, .75, y) * s) * (1 - head * .75) * (1 - st(-.5, -.9, n[..., 1]) * .8)
    o = mix(np.array([214, 184, 138.]) * np.ones(p.shape), np.array([146, 86, 42.]) * (.78 + .42 * own)[..., None], edge * fade); o = mix(o, (120, 78, 46), w[..., IX['neck1']] * st(.028, .015, np.abs(p[..., 0])) * st(.3, .7, n[..., 1]))
    o = mix(o, (92, 72, 56), head * st(.5, .58, hd[..., 2])); o = mix(o, (30, 24, 21), head * st(.3, .34, hd[..., 1])); o = mix(o, (34, 27, 24), w[..., IX['tail3']]); o = mix(o, (64, 52, 42), st(.16, .12, y)); return eyes(o, p, hd, head, .112, .0, .1, .026) * (.86 + .22 * noise(p, 60, 5))[..., None]


@coat
def croc(c, p, n, w, H, J):
    y = p[..., 1]; g = noise(p, 30, 2); o = mix(np.array([96, 92, 66.]) * np.ones(p.shape), (56, 54, 40), st(.3, .5, y)); o = mix(o, (34, 34, 27), st(.52, .72, noise(p * np.array([.6, 1, 1.5]), 9, 3)) * .75 * st(-.2, .3, n[..., 1])); o = mix(o, (186, 176, 136), st(-.2, -.8, n[..., 1]))
    # (its scales: a grid down the back and round the sides)
    a = np.abs(((p[..., 2] / .052) % 1) - .5) * 2; b = np.abs(((np.arctan2(p[..., 0], y - .2) * 6) % 1) - .5) * 2; o = o * (1 - .3 * np.maximum(st(.78, .95, a), st(.8, .95, b)))[..., None]; head = np.clip(w[..., IX['head']] + w[..., IX['jaw']], 0, 1); hd = p - J['head'][0]
    teeth = head * st(.012, .004, np.abs(y - .292 + .06 * (p[..., 2] - 1.4) * .5)) * st(.55, .8, np.abs(((p[..., 2] / .055) % 1) - .5) * 2) * st(1.3, 1.36, p[..., 2]) * st(-.4, .1, np.abs(n[..., 0])); o = mix(o, (226, 218, 190), teeth); return eyes(o, p, hd, head, .095, .087, .125, .017, (14, 13, 10), (160, 140, 60)) * (.72 + .5 * g)[..., None]


@coat
def lion(c, p, n, w, H, J):
    lum = c.mean(-1) / 255; y = p[..., 1] / H; head = np.clip(w[..., IX['head']] + w[..., IX['jaw']], 0, 1); hd = p - J['head'][0]; o = mix(np.array([196, 152, 98.]) * np.ones(p.shape), (166, 122, 76), st(.65, 1.0, y)); under = st(-.2, -.75, n[..., 1]); o = mix(o, (226, 204, 168), under)
    muzzle = head * st(.17, .24, hd[..., 2] / H); o = mix(o, (228, 212, 184), muzzle * .7 * st(.06, -.02, hd[..., 1] / H)); dark = head * st(.30, .16, lum) * st(.1, .2, hd[..., 2] / H); o = mix(o, (46, 30, 24), dark * .85); tail = w[..., IX['tail3']]; o = mix(o, (44, 32, 26), st(.75, .98, tail) * st(-.95, -1.12, p[..., 2] / H)); ear = w[..., IX['earL']] + w[..., IX['earR']]; o = mix(o, (52, 38, 30), np.clip(ear, 0, 1) * st(.1, -.4, n[..., 2]))
    return o * (.86 + .24 * noise(p, 90, 5))[..., None]


@coat
def gazelle(c, p, n, w, H, J):
    y = p[..., 1] / H; legs_ = w[..., IX['FL1']:IX['BR3'] + 1].sum(-1); head = w[..., IX['head']]; hd = p - J['head'][0]; low = .60 + .03 * (noise(p, 8, 1) - .5)
    o = mix(np.array([196, 134, 78.]) * np.ones(p.shape), (178, 116, 64), st(.8, 1.0, y)); o = mix(o, (240, 234, 220), np.maximum(st(low + .015, low - .015, y) * (1 - legs_), st(-.3, -.7, n[..., 1]))); o = mix(o, (34, 24, 20), st(.055, .035, np.abs(y - low - .055 - .05 * p[..., 2] / H)) * (1 - head) * (1 - legs_ * .9) * st(.1, .5, np.abs(n[..., 0])) * st(-.75, -.5, p[..., 2] / H) * st(.62, .4, p[..., 2] / H))
    rump = st(-.62, -.74, p[..., 2] / H) * (1 - legs_ * .5); o = mix(o, (240, 234, 220), rump * st(.12, .3, y) * .9); o = mix(o, (240, 232, 216), legs_ * st(.3, -.4, n[..., 0] * np.sign(p[..., 0])) * .8); o = mix(o, (46, 30, 24), head * st(.03, .0, np.abs(np.abs(p[..., 0]) / H - .075)) * st(.1, .2, hd[..., 2] / H) * .7); o = mix(o, (28, 22, 20), head * st(.36, .42, hd[..., 2] / H)); return o * (.88 + .2 * noise(p, 90, 5))[..., None]


def spikes(H, J):
    """A gazelle's horns: ringed, long, a little apart, bent back and then up. On the 'horn' bone."""
    P, T, base = [], [], 0; top = J['head'][0] + np.array([0, 0.12 * H, 0.02 * H])
    for s in (-1, 1):
        n, m = 26, 7; path = lambda t: top + H * np.array([s * (.045 + .07 * np.sin(t * 2.4)), .52 * t, -.17 * np.sin(t * 2.6) + .03 * t]); c = np.array([path(i / (n - 1)) for i in range(n)])
        for i in range(n):
            d = c[min(n - 1, i + 1)] - c[max(0, i - 1)]; d /= np.linalg.norm(d); a = np.cross(d, [.3, .1, 1]); a /= np.linalg.norm(a); b = np.cross(d, a); t = i / (n - 1); r = H * (.024 * (1 - t) ** .8 + .002) * (1 + .12 * (i % 2) * (t < .8)); P += [c[i] + r * (a * math.cos(q / m * 6.2832) + b * math.sin(q / m * 6.2832)) for q in range(m)]
        T += [[base + i * m + q, base + i * m + (q + 1) % m, base + (i + 1) * m + q] for i in range(n - 1) for q in range(m)] + [[base + i * m + (q + 1) % m, base + (i + 1) * m + (q + 1) % m, base + (i + 1) * m + q] for i in range(n - 1) for q in range(m)]; base += n * m
    return np.array(P, 'f4'), np.array(T, 'i4')


def mane(H, J, goal):
    """A lion's: heavy hair from the brow and the cheeks round the throat to the shoulders and down the chest, in locks. On the 'horn' bone, so a lioness has none."""
    from skimage.measure import marching_cubes
    import bpy
    h, nk, ch = (np.array(J[b][0]) for b in ('head', 'neck1', 'chest')); h = h * [0, 1, 1]; nk = nk * [0, 1, 1]; ch = ch * [0, 1, 1]
    B = [(h + H * np.array([0, .035, .0]), h + H * np.array([0, .01, -.1]), .15 * H, .2 * H, (.95, 1, 1)), (h + H * np.array([0, -.1, -.0]), nk + H * np.array([0, -.1, .06]), .17 * H, .215 * H, (.85, 1, 1)), (h * .4 + nk * .6 + H * np.array([0, .06, 0]), nk + H * np.array([0, .06, -.1]), .2 * H, .19 * H, (.85, 1, 1)), (nk + H * np.array([0, -.2, .1]), nk + H * np.array([0, -.36, .02]), .16 * H, .08 * H, (.8, 1, 1))]
    st_ = .017 * H; lo = np.min([b[0] for b in B] + [b[1] for b in B], 0) - .36 * H; hi = np.max([b[0] for b in B] + [b[1] for b in B], 0) + .36 * H; n = np.ceil((hi - lo) / st_).astype(int); g = np.stack(np.meshgrid(*[lo[k] + np.arange(n[k]) * st_ for k in range(3)], indexing='ij'), -1); D = []
    for a, b, r0, r1, s in B: s = np.array(s); a2, b2 = a / s, b / s; d = b2 - a2; x = g / s - a2; t = np.clip(x @ d / (d @ d), 0, 1); D.append((np.linalg.norm(x - t[..., None] * d, axis=-1) - (r0 + (r1 - r0) * t)) * min(s))
    D = np.stack(D, -1); m = D.min(-1); k = .05 * H; f = m - k * np.log(np.exp(-np.minimum(20, (D - m[..., None]) / k)).sum(-1))
    # (locks: ridges that run back and down; the face cut clear of it, the ears showing)
    f += .06 * H * (np.abs(noise(g * np.array([1, .38, .5]), 13 / H, 5) - .5) * 2 - .5) + .025 * H * (noise(g * np.array([1, .5, .5]), 34 / H, 6) - .5); q = g - (h + H * np.array([0, -.075, .2])); f = np.maximum(f, .15 * H - np.linalg.norm(q / [.82, 1.05, 1], axis=-1))
    v, t, *_ = marching_cubes(f, 0, spacing=(st_,) * 3); v = v + lo; me = bpy.data.meshes.new('mane'); me.from_pydata(v.tolist(), [], t.tolist()); o = bpy.data.objects.new('mane', me); bpy.context.scene.collection.objects.link(o); d = o.modifiers.new('lod', 'DECIMATE'); d.ratio = min(1, goal / len(t)); d.use_collapse_triangulate = True
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); q = e.to_mesh(); q.calc_loop_triangles(); V = np.array([x.co[:] for x in q.vertices], 'f4'); T = np.array([list(x.vertices) for x in q.loop_triangles], 'i4'); e.to_mesh_clear(); bpy.data.objects.remove(o); return V, T


def bake(level, size, box):
    """Rest place, normal and weights of every pixel of the picture (its cells laid out by box), from the fullest level."""
    p, uv, w, m, t = level; W, H = size; n = normals(p, t); P = np.zeros((H, W, 3), 'f4'); N = np.zeros((H, W, 3), 'f4'); G = np.zeros((H, W, w.shape[1]), 'f4'); on = np.zeros((H, W), bool)
    q = uv * [W, H]
    for a, b, c in t:
        A, B, C = q[a], q[b], q[c]; x0, y0 = np.floor(np.minimum(np.minimum(A, B), C)).astype(int) - 1; x1, y1 = np.ceil(np.maximum(np.maximum(A, B), C)).astype(int) + 1
        x0, y0, x1, y1 = max(0, x0), max(0, y0), min(W, x1), min(H, y1)
        if x1 <= x0 or y1 <= y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5); d = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1])
        if abs(d) < 1e-9: continue
        u = ((B[1] - C[1]) * (X - C[0]) + (C[0] - B[0]) * (Y - C[1])) / d; v = ((C[1] - A[1]) * (X - C[0]) + (A[0] - C[0]) * (Y - C[1])) / d; s = 1 - u - v; k = (u > -0.02) & (v > -0.02) & (s > -0.02)
        if not k.any(): continue
        uu, vv, ss = u[k][:, None], v[k][:, None], s[k][:, None]; I = (Y[k].astype(int), X[k].astype(int)); P[I] = uu * p[a] + vv * p[b] + ss * p[c]; N[I] = uu * n[a] + vv * n[b] + ss * n[c]; G[I] = uu * w[a] + vv * w[b] + ss * w[c]; on[I] = True
    return P, N / np.maximum(1e-6, np.linalg.norm(N, axis=-1, keepdims=True)), G, on


def spread(c, on, r=6):
    """The colours carried past the edges of each piece, so none of the empty picture shows at a seam."""
    c = c.copy(); on = on.copy()
    for _ in range(r):
        s = np.zeros(c.shape, 'f4'); k = np.zeros(on.shape, 'f4')
        for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)): s += np.roll(c * on[..., None], (dy, dx), (0, 1)); k += np.roll(on, (dy, dx), (0, 1))
        new = ~on & (k > 0); c[new] = s[new] / k[new][:, None]; on |= new
    c[~on] = c[on].mean(0) if on.any() else 90
    return c


def normals(p, t):
    key = np.unique(np.round(p, 5), axis=0, return_inverse=True)[1].reshape(-1); f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]); s = np.zeros((key.max() + 1, 3))
    for k in range(3): np.add.at(s, key[t[:, k]], f)
    s /= np.maximum(1e-9, np.linalg.norm(s, axis=1, keepdims=True)); return s[key]


def antlers(H, J, k=1.0):
    """A chital's: two long beams curved out, back and up, a brow tine, a fork at the top. In the body's frame, on the 'horn' bone."""
    P, T, base = [], [], 0; top = J['head'][0] + np.array([0, 0.13 * H, 0.03 * H])
    for s in (-1, 1):
        beam = lambda t: top + H * np.array([s * (0.04 + 0.30 * np.sin(t * 2.0)), 0.95 * t - 0.05 * t * t, -0.36 * np.sin(t * 2.1) + 0.16 * t * t])
        for path, r0, r1 in ((beam, 0.020, 0.007), (lambda t: beam(0.05) + H * np.array([s * 0.05 * t, 0.2 * t, 0.17 * t]), 0.012, 0.004), (lambda t: beam(0.68) + H * np.array([s * -0.06 * t, 0.17 * t, -0.13 * t]), 0.010, 0.004)):
            n, m = 9, 6; c = np.array([path(i / (n - 1)) for i in range(n)])
            for i in range(n):
                d = c[min(n - 1, i + 1)] - c[max(0, i - 1)]; d /= np.linalg.norm(d); a = np.cross(d, [0.3, 0.1, 1]); a /= np.linalg.norm(a); b = np.cross(d, a); r = H * (r0 + (r1 - r0) * i / (n - 1))
                P += [c[i] + r * (a * math.cos(q / m * 6.2832) + b * math.sin(q / m * 6.2832)) for q in range(m)]
            T += [[base + i * m + q, base + i * m + (q + 1) % m, base + (i + 1) * m + q] for i in range(n - 1) for q in range(m)] + [[base + i * m + (q + 1) % m, base + (i + 1) * m + (q + 1) % m, base + (i + 1) * m + q] for i in range(n - 1) for q in range(m)]
            base += n * m
    return np.array(P, 'f4'), np.array(T, 'i4')


def write(out, name, S, levels, J, picture, size):
    os.makedirs(out, exist_ok=True); data = bytearray(); info = {'name': name, 'high': S['high'], 'biped': bool(S.get('biped')), 'levels': []}
    lo = np.min([L[0].min(0) for L in levels], 0); hi = np.max([L[0].max(0) for L in levels], 0); info['box'] = [lo.tolist(), hi.tolist()]
    for p, uv, w, m, t in levels:
        n = normals(p, t); o = np.argsort(-w, 1)[:, :4]; v = np.take_along_axis(w, o, 1); v /= v.sum(1, keepdims=True); q = np.round(v * 255).astype(int); q[:, 0] += 255 - q.sum(1)
        g = {'vertices': len(p), 'indices': t.size}
        for key, a in (('position', np.round((p - lo) / (hi - lo) * 65535).astype('u2')), ('normal', np.round(n * 127).astype('i1')), ('uv', np.round(np.clip(uv, 0, 1) * 65535).astype('u2')), ('bones', o.astype('u1')), ('weights', q.astype('u1')), ('index', t.astype('u2'))):
            data.extend(b'\0' * (-len(data) % 4)); g[key] = len(data)
            if key in ('position', 'normal'): a = np.concatenate([a, np.zeros((len(a), 1), a.dtype)], 1)
            data.extend(a.tobytes())
        info['levels'].append(g)
    info['joints'] = {k: [[round(float(x), 4) for x in a] for a in v] for k, v in J.items()}
    data.extend(b'\0' * (-len(data) % 4)); open(os.path.join(out, name + '.bin'), 'wb').write(data); json.dump(info, open(os.path.join(out, name + '.json'), 'w')); picture.save(os.path.join(out, name + '.webp'), quality=84, method=6)
    print(name, [L[4].shape[0] for L in levels], 'triangles', len(data) // 1024, 'KB', picture.size, [round(float(v), 2) for v in hi - lo])


def make(name, src, out):
    S = SPECIES[name]; levels, J, pics = sculpt(name, S) if S.get('body') else read(name, S, src); finish(name, S, levels, J)
    # life size, its feet on the ground, its middle over the origin
    p = levels[0][0]; foot = min(np.percentile(p[:, 1], 0.2), 1e9); cz = J['chest'][0][2] if not S.get('biped') else J['hips'][0][2]; near = np.abs(p[:, 2] - J['FL1' if 'FL1' in J else 'chest'][0][2]) < 0.06 * np.ptp(p[:, 2]); body = near & (levels[0][2][:, IX['earL']] + levels[0][2][:, IX['earR']] + levels[0][2][:, IX['head']] < 0.2)
    k = 1 if S.get('body') else S['high'] / (p[body, 1].max() - foot); mid = (J['BL1'][0][2] + J['FL1'][0][2]) / 2 if 'FL1' in J else J['hips'][0][2]; mx = np.mean([J['hips'][0][0], J['chest'][0][0]])
    for L in levels: L[0] = (L[0] - [mx, foot, mid]) * k
    J = {b: tuple((np.array(q) - [mx, foot, mid]) * k for q in v) for b, v in J.items()}
    if S.get('bulk'):
        for L in levels: b = L[2][:, IX['FL1']:IX['BR3'] + 1].sum(1); L[0][:, 0] *= 1 + (S['bulk'] - 1) * (1 - 0.3 * b)
    H = S['high']
    if S.get('antlers'):
        ap, at = antlers(H, J)
        J.setdefault('horn', (J['head'][1], J['head'][1] + [0, 0.1, 0]))
        for i, L in enumerate(levels[:2]):
            w = np.zeros((len(ap), len(BONES)), 'f4'); w[:, IX['horn']] = 1; L[4] = np.concatenate([L[4], at + len(L[0])]); L[0] = np.concatenate([L[0], ap]); L[1] = np.concatenate([L[1], np.tile([0.5, 0.5], (len(ap), 1))]); L[2] = np.concatenate([L[2], w]); L[3] = np.concatenate([L[3], np.full(len(ap), len(pics))])
        pics = pics + [('antler', Image.new('RGB', (8, 8), (142, 112, 80)))]
    if S.get('spikes') or S.get('mane'):
        J['horn'] = (J['head'][0] + np.array([0, 0, 0.0]), J['head'][0] + np.array([0, 0.1, 0]))
        for i, L in enumerate(levels):
            if S.get('spikes') and i > 1: continue
            ap, at = spikes(H, J) if S.get('spikes') else mane(H, J, (2600, 700, 200)[i]); w = np.zeros((len(ap), len(BONES)), 'f4'); w[:, IX['horn']] = 1
            # (its picture: round the face across, from the face back along it)
            q = ap - J['head'][0] - H * np.array([0, -.05, .1]); u = np.clip(np.arctan2(q[:, 0], q[:, 1]) / 6.2832 + .5, .01, .99); v = np.clip(.05 + np.linalg.norm(q, axis=1) / (.8 * H), .02, .98)
            L[4] = np.concatenate([L[4], at + len(L[0])]); L[0] = np.concatenate([L[0], ap]); L[1] = np.concatenate([L[1], np.stack([u, v], 1) if S.get('mane') else np.tile([0.5, 0.5], (len(ap), 1))]); L[2] = np.concatenate([L[2], w]); L[3] = np.concatenate([L[3], np.full(len(ap), len(pics))])
        if S.get('mane'):
            n = 1024; g = np.stack(np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n)), -1); x, y = g[..., 0], 1 - g[..., 1]; w3 = lambda fx, fy, k: noise(np.stack([x * fx + .6 * noise(np.stack([x * 9, y * 5, x * 0 + k], -1), 1, k), y * fy, x * 0 + k], -1), 1, k)
            hair = .5 * w3(150, 5, 1) + .3 * w3(330, 9, 2) + .2 * w3(60, 4, 3); low = st(.25, .02, np.minimum(x, 1 - x)); k = np.clip(st(.75, .15, y) * (1 - .7 * low) + .25 * (w3(12, 3, 4) - .5), 0, 1)[..., None]
            a = np.array([40, 28, 23.]) * (1 - k) + np.array([172, 122, 74.]) * k; pics = pics + [('mane', Image.fromarray(np.clip(a * (.42 + 1.05 * hair)[..., None], 0, 255).astype('u1')))]
        else: pics = pics + [('antler', Image.new('RGB', (8, 8), (44, 36, 32)))]
    # its pictures side by side in one: the big ones a cell each, flat colours a strip at the right
    big = [i for i, (n, im) in enumerate(pics) if im is not None and im.size[0] > 64]; flat = [i for i in range(len(pics)) if i not in big]; C = 1024 if len(big) < 3 else 768; Wd = C * max(1, len(big)) + (32 if flat else 0); im = Image.new('RGB', (Wd, C), (110, 90, 70)); box = {}
    same = {}
    for i in list(big):
        s = pics[i][1].tobytes()
        if s in same: box[i] = same[s]; big.remove(i)
        else: same[s] = i
    C = 1024 if len(big) < 3 else 768; Wd = C * max(1, len(big)) + (32 if flat else 0); im = Image.new('RGB', (Wd, C), (110, 90, 70))
    for q, i in enumerate(big): im.paste(pics[i][1].convert('RGB').resize((C, C), Image.LANCZOS), (q * C, 0)); box[i] = (q * C, 0, C, C)
    for i in [i for i in box if isinstance(box[i], int)]: box[i] = box[box[i]]
    for q, i in enumerate(flat): nm = pics[i][0].lower(); col = TINT['eye'] if 'eye' in nm else pics[i][1].getpixel((0, 0)) if pics[i][1] else (120, 100, 84); im.paste(pics[i][1].resize((32, C // len(flat)), Image.BICUBIC) if nm == 'mane' else Image.new('RGB', (32, C // len(flat)), tuple(col)), (Wd - 32, q * (C // len(flat)))); box[i] = (Wd - 32 + 8, q * (C // len(flat)) + 8, 16, C // len(flat) - 16)
    for L in levels:
        uv, m = L[1], L[3]; nu = np.empty_like(uv)
        for i, (x, y, w, h) in box.items():
            s = m == i; u = uv[s] - np.floor(uv[s] - 1e-6) if len(uv[s]) else uv[s]; nu[s] = np.stack([(x + u[:, 0] * w) / Wd, (y + (1 - u[:, 1]) * h) / C], 1)
        L[1] = nu
    a = np.asarray(im, 'f4').copy()
    if S.get('coat'):
        P, N, G, on = bake(levels[0], (Wd, C), box); eye = [box[i] for i in flat if 'eye' in pics[i][0].lower() or pics[i][0] in ('antler', 'mane')]
        for x, y, w, h in eye: on[:, max(0, Wd - 32):] = on[:, max(0, Wd - 32):] & False
        hold = a.copy(); col = COATS[S['coat']](a, P, N, G, H, J); a = spread(np.where(on[..., None], col, a), on | (np.arange(Wd) >= Wd - 32)[None, :] if flat else on)
        for i in box:
            if pics[i][0] == 'mane': x, y, w, h = box[i]; a[y:y + h, x:x + w] = hold[y:y + h, x:x + w]
    im = Image.fromarray(np.clip(a, 0, 255).astype('u1')); im = im.resize((min(2048, Wd), round(C * min(2048, Wd) / Wd)), Image.LANCZOS) if Wd > 2048 else im
    # (where its mouth is: the foremost of its head, under the middle of it)
    p, w = levels[0][0], levels[0][2]; hd = (w[:, IX['head']] + w[:, IX['jaw']] > 0.6) & (np.abs(p[:, 0]) < 0.08 * H) & (p[:, 1] < J['head'][0][1] + 0.12 * H); q = p[hd]; m = q[np.argsort(-q[:, 2])[:12]].mean(0); J['mouth'] = (m, m)
    write(out, name, S, levels, J, im, (Wd, C))


if __name__ == '__main__':
    for s in sys.argv[3:] or SPECIES: make(s, sys.argv[1], sys.argv[2])

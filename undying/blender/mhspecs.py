# Cast built on the MakeHuman body (see mhchar.py), matched to the character sheets.
# Colours are the sheets' palettes; painted slots carry their albedo in vertex colours,
# so `colors` only names the emissive glow and the shiny metals.
C = 'expression/units/caucasian/'

MH = {
    # 01 - The Undying: 1.85 m, lean and hard, gaunt cheeks, deep-set eyes, heavy brow; looks 35.
    'ash': dict(
        body=dict(gender=1, age=36, muscle=0.78, weight=0.3, height=0.62, proportions=1.0, race=(0.3, 0.12, 0.58)),
        details={C + 'eyebrows-left-down': 0.45, C + 'eyebrows-right-down': 0.45,
                 'cheek/l-cheek-volume-decr': 0.8, 'cheek/r-cheek-volume-decr': 0.8,
                 'cheek/l-cheek-bones-incr': 0.5, 'cheek/r-cheek-bones-incr': 0.5,
                 'eyebrows/eyebrows-trans-forward': 0.6, 'eyebrows/eyebrows-trans-down': 0.3,
                 'eyes/l-eye-push1-in': 0.4, 'eyes/r-eye-push1-in': 0.4,
                 'forehead/forehead-temple-decr': 0.4, 'head/head-square': 0.25, 'chin/chin-width-incr': 0.2,
                 'nose/nose-hump-incr': 0.3, 'torso/torso-vshape-incr': 0.3},
        hands=('relaxed', 'grip'), height_m=1.85,
        skin='#855739', blush='#8e4630', lips='#5e2e26', hair_color='#2B2522', iris='#2A1A12', stubble=0.2,
        forehead=dict(kind='wound', w=0.035, h=0.05, dy=0.047, glow='#FFC27A', ember='#E8692A', halo='#E8692A', halo_r=0.03, halo_k=0.45),
        hair=dict(kind='jata', color='#2B2522', gray=0.35, knot=0.11, back=11, front=(4, 5), thick=0.025, length=0.5, front_len=0.4),
        brow_thick=1.25, beard='short', beard_len=0.02, beard_gray=0.3,
        lower=dict(kind='dhoti', color='#7A4A2E', length=0.45, loose=0.032, dirt=0.3, ragged=0.012, pleat_to=0.78, slot='cloth2'),
        items=[('mantle', dict(color='#3A3836')),
               ('rope_belt', dict(color='#6B5A45')),
               ('limb_wraps', dict(a='foreL', b='handL', t0=0.22, t1=1.0, color='#56524D')),
               ('limb_wraps', dict(a='foreR', b='handR', t0=0.22, t1=1.0, color='#56524D')),
               ('limb_wraps', dict(a='shinL', b='footL', t0=0.36, t1=0.97, color='#56524D')),
               ('limb_wraps', dict(a='shinR', b='footR', t0=0.36, t1=0.97, color='#56524D'))],
        props=[('sword_undying', 'handR')],
        colors={'glow': '#FFC27A', 'metal': '#5E5F5C', 'gold': '#8a7a5a'}, glowI=1.5, decimate=0.5),

    # 02 - The young prince: 1.82 m, athletic, full cheeks, clean-shaven but for a thin mustache.
    'ash_young': dict(
        body=dict(gender=1, age=21, muscle=0.72, weight=0.48, height=0.58, proportions=1.0, race=(0.3, 0.12, 0.58)),
        details={'cheek/l-cheek-volume-incr': 0.35, 'cheek/r-cheek-volume-incr': 0.35, 'torso/torso-vshape-incr': 0.35,
                 'eyebrows/eyebrows-trans-forward': 0.2},
        hands=('relaxed', 'grip'), height_m=1.82,
        skin='#8E5B3D', blush='#a24c34', lips='#6e3428', hair_color='#1E1A18', iris='#2B1B10',
        forehead=dict(kind='jewel', w=0.03, h=0.042, dy=0.047, glow='#D8F6FF', gem='#9FE3F0', halo='#9FE3F0', halo_r=0.028, halo_k=0.3),
        hair=dict(kind='topknot', color='#1E1A18', height=0.1, radius=0.04, band_color='#D1A447', band_h=0.04),
        mustache=dict(size=0.42, droop=0.35, part=0.12), brow_angle=0.5,
        lower=dict(kind='dhoti', color='#C4843A', border='#D4A64A', length=0.62, loose=0.028, gather=0.65, pleat_to=1.0, tuck=0.5, slot='cloth'),
        items=[('kavacha', dict(metal='#7E5A2E', trim='#D1A447')),
               ('silk_sash', dict(color='#A8241C', side=1)),
               ('collar', {}), ('keyura', {}), ('bangles', dict(count=2)), ('kundala', {})],
        props=[('sword_young', 'handR')],
        colors={'glow': '#D8F6FF', 'metal': '#7E5A2E', 'gold': '#D1A447'}, glowI=1.4, decimate=0.5),

    # 03 - The boy: 1.25 m, six heads tall, thin, knobbly joints, big eyes.
    'ash_boy': dict(
        body=dict(gender=1, age=10, muscle=0.4, weight=0.22, height=0.5, proportions=0.9, race=(0.3, 0.12, 0.58)),
        details={'eyes/l-eye-scale-incr': 0.25, 'eyes/r-eye-scale-incr': 0.25},
        hands=('relaxed', 'relaxed'), height_m=1.25,
        skin='#946142', blush='#a85438', lips='#7a3e30', hair_color='#1C1816', iris='#24170F',
        forehead=dict(kind='jewel', w=0.027, h=0.037, dy=0.03, glow='#E3FAFF', gem='#5FC9DE', halo='#5FC9DE', halo_r=0.024, halo_k=0.3),
        hair=dict(kind='topknot', color='#1C1816', height=0.032, radius=0.016, band_color=None, band_h=0.016, thread='#EDE3B0',
                  cap=dict(volume=0.0035, grooves=36, groove_depth=0.08, back_volume=0.002, color='#3A2B22')),
        brow_thick=0.75, brow_angle=0.4,
        lower=dict(kind='dhoti', color='#E3DAC6', length=0.1, loose=0.018, gather=0.3, pleat_to=0.75, pleat_w=0.7, tuck=0.45, patch='R', slot='cloth'),
        items=[('thread3', dict(color='#EDE3B0'))],
        colors={'glow': '#E3FAFF', 'gold': '#D1A447'}, glowI=1.3, decimate=0.6),

    'dbg': dict(body=dict(gender=1, age=34, muscle=0.8, weight=0.42, height=0.55, proportions=1.0, race=(0.25, 0.2, 0.55)),
                hands=('relaxed', 'grip'), skin='#86604c', height_m=1.84, ao=False,
                debug_helpers={'helper-hair': '#3050c0', 'helper-skirt': '#c03030'}),
}


from mhspecs2 import CAST as _CAST   # the rest of the cast
MH.update(_CAST)
from mhspecs3 import FOES as _FOES   # enemies and bosses
MH.update(_FOES)

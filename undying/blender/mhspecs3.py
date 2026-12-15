# Enemies and bosses on the MakeHuman body: interim designs from the written briefs, rebuilt against the
# reference sheets as those arrive. Bosses are built at about 1.9 m and carry `scale`, the size the game
# shows them at; `hunch` bends the spine at runtime; `floats` marks the ones that hover with no legs.
from mhspecs2 import RACE, lr, merge

GAUNT = merge(lr('cheek/%s-cheek-volume-decr', 1.0), lr('cheek/%s-cheek-bones-incr', 0.7), lr('eyes/%s-eye-push1-in', 0.7),
              {'forehead/forehead-temple-decr': 1.0, 'neck/neck-scale-horiz-decr': 0.7})
LONG_ARMS = merge(lr('armslegs/%s-lowerarm-scale-vert-incr', 0.8), lr('armslegs/%s-upperarm-scale-vert-incr', 0.4),
                  lr('armslegs/%s-hand-fingers-length-incr', 1.0))
POINTED = merge(lr('ears/%s-ear-shape-pointed', 1.0), lr('ears/%s-ear-scale-vert-incr', 0.7))
BRUTE = {'head/head-square': 0.6, 'chin/chin-width-incr': 0.8, 'chin/chin-prominent-incr': 0.5, 'nose/nose-scale-horiz-incr': 0.7,
         'mouth/mouth-scale-horiz-incr': 0.4, 'eyebrows/eyebrows-trans-down': 0.7, 'torso/torso-vshape-incr': 0.7,
         'neck/neck-scale-horiz-incr': 1.0}

FOES = {
    # Preta, a hungry ghost: starved to the bone but for the swollen belly; a needle neck and a tiny mouth, long arms, claws.
    'preta': dict(
        body=dict(gender=1, age=55, muscle=0.05, weight=0.0, height=0.3, proportions=0.4, race=RACE),
        details=merge(GAUNT, LONG_ARMS, POINTED, lr('armslegs/%s-upperarm-fat-decr', 1.0), lr('armslegs/%s-lowerarm-fat-decr', 1.0),
                      {'stomach/stomach-pregnant-incr': 0.9, 'neck/neck-scale-horiz-decr': 1.0, 'mouth/mouth-scale-horiz-decr': 0.9}),
        hands=('claw', 'claw'), height_m=1.6, hunch=0.55,
        skin='#6E7A62', blush='#5E6A52', lips='#34362C', hair_color='#8A8678', iris='#D8FF6A', glow_eyes=True, cavity=1.7,
        hair=dict(kind='wild', color='#8A8678', length=0.44, gray=0.25, seed=3, gravity=0.75, stiff=0.6),
        brow_thick=0.5, brow_color='#6A6A5A',
        items=[('loincloth', dict(color='#3A3328', ragged=0.06, dirt=0.7, length=-0.5)), ('claws', dict(length=0.045, color='#2A2418'))],
        colors={'glow': '#D8FF6A'}, glowI=1.9, decimate=0.32),

    # The drowned: bloated sea-dead of Dvaraka in corroded armour, weed-dark hair hanging wet, barnacles, cold cyan eyes.
    'drowned': dict(
        body=dict(gender=1, age=35, muscle=0.45, weight=0.95, height=0.5, proportions=0.5, race=RACE),
        details=merge(lr('eyes/%s-eye-push1-in', 0.4), lr('cheek/%s-cheek-volume-incr', 0.8),
                      {'stomach/stomach-pregnant-incr': 0.45, 'neck/neck-double-incr': 0.7, 'mouth/mouth-angles-down': 0.7}),
        hands=('claw', 'claw'), height_m=1.8, hunch=0.25,
        skin='#5E7472', blush='#4E6466', lips='#2E3A3E', hair_color='#1E2A22', iris='#6AF0FF', glow_eyes=True, cavity=1.2,
        hair=dict(kind='long', color='#1E2A22', length=0.5, phi=0, span=100, front=(2, 2), thick=0.024, gravity=1.0, extra=8,
                  ragged=0.14, sheen=0.6),
        brow_thick=0.6,
        items=[('loincloth', dict(color='#2E3A34', ragged=0.07, dirt=0.7, length=-0.6)), ('kavacha', dict(metal='#4A6A60', trim='#7A8A6A')),
               ('barnacles', dict(n=90)), ('claws', dict(length=0.03, color='#2A3230'))],
        colors={'glow': '#6AF0FF', 'metal': '#4A6A60', 'gold': '#7A8A6A'}, glowI=1.9, decimate=0.32),

    # Vetala: a corpse-riding spirit, bone-pale and gaunt; wild white hair, torn wings, a shroud where the legs should be.
    'vetala': dict(
        body=dict(gender=1, age=70, muscle=0.1, weight=0.05, height=0.45, proportions=0.5, race=RACE),
        details=merge(GAUNT, POINTED, lr('armslegs/%s-hand-fingers-length-incr', 1.0), lr('armslegs/%s-lowerarm-scale-vert-incr', 0.5),
                      {'nose/nose-hump-incr': 0.6, 'nose/nose-scale-vert-incr': 0.5, 'chin/chin-prominent-incr': 0.5}),
        hands=('claw', 'claw'), height_m=1.85, cut_legs=True, floats=True, arm_out=0.12,
        skin='#D6CCB8', blush='#B8A898', lips='#6A5A5A', hair_color='#E8E4DC', iris='#FF3030', glow_eyes=True, cavity=1.5,
        hair=dict(kind='wild', color='#E8E4DC', length=0.5, seed=5),
        brow_thick=0.7, brow_color='#E8E4DC',
        items=[('shroud', dict(color='#4A3A44', bulge=0.08)), ('wings', dict(color='#3A2436', span=0.9)), ('claws', dict(length=0.05, color='#2A1A20'))],
        colors={'glow': '#FF3030'}, glowI=2.0, decimate=0.32),

    # Rakshasa: a red-skinned giant of the night; horns, tusks, a topknot, a garland of skulls, a studded club.
    'rakshasa': dict(
        body=dict(gender=1, age=40, muscle=1.0, weight=0.85, height=0.9, proportions=0.6, race=RACE),
        details=merge(POINTED, lr('cheek/%s-cheek-bones-incr', 0.6), lr('eyes/%s-eye-scale-incr', 0.4), BRUTE,
                      {'stomach/stomach-pregnant-incr': 0.4}),
        hands=('relaxed', 'grip'), height_m=1.95, scale=1.33,
        skin='#7A2F2F', blush='#8A2A2A', lips='#3A1414', hair_color='#141010', iris='#FFD23A', glow_eyes=True, cavity=1.3, stubble=0.2,
        hair=dict(kind='topknot', color='#141010', height=0.085, radius=0.04, band_color='#D1A447', band_h=0.03),
        brow_thick=1.7, brow_angle=1.2,
        items=[('loincloth', dict(color='#3A2A50', ragged=0.03, dirt=0.4, length=-0.65)), ('horns', dict(kind='up', length=0.21, r=0.026)),
               ('tusks', dict(length=0.05)), ('garland', dict(kind='skulls', drop=('waist', -0.06))), ('vambraces', dict(slot='gold')), ('keyura', {}),
               ('kundala', dict(d=0.06))],
        props=[('club', 'handR')],
        colors={'glow': '#FFD23A', 'gold': '#A08030'}, glowI=1.7, decimate=0.38),

    # Dakini: a flesh-eating witch, dusk-violet, long-limbed and quick; wild black hair, crimson rags, bone ornaments.
    'dakini': dict(
        body=dict(gender=0, age=30, muscle=0.4, weight=0.15, height=0.6, proportions=0.6, race=RACE, cup=0.4, firmness=0.6),
        details=merge(POINTED, LONG_ARMS, lr('cheek/%s-cheek-bones-incr', 0.8), lr('cheek/%s-cheek-volume-decr', 0.6),
                      lr('eyes/%s-eye-scale-incr', 0.3), {'chin/chin-prominent-incr': 0.3, 'neck/neck-scale-vert-incr': 0.5}),
        hands=('claw', 'claw'), height_m=1.85, hunch=0.2,
        skin='#3D2C42', blush='#4A2A4A', lips='#1A0A18', hair_color='#0E0A10', iris='#FF2A6A', glow_eyes=True, cavity=1.2,
        hair=dict(kind='wild', color='#0E0A10', length=0.62, gravity=0.85, stiff=0.6, seed=11),
        brow_thick=0.7, brow_angle=1.0,
        items=[('blouse', dict(color='#2A0A18')), ('skirt', dict(color='#5A1530', border='#2A0A18', length=0.92, ragged=0.1, flare=0.06)),
               ('garland', dict(kind='skulls', skull_r=0.02, drop=('waist', -0.16))), ('claws', dict(length=0.05, color='#2A0A18')),
               ('bangles', dict(count=3))],
        colors={'glow': '#FF2A6A', 'gold': '#A88040'}, glowI=1.9, decimate=0.32),

    # ---- bosses ----
    # Kapala, lord of the burning ground: charcoal skin split by lava, bull horns, a crown of fire, skulls, a burning mace.
    'kapala': dict(
        body=dict(gender=1, age=45, muscle=1.0, weight=0.75, height=0.9, proportions=0.6, race=RACE),
        details=merge(lr('cheek/%s-cheek-bones-incr', 0.8), POINTED, BRUTE),
        hands=('relaxed', 'grip'), height_m=1.95, scale=1.95,
        skin='#3A2E2A', blush='#4A2A20', lips='#1A0E0A', hair_color='#1A1210', iris='#FFB000', glow_eyes=True, cavity=1.4,
        crack_paint=dict(color='#E8501A', cells=110),
        brow_thick=1.6, brow_angle=1.4,
        items=[('cracks', dict(cells=110)), ('crown', dict(kind='flame', height=0.2)), ('horns', dict(kind='bull', length=0.24)),
               ('tusks', dict(length=0.055)), ('garland', dict(kind='skulls', drop=('waist', -0.08))),
               ('loincloth', dict(color='#3A1A10', length=-0.7, ragged=0.06, dirt=0.5)), ('vambraces', dict(slot='gold')),
               ('pauldrons', dict(slot='gold', spikes=3))],
        props=[('flame_mace', 'handR')],
        colors={'glow': '#FF6A1A', 'gold': '#B86A20'}, glowI=2.2, decimate=0.5),

    # The Vetala-Raja, king of the restless dead: a crown of silver thorns, long white hair, great torn wings.
    'vetala_raja': dict(
        body=dict(gender=1, age=65, muscle=0.35, weight=0.15, height=0.7, proportions=0.6, race=RACE),
        details=merge(GAUNT, POINTED, LONG_ARMS, {'nose/nose-hump-incr': 0.7, 'chin/chin-prominent-incr': 0.6}),
        hands=('claw', 'claw'), height_m=1.9, scale=1.85, cut_legs=True, floats=True, arm_out=0.12,
        skin='#E0D8C4', blush='#C0B0A0', lips='#5A4A4A', hair_color='#F0ECE4', iris='#FF2020', glow_eyes=True, cavity=1.5,
        hair=dict(kind='long', color='#F0ECE4', length=0.62, phi=-14, span=100, front=(2, 2), thick=0.03, ragged=0.12, extra=8),
        brow_thick=0.9, brow_color='#F0ECE4', brow_angle=1.0,
        items=[('crown', dict(kind='spiky', height=0.16, slot='metal', jewel='#B0101A')), ('shroud', dict(color='#3A2A3A', drop=0.95, bulge=0.08)),
               ('wings', dict(color='#2A1630', span=1.25, fingers=4)), ('claws', dict(length=0.06, color='#1A1018')),
               ('cloak', dict(color='#2A1A2A', rag=0.1))],
        colors={'glow': '#FF2020', 'metal': '#C0C8D0', 'gold': '#C0C8D0'}, glowI=2.0, decimate=0.5),

    # Brahmarakshasa, a learned brahmin turned demon: four arms, a white beard and topknot, ash lines, sacred thread;
    # staff, book and a bowl of fire; smoke where his legs should be.
    'brahmarakshasa': dict(
        body=dict(gender=1, age=80, muscle=0.5, weight=0.3, height=0.7, proportions=0.6, race=RACE),
        details=merge(lr('cheek/%s-cheek-volume-decr', 0.6), lr('cheek/%s-cheek-bones-incr', 0.5), POINTED,
                      {'eyebrows/eyebrows-trans-down': 0.4, 'nose/nose-hump-incr': 0.5}),
        hands=('grip', 'relaxed'), height_m=1.9, scale=1.7, cut_legs=True, floats=True, arm_out=0.12,
        skin='#5A6A7A', blush='#5A5A72', lips='#2E3440', hair_color='#E8E8E0', iris='#40D8FF', glow_eyes=True, cavity=1.2,
        mark='tripundra',
        hair=dict(kind='topknot', color='#E8E8E0', height=0.1, radius=0.04, band_color='#40A8C8', band_h=0.03),
        brow_thick=1.3, brow_color='#E8E8E0', beard='long', beard_len=0.18, beard_color='#E8E8E0',
        items=[('extra_arms', {}), ('thread3', dict(color='#E8D8A0')), ('garland', dict(kind='skulls', drop=('waist', -0.04))),
               ('shroud', dict(color='#3A4A5A', drop=0.9, bulge=0.08)), ('pallu', dict(color='#B89050', border='#6A5030', width=0.18, hang_to=1.0, end_w=0.06))],
        props=[('staff', 'handR'), ('book', 'handL'), ('fire_bowl', 'hand2L')],
        colors={'glow': '#40D8FF', 'gold': '#B89050'}, glowI=2.0, decimate=0.5),

    # Kali, the demon of the coming age: indigo-black and split with violet light, four arms, swept-back horns,
    # a crown of black spikes, black armour and a tattered cloak; the trident.
    'kali': dict(
        body=dict(gender=1, age=35, muscle=1.0, weight=0.6, height=0.95, proportions=0.75, race=RACE),
        details=merge(lr('cheek/%s-cheek-bones-incr', 0.9), lr('cheek/%s-cheek-volume-decr', 0.6), BRUTE,
                      {'mouth/mouth-angles-up': 0.2, 'eyebrows/eyebrows-trans-forward': 0.6}),
        hands=('grip', 'claw'), height_m=1.95, scale=2.1,
        skin='#262241', blush='#2C2450', lips='#17121F', hair_color='#0C0A12', iris='#E6C8FF', glow_eyes=True, cavity=1.3,
        brow_thick=1.1, brow_angle=1.5,
        arm_spread=0.3, arm2_splay=-0.22,
        items=[('extra_arms', dict(drop=0.2, back=0.025, inward=0.045, sink=0.04)),
               ('crack_lines', dict(seed=5)),
               ('horns', dict(kind='lyre', length=0.46, r=0.034, color='#3A3440', tip='#5E5470', theta=76, phi=32, ridges=13, segs=10)),
               ('crown', dict(kind='jagged', dy=0.074, band_w=0.04, gap=0.012, jewel=None, slot='metal', spikes=22, spike_len=0.12,
                              tilt=0.05)),
               ('chest_plate', dict(under=0.025)),
               ('pauldrons', dict(fan=(58, 22, -12), spike_len=0.12, thick=0.02, trim='#9B4DFF', reach=0.15)),
               ('vambraces', dict(spikes=3, spike_len=0.05, thick=0.012, t0=0.25)),
               ('tassets', dict(drop=0.05)),
               ('loin_panel', dict(color='#2A1F3A', drop=0.05)),
               ('greaves', {}),
               ('cloak', dict(color='#15131A', rag=0.1, inset=0.13, hem=('ankle', 0.02), spread=0.26, flare=0.05, drift=0.002))],
        props=[('trident', 'handR')],
        colors={'glow': '#C58CFF', 'metal': '#16141C', 'gold': '#4A4160', 'accent': '#ffffff'}, glowI=2.2, decimate=0.5),
}

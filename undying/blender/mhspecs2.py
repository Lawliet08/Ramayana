# The rest of the cast, built on the MakeHuman body like Ashwatthama (see mhspecs.py). These are interim
# designs taken from the written character briefs (docs: the sheet prompt); they get rebuilt against the
# reference sheets as those arrive. Painted slots carry their albedo in vertex colours; `colors` only names
# the emissive glow and the shiny metals.
C = 'expression/units/caucasian/'
RACE = (0.3, 0.12, 0.58)


# a hairline receding at the temples (azimuth degrees from the front -> height above the skull centre)
RECEDE = [(0, 0.05), (28, 0.05), (50, 0.035), (64, 0.0), (74, -0.035), (84, -0.03), (92, -0.02), (104, -0.022), (114, -0.06),
          (140, -0.09), (180, -0.105)]


def lr(name, v):
    return {name % 'l': v, name % 'r': v}


def merge(*ds):
    out = {}
    for d in ds:
        out.update(d)
    return out


CAST = {
    # 08 - Krishna: youthful and serene, dark blue skin, 1.80 m; tall crown with a peacock feather, yellow silk, flute.
    'krishna': dict(
        body=dict(gender=1, age=24, muscle=0.62, weight=0.45, height=0.55, proportions=1.0, race=(0.35, 0.15, 0.5)),
        details=merge(lr('cheek/%s-cheek-volume-incr', 0.15), lr('eyes/%s-eye-scale-incr', 0.15), {'torso/torso-vshape-incr': 0.4,
                      'mouth/mouth-angles-up': 0.1, 'nose/nose-scale-horiz-decr': 0.2}),
        hands=('relaxed', 'grip'), height_m=1.80,
        skin='#3A5A8C', blush='#46508E', lips='#30305A', hair_color='#15131A', iris='#1E140E', cavity=0.8, mark='namam',
        hair=dict(kind='long', color='#15131A', length=0.5, phi=-14, span=86, front=(1, 1), front_len=0.3, front_fwd=0.45,
                  front_theta=114, thick=0.04, flat=0.34, out=0.0, hem=0.55, wave=0.08, extra=0, lock_gap=0.008, gap_end=0.014,
                  lift=0.1, cap=dict(volume=0.004, back_volume=0.003)),
        brow_thick=0.9, brow_angle=0.12,
        lower=dict(kind='dhoti', color='#E0B032', border='#A07A28', border_w=0.026, length=0.8, loose=0.028, gather=0.3,
                   pleat_to=0.8, tuck=0.45, pleat_border=False, pleat_zig=0.012, slot='cloth'),
        items=[('crown', dict(kind='tiered', dy=0.042, band_w=0.042, gap=0.012, jewel=None, plaque=0, feather=0.24,
                              tiers=[(0.0, 0.2, 0.9, 0.86, 10, 1.0, 0.04), (0.2, 0.5, 0.62, 0.58, 8, 0.75)], crest_h=0.27,
                              finial=[(0.5, 0.2), (0.6, 0.22), (0.7, 0.18), (0.8, 0.09), (0.86, 0.0)], leaf=(1.12, 0.36, 0.3))),
               ('silk_sash', dict(color='#D9652A', side=1, knot=55, ends_to=0.78, end_w=0.018)),
               ('garland', dict(kind='flowers', drop=('knee', 0.02), double=False, r=0.0125, every=0.019,
                                colors=('#EFE9DA', '#D9652A', '#EFE9DA', '#D9652A', '#EFE9DA', '#B8201A'), leaves='#3F6B2E', back=False)),
               ('collar', dict(stone='#8B0F1A', drop=0.06, back=False)), ('keyura', {}), ('bangles', dict(count=2)), ('drops', {}),
               ('anklets', {})],
        props=[('flute', 'handR')],
        colors={'gold': '#D9AE4E', 'glow': '#FFE7A0'}, glowI=1.2, decimate=0.5),

    # 07 - Duryodhana: 40, 1.95 m, massive and proud; upturned mustache, long hair, tall gold crown, gold armour, the mace.
    'duryodhana': dict(
        body=dict(gender=1, age=40, muscle=1.0, weight=0.74, height=0.85, proportions=1.0, race=RACE),
        details=merge({'torso/torso-vshape-incr': 0.4, 'neck/neck-scale-horiz-incr': 0.65, 'head/head-square': 0.45,
                       'chin/chin-width-incr': 0.45, 'chin/chin-prominent-incr': 0.3, 'eyebrows/eyebrows-trans-up': 0.15,
                       'nose/nose-scale-horiz-incr': 0.25, 'nose/nose-hump-incr': 0.3}, lr('cheek/%s-cheek-bones-incr', 0.4)),
        hands=('relaxed', 'grip'), height_m=1.95,
        skin='#8E5A3C', blush='#9a4a32', lips='#5e2e26', hair_color='#1A1614', iris='#2B1B10', stubble=0.12,
        hair=dict(kind='long', color='#1A1614', length=0.52, phi=-14, span=72, front=(1, 1), front_len=0.34, front_fwd=0.45, front_theta=114, thick=0.042, flat=0.34, out=0.0, hem=0.55,
                  extra=0, lock_gap=0.008, gap_end=0.026, lift=0.1, cap=dict(volume=0.004, back_volume=0.003)),
        brow_thick=1.4, brow_angle=0.25, brow_lift=0.002, mustache=dict(kind='handlebar', size=1.05, curl=0.42),
        lower=dict(kind='dhoti', color='#5E1A1C', border='#D1A447', border_w=0.034, length=0.8, loose=0.03, gather=0.32,
                   pleat_to=0.8, tuck=0.45, pleat_border=False, pleat_zig=0.012, slot='cloth'),
        items=[('kavacha', dict(plate_slot='gold', trim_k=(0.75, 0.71, 0.6))),
               ('crown', dict(kind='tiered', dy=0.05, band_w=0.05, gap=0.014, jewel='#B3121F', plaque=0)),
               ('lotus_guards', {}), ('girdle', {}),
               ('collar', dict(drop=0.05, width=0.016, gap=0.017, pendant=False)), ('collar', dict(drop=0.082, width=0.02, gap=0.017, stone='#B3121F')),
               ('keyura', dict(t=0.47)), ('cuffs', {}), ('kundala', dict(d=0.033, r=0.0032))],
        props=[('gada', 'handR')],
        colors={'metal': '#3C3836', 'gold': '#D1A447'}, glowI=1.2, decimate=0.5),

    # 04 - Drona (sheet 04): 75, 1.83 m, tall, wiry and straight-backed; white hair combed up into a knot tied with an ochre
    # cord, a long white beard in one groomed mass to mid-chest, the tripundra, a cream uttariya with a red border over the left
    # shoulder (short end to the waist in front, long end across the back to mid-thigh), the sacred thread, gold armlets, an
    # ochre kachha dhoti to the ankle, barefoot, and the great bow, taller than he is.
    'drona': dict(
        body=dict(gender=1, age=75, muscle=0.6, weight=0.22, height=0.62, proportions=0.9, race=RACE),
        details=merge(lr('cheek/%s-cheek-volume-decr', 0.8), lr('cheek/%s-cheek-bones-incr', 0.5), lr('eyes/%s-eye-push1-in', 0.45),
                      {'eyebrows/eyebrows-trans-forward': 0.5, 'nose/nose-hump-incr': 0.5, 'nose/nose-scale-vert-incr': 0.3,
                       'forehead/forehead-temple-decr': 0.7}),
        hands=('grip', 'relaxed'), height_m=1.83,
        skin='#7B5036', blush='#84402c', lips='#5a3226', hair_color='#DDD8CF', iris='#2A1D15', mark='tripundra',
        hair=dict(kind='topknot', color='#DDD8CF', height=0.085, radius=0.034, band_color=None, band_h=0.02, thread='#B8782A',
                  coil=5, cords=[(0.16, 0.006), (0.25, 0.006)], taper=0.12,
                  cap=dict(volume=0.008, grooves=18, groove_depth=0.12, wobble=0.1, tone=0.1, back_volume=0.014, color='#DCD7CE',
                           hairline=RECEDE, crown_fade=0.07)),
        brow_thick=1.35, brow_color='#E8E4DC',
        beard='full', beard_len=0.03, beard_color='#E2DED6', beard_gray=0.15,
        beard_mustache=dict(size=1.5, droop=2.6, color='#E0DCD4'),
        beard_mass=dict(length=0.3, width=0.064, thick=0.032, narrow=0.32, point=0.4),
        lower=dict(kind='dhoti', color='#B27432', length=0.9, loose=0.02, gather=0.3, pleat_to=0.92, tuck=0.45, pleat_border=False,
                   pleat_zig=0.014, slot='cloth'),
        items=[('thread3', dict(color='#EDE3B0')),
               ('mantle', dict(color='#E8E1CF', border='#9E2A1E', border_w=0.03, front_y=1.07, back_y=0.79, sleeve_y=1.40, rag=0.0, drop=0.12,
                               back_line='neck', torso=True)),
               ('armlets', dict(t=0.42, color='#FFFFFF'))],
        props=[('bow', 'handL')],
        colors={'gold': '#C9A24A', 'metal': '#8A6A3A'}, glowI=1.0, decimate=0.5),

    # 05 - Kripi: 45, 1.62 m, warm and worn; dark red sari with an orange border, hair in a bun, bangles, red bindi.
    'kripi': dict(
        body=dict(gender=0, age=48, muscle=0.4, weight=0.5, height=0.35, proportions=0.9, race=RACE, cup=0.5, firmness=0.4),
        details=merge(lr('cheek/%s-cheek-volume-incr', 0.2), {'mouth/mouth-angles-up': 0.1}),
        hands=('relaxed', 'relaxed'), height_m=1.62,
        skin='#8C5A3E', blush='#9a4a36', lips='#74392e', hair_color='#221C19', iris='#2A1A10', mark='bindi',
        hair=dict(kind='bun', color='#221C19', size=0.066, phi=-32,
                  cap=dict(part=True, volume=0.009, side_volume=0.010, back_volume=0.006, temples=('#8A8178', 0.85))),
        brow_thick=0.6, brow_angle=0.1, brow_lift=0.002,
        items=[('blouse', dict(color='#4E1C18', sleeve=0.4)),
               ('sari', dict(color='#6E1F1A', border='#D9762B', border_w=0.028, flare=0.08, pleat_zig=0.012, pallu_w=0.23,
                             hang_to=0.32, pallu_kw=dict(over=0.06, end_w=0.10, border_w=0.015, top_out=0.75, front_k=0.62, drift=0.0))),
               ('bangles', dict(count=3))],
        colors={'gold': '#C9A24A'}, glowI=1.0, decimate=0.5),

    # 11 - Draupadi: 30, 1.68 m, fierce and dignified; long black hair worn open, crimson silk sari with a gold border.
    'draupadi': dict(
        body=dict(gender=0, age=30, muscle=0.5, weight=0.4, height=0.5, proportions=1.0, race=RACE, cup=0.55, firmness=0.6),
        details=merge(lr('cheek/%s-cheek-bones-incr', 0.35), lr('eyes/%s-eye-scale-incr', 0.1), lr('eyes/%s-eye-corner1-up', 1.0),
                      {'chin/chin-prominent-incr': 0.2, 'eyebrows/eyebrows-trans-down': 0.1, 'eyebrows/eyebrows-angle-down': 0.5,
                       'mouth/mouth-angles-up': 0.2}),
        hands=('relaxed', 'relaxed'), height_m=1.68,
        skin='#7A4E33', blush='#8c4632', lips='#663028', hair_color='#120F0E', iris='#1E130C', mark='bindi',
        hair=dict(kind='long', color='#120F0E', length=0.8, phi=12, span=76, front=(0, 1), front_len=0.62, front_fwd=0.34,
                  front_theta=98, front_phi=14, thick=0.04, flat=0.32, out=0.0, hem=0.6, wave=0.04, extra=0, lock_gap=0.008, gap_end=0.03,
                  back_pull=0.9,
                  lift=0.1, cap=dict(part=True, volume=0.006, side_volume=0.004, back_volume=0.003)),
        brow_thick=0.7, brow_angle=1.25, brow_lift=0.0005,
        items=[('blouse', dict(color='#5E1016', sleeve=0.45, trim=True)),
               ('sari', dict(color='#9B1B22', border='#C9A24A', zari='#E8C870', pallu_w=0.26, hang_to=0.34,
                             pallu_kw=dict(end_w=0.1))),
               ('girdle', dict(dy=-0.045, gap=0.016, width=0.012, thick=0.004)),
               ('collar', dict(stone='#B3121F', drop=0.045, width=0.02, back=False)),
               ('collar', dict(stone='#B3121F', drop=0.13, width=0.006, back=False)),
               ('tikka', {}), ('jhumkas', {}), ('bangles', dict(count=4)), ('keyura', dict(width=0.02, t=0.55)), ('anklets', {})],
        colors={'gold': '#C9A24A'}, glowI=1.0, decimate=0.5),

    # 06 - Kripa: 70 but strong, 1.78 m; grey full beard, grey topknot, steel armour, violet dhoti, a sword.
    'kripa': dict(
        body=dict(gender=1, age=66, muscle=0.88, weight=0.5, height=0.5, proportions=0.95, race=RACE),
        details=merge(lr('cheek/%s-cheek-bones-incr', 0.4), {'eyebrows/eyebrows-trans-down': 0.35, 'nose/nose-hump-incr': 0.4,
                                                              'head/head-square': 0.3, 'neck/neck-scale-horiz-incr': 0.4}),
        hands=('relaxed', 'relaxed'), height_m=1.78,
        skin='#85583B', blush='#8e4630', lips='#5e3028', hair_color='#8F8A82', iris='#2A1A12',
        hair=dict(kind='topknot', color='#8F8A82', height=0.05, radius=0.025, band_color=None, band_h=0.016, thread='#4A3324',
                  coil=4, cords=[(0.2, 0.011)], taper=0.15,
                  cap=dict(volume=0.008, grooves=18, groove_depth=0.12, wobble=0.1, tone=0.12, back_volume=0.012, color='#8C877F',
                           crown_fade=0.07)),
        brow_thick=1.5, brow_color='#B4AEA6', beard='full', beard_len=0.03, beard_color='#8F8A82', beard_gray=0.25,
        beard_mustache=dict(size=1.45, droop=2.2, color='#8C877F'),
        beard_mass=dict(length=0.2, width=0.07, thick=0.034, narrow=0.2, point=0.3, fwd=0.45),
        lower=dict(kind='dhoti', color='#5A4878', border='#8A63C9', border_w=0.04, length=0.76, loose=0.02, gather=0.3, pleat_to=1.0,
                   tuck=0.6, pleat_border=False, pleat_zig=0.014, slot='cloth'),
        items=[('lamellar', {}), ('quilted_band', {}), ('plated_belt', {})],
        props=[('sword_kripa_sheathed', 'hips')],
        colors={'metal': '#6E747A', 'gold': '#B8BCC0'}, glowI=1.0, decimate=0.5),

    # 10 - Arjuna, old (Dvaraka): 75, 1.76 m; grey hair and beard, worn iron armour, tired eyes, the Gandiva.
    'arjuna_old': dict(
        body=dict(gender=1, age=74, muscle=0.62, weight=0.3, height=0.48, proportions=0.9, race=RACE),
        details=merge(lr('cheek/%s-cheek-volume-decr', 0.6), lr('eyes/%s-eye-bag-incr', 0.7),
                      {'eyebrows/eyebrows-trans-down': 0.4, 'mouth/mouth-angles-down': 0.4}),
        hands=('relaxed', 'grip'), height_m=1.76,
        skin='#865A3E', blush='#8a4a34', lips='#5e3028', hair_color='#A8A298', iris='#2A1A12',
        hair=dict(kind='long', color='#A8A298', length=0.3, phi=-18, span=92, front=(0, 0), thick=0.028, gray=0.3, extra=6),
        brow_thick=1.1, brow_color='#B0AAA0', beard='full', beard_len=0.035, beard_color='#A8A298', beard_gray=0.4,
        lower=dict(kind='dhoti', color='#C8C0B0', border='#5A6A8A', length=0.5, loose=0.016, gather=0.35, pleat_to=1.0, tuck=0.5, dirt=0.3,
                   slot='cloth'),
        items=[('kavacha', {}), ('crown', dict(kind='band', jewel='#2A5AA8')), ('silk_sash', dict(color='#2A4A7A', side=-1)), ('vambraces', {})],
        props=[('gandiva', 'handL')],
        colors={'metal': '#5E5C58', 'gold': '#8A7A5A'}, glowI=1.0, decimate=0.5),

    # 13 - Vikramaditya, King of Ujjain: 40, 1.80 m, regal; upturned mustache, long hair, gold crown, violet robes, gold sash.
    'vikram': dict(
        body=dict(gender=1, age=40, muscle=0.7, weight=0.5, height=0.55, proportions=1.0, race=RACE),
        details=merge(lr('cheek/%s-cheek-bones-incr', 0.3), {'nose/nose-hump-incr': 0.2, 'chin/chin-prominent-incr': 0.2}),
        hands=('relaxed', 'grip'), height_m=1.80,
        skin='#8C5C3E', blush='#9a4a32', lips='#5e2e26', hair_color='#1E1A1C', iris='#2A1A12', stubble=0.1,
        hair=dict(kind='long', color='#1E1A1C', length=0.34, phi=-18, span=95, front=(0, 0), thick=0.032, extra=6),
        brow_thick=1.2, brow_angle=0.5, mustache=dict(kind='handlebar', size=0.95),
        items=[('sari', dict(color='#E6D8B8', border='#6A2A8A', zari='#D8AA48', length=0.98, flare=0.03, pallu_on=False, pleats=False)),
               ('kurta', dict(color='#4E2A70', length=0.85, sleeve=0.9, trim='#D8AA48', gap=0.03, flare=0.05)),
               ('silk_sash', dict(color='#D8AA48', side=1, ends_to=0.6)),
               ('crown', dict(kind='tall', height=0.14, jewel='#B0202A')),
               ('collar', {}), ('kundala', {}), ('bangles', dict(count=1))],
        props=[('sword_young', 'handR')],
        colors={'gold': '#D8AA48', 'metal': '#8C9190'}, glowI=1.0, decimate=0.5),

    # 14 - Ira (Asirgarh, 1601): 25, 1.64 m; long single braid, teal ghagra, short blouse, saffron odhni, bangles, an oil lamp.
    'ira1601': dict(
        body=dict(gender=0, age=25, muscle=0.5, weight=0.4, height=0.42, proportions=1.0, race=RACE, cup=0.5, firmness=0.6),
        details=merge(lr('eyes/%s-eye-scale-incr', 0.15), lr('cheek/%s-cheek-bones-incr', 0.2), lr('eyes/%s-eye-corner1-up', 0.7),
                      {'chin/chin-prominent-decr': 0.2, 'nose/nose-scale-horiz-decr': 0.2, 'eyebrows/eyebrows-angle-down': 0.4,
                       'mouth/mouth-angles-up': 0.15}),
        hands=('relaxed', 'relaxed'), height_m=1.64,
        skin='#8D5B3C', blush='#a0563c', lips='#7a3a30', hair_color='#171311', iris='#24170F', mark='bindi',
        hair=dict(kind='braid', color='#171311', length=0.7, width=0.034, tassel='#B3201A',
                  cap=dict(part=True, volume=0.0035, side_volume=0.003, back_volume=0.003)),
        brow_thick=0.6, brow_angle=1.1, brow_lift=0.0005,
        items=[('blouse', dict(color='#7A2620', sleeve=0.45)),
               ('ghagra', dict(color='#2F6E6A', border='#A3261E', gathered=True, rise=0.03, length=1.0, flare=0.11, pleats=34,
                                depth=0.012)),
               ('pallu', dict(color='#D9862B', border='#A3261E', width=0.2, end_w=0.08, gap=0.022, start_dy=0.035)),
               ('bangles', dict(count=4, alt='#B3121F'))],
        props=[('lamp', 'handR')],
        colors={'gold': '#C9A24A', 'glow': '#FFB347'}, glowI=1.4, decimate=0.5),

    # 15 - Ira (present-day Bombay): 28, the same face; ponytail, dark jacket over a blue kurta, jeans, scarf, sneakers.
    'ira_now': dict(
        body=dict(gender=0, age=28, muscle=0.5, weight=0.4, height=0.42, proportions=1.0, race=RACE, cup=0.5, firmness=0.6),
        details=merge(lr('eyes/%s-eye-scale-incr', 0.15), lr('cheek/%s-cheek-bones-incr', 0.2), lr('eyes/%s-eye-corner1-up', 0.7),
                      {'chin/chin-prominent-decr': 0.2, 'nose/nose-scale-horiz-decr': 0.2, 'eyebrows/eyebrows-angle-down': 0.4,
                       'mouth/mouth-angles-up': 0.15}),
        hands=('relaxed', 'relaxed'), height_m=1.64,
        skin='#8A5A3C', blush='#a8503a', lips='#7a3a32', hair_color='#18141A', iris='#2A1A10',
        hair=dict(kind='ponytail', color='#18141A', length=0.32, cap=dict(volume=0.006, side_volume=0.005)),
        brow_thick=0.6, brow_angle=1.1, brow_lift=0.0005,
        items=[('trousers', dict(color='#2E3E5A')), ('shoes', {}), ('kurta', dict(color='#3A5A8A', length=0.4, sleeve=0.9)),
               ('jacket', dict(color='#2A2C30', thick=0.017)), ('scarf', dict(color='#A0442A'))],
        colors={'gold': '#D1A447'}, glowI=1.0, decimate=0.5),
}

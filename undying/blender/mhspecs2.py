# The rest of the cast, built on the MakeHuman body like Ashwatthama (see mhspecs.py). These are interim
# designs taken from the written character briefs (docs: the sheet prompt); they get rebuilt against the
# reference sheets as those arrive. Painted slots carry their albedo in vertex colours; `colors` only names
# the emissive glow and the shiny metals.
C = 'expression/units/caucasian/'
RACE = (0.3, 0.12, 0.58)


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
        details=merge(lr('cheek/%s-cheek-volume-incr', 0.15), lr('eyes/%s-eye-scale-incr', 0.15), {'torso/torso-vshape-incr': 0.3,
                      'mouth/mouth-angles-up': 0.25, 'nose/nose-scale-horiz-decr': 0.2}),
        hands=('relaxed', 'grip'), height_m=1.80,
        skin='#3E5A8C', blush='#4C4C90', lips='#33305A', hair_color='#0E0C10', iris='#1A1008', cavity=0.8, mark='namam',
        hair=dict(kind='long', color='#1A1618', length=0.3, phi=-18, span=95, front=(1, 1), wave=0.35, thick=0.03, flat=0.45,
                  front_len=0.24, extra=8),
        brow_thick=0.9, brow_angle=0.2,
        items=[('sari', dict(color='#E2B032', border='#C8402A', zari='#F0D070', length=0.97, flare=0.03, pallu_on=False)),
               ('crown', dict(kind='tall', height=0.15, jewel='#1E7A3A', feather=0.26)),
               ('silk_sash', dict(color='#E0701E', side=-1, ends_to=0.62)),
               ('thread3', dict(color='#E8D8A0')),
               ('garland', dict(kind='flowers')),
               ('collar', dict(stone='#1E7A3A')), ('keyura', {}), ('bangles', dict(count=3)), ('kundala', {})],
        props=[('flute', 'handR')],
        colors={'gold': '#D8AA48', 'glow': '#FFE7A0'}, glowI=1.2, decimate=0.5),

    # 07 - Duryodhana: 40, 1.95 m, massive and proud; upturned mustache, long hair, tall gold crown, gold armour, the mace.
    'duryodhana': dict(
        body=dict(gender=1, age=40, muscle=0.95, weight=0.62, height=0.85, proportions=1.0, race=RACE),
        details=merge({'torso/torso-vshape-incr': 0.5, 'neck/neck-scale-horiz-incr': 0.5, 'head/head-square': 0.45,
                       'chin/chin-width-incr': 0.45, 'chin/chin-prominent-incr': 0.3, 'eyebrows/eyebrows-trans-down': 0.3,
                       'nose/nose-scale-horiz-incr': 0.25, 'nose/nose-hump-incr': 0.3}, lr('cheek/%s-cheek-bones-incr', 0.4)),
        hands=('relaxed', 'grip'), height_m=1.95,
        skin='#8A5A3C', blush='#9a4a32', lips='#5e2e26', hair_color='#141010', iris='#2A1A12', stubble=0.18,
        hair=dict(kind='long', color='#1A1614', length=0.36, phi=-18, span=95, front=(0, 0), thick=0.034, flat=0.35, extra=6),
        brow_thick=1.45, brow_angle=0.8, mustache=dict(kind='handlebar', size=1.1),
        items=[('sari', dict(color='#6E1A1E', border='#D4A64A', zari='#F0D070', length=0.95, flare=0.03, pallu_on=False)),
               ('kavacha', dict(metal='#B8892E', trim='#E2BE5A')),
               ('crown', dict(kind='tall', height=0.17, jewel='#B0202A')),
               ('silk_sash', dict(color='#3A1A40', side=1)), ('collar', {}), ('keyura', {}), ('bangles', dict(count=2)), ('kundala', {})],
        props=[('gada', 'handR')],
        colors={'metal': '#B8892E', 'gold': '#D9AE4A'}, glowI=1.2, decimate=0.5),

    # 04 - Drona: 75, 1.83 m, tall and wiry; long white beard, white topknot, three ash lines, sacred thread, ochre dhoti, the great bow.
    'drona': dict(
        body=dict(gender=1, age=75, muscle=0.55, weight=0.2, height=0.62, proportions=0.9, race=RACE),
        details=merge(lr('cheek/%s-cheek-volume-decr', 0.8), lr('cheek/%s-cheek-bones-incr', 0.5),
                      {'eyebrows/eyebrows-trans-forward': 0.5, 'nose/nose-hump-incr': 0.5, 'nose/nose-scale-vert-incr': 0.3,
                       'forehead/forehead-temple-decr': 0.5}),
        hands=('relaxed', 'grip'), height_m=1.83,
        skin='#8C5E40', blush='#8e4630', lips='#6a3a30', hair_color='#E6E2DA', iris='#2A1A12', mark='tripundra',
        hair=dict(kind='topknot', color='#E6E2DA', height=0.075, radius=0.034, band_color=None, band_h=0.02, thread='#EDE3B0',
                  cap=dict(volume=0.004, grooves=44, groove_depth=0.2, back_volume=0.003, color='#D8D4CC')),
        brow_thick=1.25, brow_color='#E0DCD4', beard='long', beard_len=0.15, beard_color='#E6E2DA',
        lower=dict(kind='dhoti', color='#B8782A', border='#8A4A1A', length=0.62, loose=0.03, gather=0.6, pleat_to=1.0, tuck=0.5, slot='cloth'),
        items=[('thread3', dict(color='#EDE3B0')), ('pallu', dict(color='#E8E2D0', border='#B8782A', width=0.2, hang_to=1.0, end_w=0.06)),
               ('armlets', dict(t=0.33, color='#FFFFFF'))],
        props=[('bow', 'handL')],
        colors={'gold': '#C8A040'}, glowI=1.0, decimate=0.5),

    # 05 - Kripi: 45, 1.62 m, warm and worn; dark red sari with an orange border, hair in a bun, bangles, red bindi.
    'kripi': dict(
        body=dict(gender=0, age=45, muscle=0.4, weight=0.5, height=0.35, proportions=0.9, race=RACE, cup=0.5, firmness=0.4),
        details=merge(lr('cheek/%s-cheek-volume-incr', 0.2), {'mouth/mouth-angles-up': 0.15}),
        hands=('relaxed', 'relaxed'), height_m=1.62,
        skin='#8E5E40', blush='#a04c36', lips='#7a3a30', hair_color='#1A1412', iris='#2A1A10', mark='bindi',
        hair=dict(kind='bun', color='#1A1412', size=0.06, flowers='#F2EEDD', cap=dict(part=True, volume=0.009, side_volume=0.012, back_volume=0.006)),
        brow_thick=0.6, brow_angle=0.1, brow_lift=0.002,
        items=[('blouse', dict(color='#5A1418', sleeve=0.4)),
               ('sari', dict(color='#7A1E22', border='#E07A20', zari='#E8C060')),
               ('bangles', dict(count=4, color='#B04030')), ('necklace', dict(color='#FFFFFF', drop=0.06, r=0.004))],
        colors={'gold': '#D1A447'}, glowI=1.0, decimate=0.5),

    # 11 - Draupadi: 30, 1.68 m, fierce and dignified; long black hair worn open, crimson silk sari with a gold border.
    'draupadi': dict(
        body=dict(gender=0, age=30, muscle=0.5, weight=0.4, height=0.5, proportions=1.0, race=RACE, cup=0.55, firmness=0.6),
        details=merge(lr('cheek/%s-cheek-bones-incr', 0.35), lr('eyes/%s-eye-scale-incr', 0.1),
                      {'chin/chin-prominent-incr': 0.2, 'eyebrows/eyebrows-trans-down': 0.15}),
        hands=('relaxed', 'relaxed'), height_m=1.68,
        skin='#7E4E34', blush='#a04030', lips='#7a2a28', hair_color='#0C0A0C', iris='#1E140C', mark='bindi',
        hair=dict(kind='long', color='#141012', length=0.74, phi=12, span=96, front=(2, 2), front_len=0.45, wave=0.12, lock_gap=0.022,
                  thick=0.032, extra=8, cap=dict(part=True, volume=0.01, side_volume=0.01)),
        brow_thick=0.65, brow_angle=0.35,
        items=[('blouse', dict(color='#7A1018', sleeve=0.45, trim=True)),
               ('sari', dict(color='#A01828', border='#D8A840', zari='#F0D070', pallu_w=0.26)),
               ('collar', dict(stone='#B02020')), ('kundala', dict(d=0.035)), ('bangles', dict(count=3)), ('keyura', dict(width=0.02))],
        colors={'gold': '#D8AA48'}, glowI=1.0, decimate=0.5),

    # 06 - Kripa: 70 but strong, 1.78 m; grey full beard, grey topknot, steel armour, violet dhoti, a sword.
    'kripa': dict(
        body=dict(gender=1, age=68, muscle=0.78, weight=0.45, height=0.5, proportions=0.95, race=RACE),
        details=merge(lr('cheek/%s-cheek-bones-incr', 0.4), {'eyebrows/eyebrows-trans-down': 0.3, 'nose/nose-hump-incr': 0.4,
                                                              'head/head-square': 0.3}),
        hands=('relaxed', 'grip'), height_m=1.78,
        skin='#8A5A3C', blush='#8e4630', lips='#5e3028', hair_color='#9C968C', iris='#2A1A12',
        hair=dict(kind='topknot', color='#9C968C', height=0.06, radius=0.032, band_color='#B8BCC0', band_h=0.03,
                  cap=dict(volume=0.005, grooves=40, groove_depth=0.2, back_volume=0.004, color='#8C867C')),
        brow_thick=1.3, brow_color='#A8A298', beard='full', beard_len=0.03, beard_color='#9C968C', beard_gray=0.3,
        lower=dict(kind='dhoti', color='#4A2A6A', border='#B8BCC0', length=0.5, loose=0.016, gather=0.35, pleat_to=1.0, tuck=0.5, slot='cloth'),
        items=[('kavacha', {}), ('silk_sash', dict(color='#2A1A3A', side=1)), ('vambraces', {}), ('pauldrons', dict(spikes=0, thick=0.012))],
        props=[('sword_young', 'handR')],
        colors={'metal': '#8E9398', 'gold': '#B8BCC0'}, glowI=1.0, decimate=0.5),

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
        details=merge(lr('eyes/%s-eye-scale-incr', 0.15), lr('cheek/%s-cheek-bones-incr', 0.2), {'chin/chin-prominent-decr': 0.2,
                                                                                               'nose/nose-scale-horiz-decr': 0.2}),
        hands=('relaxed', 'relaxed'), height_m=1.64,
        skin='#8A5A3C', blush='#a8503a', lips='#8a3a32', hair_color='#18141A', iris='#2A1A10', mark='bindi',
        hair=dict(kind='braid', color='#18141A', length=0.6, cap=dict(part=True, volume=0.008, side_volume=0.01)),
        brow_thick=0.6, brow_angle=0.2,
        items=[('blouse', dict(color='#8A1E1E', sleeve=0.5)),
               ('ghagra', dict(color='#1E6E6A', border='#B02020', trim='#E8C060')),
               ('pallu', dict(color='#E08A2A', border='#B02020', width=0.2, end_w=0.08)),
               ('bangles', dict(count=4)), ('kundala', dict(d=0.03))],
        props=[('lamp', 'handR')],
        colors={'gold': '#D1A447', 'glow': '#FFC27A'}, glowI=1.4, decimate=0.5),

    # 15 - Ira (present-day Bombay): 28, the same face; ponytail, dark jacket over a blue kurta, jeans, scarf, sneakers.
    'ira_now': dict(
        body=dict(gender=0, age=28, muscle=0.5, weight=0.4, height=0.42, proportions=1.0, race=RACE, cup=0.5, firmness=0.6),
        details=merge(lr('eyes/%s-eye-scale-incr', 0.15), lr('cheek/%s-cheek-bones-incr', 0.2), {'chin/chin-prominent-decr': 0.2,
                                                                                               'nose/nose-scale-horiz-decr': 0.2}),
        hands=('relaxed', 'relaxed'), height_m=1.64,
        skin='#8A5A3C', blush='#a8503a', lips='#7a3a32', hair_color='#18141A', iris='#2A1A10',
        hair=dict(kind='ponytail', color='#18141A', length=0.32, cap=dict(volume=0.006, side_volume=0.005)),
        brow_thick=0.6, brow_angle=0.2,
        items=[('trousers', dict(color='#2E3E5A')), ('shoes', {}), ('kurta', dict(color='#3A5A8A', length=0.4, sleeve=0.9)),
               ('jacket', dict(color='#2A2C30', thick=0.017)), ('scarf', dict(color='#A0442A'))],
        colors={'gold': '#D1A447'}, glowI=1.0, decimate=0.5),
}

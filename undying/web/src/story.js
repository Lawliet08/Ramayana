// Story, eras, blessings and upgrades for Ashwatthama: The Undying.
// An original story woven from the Mahabharata and the folklore of Ashwatthama.

export const HOWTO = 'Left thumb: move.  Right side: ATTACK (tap for a 3-hit combo), DASH (dodge through anything), ASTRA (when the ring is full).\nWhen you fall you rise again, but the wound deepens. Four wounds and the century is lost.';

// The six chapters. Each guardian holds one of the six pieces of the Mani.
export const ERAS = [
  { key: 'kurukshetra', name: 'Kurukshetra', sub: 'A year after the war', boss: { name: 'Kapala', title: 'The Pyre-Born', type: 'pyre' },
    shardLine: 'The first piece of the Mani. It is warm, like the brow it was torn from.' },
  { key: 'dvaraka', name: 'Dvaraka', sub: 'The drowning city', boss: { name: 'Makara', title: 'Beast of the Drowned City', type: 'makara' },
    shardLine: 'The second piece. It tastes of salt, and of a city that is gone.' },
  { key: 'ujjain', name: 'Ujjain', sub: 'The king and the corpse', boss: { name: 'Vetala-Raja', title: 'King of the Cremation Ground', type: 'vetala' },
    shardLine: 'The third piece. The riddle stays with him longer than the wound.' },
  { key: 'asirgarh', name: 'Asirgarh Fort', sub: '1601 CE, the siege', boss: { name: 'Brahmarakshasa', title: 'The Fallen Teacher', type: 'brahma' },
    shardLine: 'The fourth piece. He leaves a flower at the shrine before he goes.' },
  { key: 'bombay', name: 'Bombay', sub: 'Monsoon, the present day', boss: { name: 'Megha-Asura', title: 'The Storm Eater', type: 'storm' },
    shardLine: 'The fifth piece. The rain stops for the first time in eleven days.' },
  { key: 'kaliyuga', name: 'The Edge of the Age', sub: 'Where Kali Yuga ends', boss: { name: 'Kali', title: 'Demon of the Dark Age', type: 'kali' },
    shardLine: 'The sixth piece. The jewel is whole.' },
];
export const LAST_ERA = ERAS.length - 1;

// Blessings offered after each chamber. max = how many times it can stack.
export const BOONS = [
  { key: 'agni', name: 'Agneyastra', icon: '🔥', max: 3, desc: l => `Your strikes set foes ablaze: ${6 * l} damage per second for 3s.`, lore: 'The fire astra, taught by Drona.' },
  { key: 'varuna', name: 'Varunastra', icon: '🌊', max: 3, desc: l => `Dashing releases a tidal ring: ${18 * l} damage and knockback.`, lore: 'The water astra of the sea god.' },
  { key: 'vayu', name: 'Vayavyastra', icon: '🌀', max: 3, desc: l => `Attack ${15 * l}% faster.`, lore: 'The wind astra.' },
  { key: 'drona', name: 'Drona\'s Teaching', icon: '🎯', max: 3, desc: l => `${12 * l}% chance to strike critically for double damage.`, lore: 'A father\'s lessons do not leave you.' },
  { key: 'rudra', name: 'Rudra\'s Fury', icon: '🔱', max: 3, desc: l => `+${12 * l}% damage for every wound you carry.`, lore: 'Ashwatthama was born of a portion of Rudra.' },
  { key: 'kripa', name: 'Kripa\'s Guard', icon: '🛡️', max: 3, desc: l => `Take ${12 * l}% less damage.`, lore: 'Your uncle Kripa, who also survived the war.' },
  { key: 'chhaya', name: 'Chhaya Step', icon: '👤', max: 3, desc: l => `Dashing leaves a shadow that bursts for ${22 * l} damage.`, lore: 'A man nobody sees becomes a shadow.' },
  { key: 'mani', name: 'Memory of the Mani', icon: '💎', max: 3, desc: l => `Heal ${3 * l} HP for every foe slain.`, lore: 'The gem once kept him from hunger, thirst and fatigue.' },
  { key: 'ashwa', name: 'Horse\'s Gallop', icon: '🐎', max: 3, desc: l => `Move ${10 * l}% faster; dash recovers ${12 * l}% sooner.`, lore: 'He was named for a horse\'s cry at his birth.' },
  { key: 'bhishma', name: 'Bhishma\'s Vow', icon: '🏹', max: 3, desc: l => `+25 max HP and heal fully.`, lore: 'The grandsire who chose when to die.' },
  { key: 'karna', name: 'Karna\'s Resolve', icon: '☀️', max: 1, desc: () => 'Once per chamber, survive a fatal blow with 1 HP instead of taking a wound.', lore: 'The friend who never broke his word.' },
  // astras: replace what the ASTRA button does (only one at a time)
  { key: 'narayana', name: 'Narayanastra', icon: '✴️', max: 3, astra: true, desc: l => `ASTRA rains fire arrows on every foe: ${10 + 6 * l} damage x 8.`, lore: 'Ashwatthama\'s own astra, loosed on the fifteenth day.' },
  { key: 'sammohana', name: 'Sammohana', icon: '💫', max: 3, astra: true, desc: l => `ASTRA stuns every foe for ${2 + l}s and deals ${30 + 15 * l} damage.`, lore: 'The astra of bewilderment.' },
  { key: 'brahma', name: 'Brahmashirsha', icon: '☄️', max: 3, astra: true, desc: l => `ASTRA explodes around you: ${90 + 45 * l} damage in a huge ring.`, lore: 'The astra that cost him everything.' },
];

// Permanent upgrades bought at the shrine with Mani shards.
export const UPGRADES = [
  { key: 'hp', name: 'Vitality', desc: '+12 max HP', max: 5, cost: l => 30 + l * 30 },
  { key: 'dmg', name: 'Drona\'s Edge', desc: '+8% damage', max: 5, cost: l => 40 + l * 35 },
  { key: 'dash', name: 'Swiftness', desc: 'Dash recovers 10% sooner', max: 3, cost: l => 35 + l * 40 },
  { key: 'heal', name: 'Shrine Flower', desc: 'Heal 8 HP when a chamber is cleared', max: 3, cost: l => 50 + l * 50 },
  { key: 'astra', name: 'Rudra\'s Spark', desc: 'Start each chamber with +25% astra', max: 3, cost: l => 45 + l * 45 },
  { key: 'reroll', name: 'Kripa\'s Counsel', desc: 'One more blessing reroll per run', max: 2, cost: l => 80 + l * 80 },
];

export const DEATH_LINES = [
  'The wound opens wider. He rises.',
  'Death looks at him, and looks away.',
  'Krishna\'s words hold. He cannot die.',
  'Blood runs into his eyes. He stands anyway.',
];
export const RUN_LOST = [
  'The wound overwhelms him. He wakes in another century, the shards farther away than ever.',
  'Four wounds. He falls, and the world moves on without him for a hundred years.',
];

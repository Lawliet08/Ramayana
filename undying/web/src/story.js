// Story, eras, blessings and upgrades for Ashwatthama: The Undying.
// An original story woven from the Mahabharata and the folklore of Ashwatthama.

export const PROLOGUE = [
  { cam: 'pyre', text: 'Kurukshetra, the eighteenth night. The war is lost. Ashwatthama, son of Drona, born with a living gem in his forehead, has done what no warrior should: he has slain the sleeping sons of the Pandavas.' },
  { cam: 'pyre', text: 'Cornered at dawn, he loosed the Brahmashirsha astra at a child not yet born. Krishna turned it aside, and then turned to him.' },
  { cam: 'light', speaker: 'Krishna', text: '"Give up the gem. For three thousand years you will wander the earth, unloved and unhealing. You will long for death, and it will not come."' },
  { cam: 'shards', text: 'The Mani was torn from his brow. But as it left him it shattered, and four shards fell through time. Something in the dark caught them.' },
  { cam: 'kali', text: 'Kali, the demon of the coming dark age, feeds on what is broken. With the shards he chains the undying man to his age: while Ashwatthama is cursed, the darkness cannot end.' },
  { cam: 'hero', text: 'So Ashwatthama walks, hunting the shards through the centuries. He cannot die. But every time he falls, the wound in his brow opens a little wider.' },
];

export const HOWTO = 'Left thumb: move.  Right side: ATTACK (tap for a 3-hit combo), DASH (dodge through anything), ASTRA (when the ring is full).\nWhen you fall you rise again, but the wound deepens. Four wounds and the century is lost.';

export const ERAS = [
  {
    key: 'kurukshetra', name: 'Kurukshetra', sub: 'The night the war ended',
    intro: [
      { text: 'The pyres of eighteen armies still burn across the field. The ashes do not settle. They walk.' },
      { text: 'From the largest pyre rose Kapala, the Pyre-Born, a rakshasa made of every grudge of the war. In his chest burns the first shard.' },
    ],
    boss: { name: 'Kapala', title: 'The Pyre-Born', type: 'pyre' },
    shardLine: 'The first shard. It is warm, like the brow it was torn from.',
  },
  {
    key: 'asirgarh', name: 'Asirgarh Fort', sub: '1601 CE, before dawn',
    intro: [
      { text: 'Villagers near Burhanpur swear that every dawn, before the priest arrives, a fresh flower already lies on the Shiva linga inside Asirgarh fort. A tall stranger with a bleeding brow, they whisper.' },
      { text: 'Tonight the cremation ground below the walls is restless. The Vetala-Raja, king of the corpse-spirits, hangs from the old banyan, and the second shard swings from his neck.' },
    ],
    boss: { name: 'Vetala-Raja', title: 'King of the Cremation Ground', type: 'vetala' },
    shardLine: 'The second shard. He leaves a flower at the shrine before he goes.',
  },
  {
    key: 'bombay', name: 'Bombay', sub: 'Monsoon, the present day',
    intro: [
      { text: 'Twenty million people, and no one looks twice at a tall man with a bandaged forehead asking a shopkeeper for oil for his wound.' },
      { text: 'But above the rooftops of Girgaon the storm has a hunger. Megha-Asura drinks the lightning, and the third shard glows in the eye of the cloud.' },
    ],
    boss: { name: 'Megha-Asura', title: 'The Storm Eater', type: 'storm' },
    shardLine: 'The third shard. The rain stops for the first time in eleven days.',
  },
  {
    key: 'kaliyuga', name: 'The Edge of the Age', sub: 'Where Kali Yuga ends',
    intro: [
      { text: 'Three shards pull him out of time, to the edge where an age ends. The sky is the colour of a bruise. Statues of forgotten kings lie broken in the ash.' },
      { text: 'Kali waits on a throne of broken things: the demon of the dark age, not to be confused with the goddess Kali. He holds the last shard, and he has been expecting this.' },
    ],
    boss: { name: 'Kali', title: 'Demon of the Dark Age', type: 'kali' },
    shardLine: 'The fourth shard.',
  },
];

export const ENDING = [
  { cam: 'gem', text: 'The fourth shard rings against the other three. The Mani is whole again, and it burns in Ashwatthama\'s hands like a second sun.' },
  { cam: 'gem', text: 'Kali falls back into the dark he came from. For the first time in three thousand years, the wound stops bleeding.' },
  { cam: 'light', text: 'Then the sound of a flute, and a light walks out of the dawn.' },
  { cam: 'light', speaker: 'Krishna', text: '"Set it back in your brow and you will be healed. Or carry it to someone who has not yet been born."' },
  { cam: 'hero', text: 'Ashwatthama looks at the gem for a long time. Then he wraps it in a strip of cloth, and walks on.' },
  { cam: 'hero', text: 'It is said that at the end of this age a rider on a white horse will need a teacher of arms, and that in the age after, an undying man will sit among the seven great sages. The wandering was the way home.' },
];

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

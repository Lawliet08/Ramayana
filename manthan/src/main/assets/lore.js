/* Samudra Manthan: story, stages and the Ratna Codex.
 * Retold from the Bhagavata, Vishnu and Mahabharata versions of the legend. Tellings differ,
 * and where they disagree the codex says so. */
'use strict';

// Scale degrees (semitones from Sa) for each stage's raga
const RAGAS = {
  bhupali: [0, 2, 4, 7, 9, 12, 14, 16],
  yaman: [0, 2, 4, 6, 7, 9, 11, 12],
  bhairav: [0, 1, 4, 5, 7, 8, 11, 12],
  malkauns: [0, 3, 5, 8, 10, 12, 15, 17],
  kafi: [0, 2, 3, 5, 7, 9, 10, 12]
};

// Who claims each treasure: where it flies once it has risen
const CLAIM = { asura: 'the asuras', deva: 'the devas', vishnu: 'Vishnu', sages: 'the sages', shiva: 'Shiva', svarga: 'Svarga', indra: 'Indra', world: 'all the world' };

const CODEX = [
  // the fourteen ratnas, in the order the churning brings them up in this game
  { key: 'halahala', kind: 'ratna', name: 'Halahala', gloss: 'also Kalakuta, "the black poison"', claim: 'shiva',
    lore: 'The first thing the churning brought up was not a treasure but a black poison, Halahala, whose fumes began to burn the three worlds. Devas and asuras dropped Vasuki and fled. Shiva gathered the poison in his palm and drank it, and Parvati pressed his throat so it would never reach the universe he holds within him.' },
  { key: 'kamadhenu', kind: 'ratna', name: 'Kamadhenu', gloss: 'also Surabhi, "the cow of plenty"', claim: 'sages',
    lore: 'The wish-fulfilling cow and mother of all cattle. Her milk and ghee feed the sacred fire, so she was given to the rishis, the forest sages, to keep their offerings burning. Later art shows her with a woman\'s face, an eagle\'s wings and a peacock\'s tail.' },
  { key: 'horse', kind: 'ratna', name: 'Uchchaihshravas', gloss: '"long-eared" or "loud-neighing"', claim: 'asura',
    lore: 'A dazzling white horse with seven heads, able to gallop across the sky. Bali, king of the asuras, wanted him, and the devas let him go. Other tellings make the horse Indra\'s mount. In the Mahabharata, the sisters Kadru and Vinata bet on the colour of his tail, and the wager decided the fate of Garuda.' },
  { key: 'airavata', kind: 'ratna', name: 'Airavata', gloss: '"born of the waters"', claim: 'indra',
    lore: 'A white elephant with four tusks, king of all elephants. He drinks from the underworld\'s waters and sprays them into the clouds as rain. He became Indra\'s mount. It was Airavata who threw Durvasa\'s garland to the ground, which is how the whole churning began.' },
  { key: 'kaustubha', kind: 'ratna', name: 'Kaustubha', gloss: '"the treasure of the ocean"', claim: 'vishnu',
    lore: 'The most precious jewel in creation, blazing like a thousand suns. Vishnu wears it on his chest, beside the Shrivatsa mark where Lakshmi dwells. Some say it holds the light of every soul.' },
  { key: 'parijata', kind: 'ratna', name: 'Parijata', gloss: 'the wish-tree, kin to Kalpavriksha', claim: 'indra',
    lore: 'A heavenly tree whose flowers never wilt and whose scent fills every world. Indra planted it in Nandanavana, his pleasure garden. Ages later Krishna carried it down to earth for his queen Satyabhama, and the gods went to war over a single tree.' },
  { key: 'apsaras', kind: 'ratna', name: 'The Apsaras', gloss: 'Rambha and the celestial dancers', claim: 'svarga',
    lore: 'Shining dancers, led by Rambha, who rose from the churning waters. Neither devas nor asuras would take them as wives, so they belonged to everyone. They became the dancers and musicians of Indra\'s court in Svarga, performing with the gandharvas.' },
  { key: 'varuni', kind: 'ratna', name: 'Varuni', gloss: 'goddess of sura, wine', claim: 'asura',
    lore: 'A goddess with rolling eyes rose holding a cup of sura, wine. Tellings disagree about what came next. In one, the devas welcomed her and were called suras, and the asuras, who refused her, were called a-suras. In others, the asuras took her eagerly. Here she goes to the asuras.' },
  { key: 'chandra', kind: 'ratna', name: 'Chandra', gloss: 'the Moon', claim: 'shiva',
    lore: 'The cool, shining Moon rose from the milky waters, which is why he is often called a brother of Lakshmi. Shiva placed his crescent in his matted hair, and the Moon\'s coolness soothed the burning poison in his throat. That is why Shiva is called Chandrashekhara, "moon-crested".' },
  { key: 'panchajanya', kind: 'ratna', name: 'Panchajanya', gloss: 'the conch of Vishnu', claim: 'vishnu',
    lore: 'A great white conch, spiralling to the right, whose call fills enemies with terror and blesses everyone who hears it. Vishnu carries it in one of his four hands. As Krishna, he blew it to begin the war at Kurukshetra.' },
  { key: 'sharanga', kind: 'ratna', name: 'Sharanga', gloss: 'the bow of horn', claim: 'vishnu',
    lore: 'A divine bow of matchless power, made by Vishvakarma, architect of the gods. It became Vishnu\'s, and in some tellings it passed to his avatar Rama, and later to Krishna.' },
  { key: 'lakshmi', kind: 'ratna', name: 'Lakshmi', gloss: 'also Shri, goddess of fortune', claim: 'vishnu',
    lore: 'Fortune herself rose on a full-blown lotus, holding a garland of unfading flowers. She looked past devas, asuras and sages and placed the garland around Vishnu\'s neck. Prosperity returned to the worlds, and she has lived in his heart ever since. She is worshipped on Diwali night.' },
  { key: 'dhanvantari', kind: 'ratna', name: 'Dhanvantari', gloss: 'physician of the gods', claim: 'world',
    lore: 'A shining figure with four arms rose holding herbs, a leech and a golden pot. He was Dhanvantari, father of Ayurveda, the healing science, counted as a partial avatar of Vishnu. He is honoured on Dhanteras, two days before Diwali.' },
  { key: 'amrita', kind: 'ratna', name: 'Amrita', gloss: '"the deathless"', claim: 'deva',
    lore: 'The nectar of immortality, the prize the whole churning was for. Through Mohini\'s trick it went to the devas. As it was carried away, drops are said to have fallen at Prayagraj, Haridwar, Ujjain and Nashik, and the Kumbh Mela is still held at those four places.' },
  // legends unlocked by story events
  { key: 'kurma', kind: 'legend', name: 'Kurma', gloss: 'the tortoise avatar', claim: null,
    lore: 'Vishnu\'s second avatar. When Mandara sank into the soft ocean bed, Vishnu became a tortoise vast as an island and held the mountain on his shell. One telling says the turning mountain felt to him like a pleasant scratch on the back, and that the tides are the rhythm of his sleepy breathing.' },
  { key: 'neelakantha', kind: 'legend', name: 'Neelakantha', gloss: '"the blue-throated one"', claim: null,
    lore: 'Shiva, who drank Halahala to save creation. His throat turned blue forever. People say a few drops spilled from his palm and were taken up by snakes, scorpions and bitter plants, which is why they are venomous to this day. Shiva wears a serpent at his throat in honour of it.' },
  { key: 'mohini', kind: 'legend', name: 'Mohini', gloss: '"the enchantress"', claim: null,
    lore: 'Vishnu\'s only female form. When the asuras snatched the amrita, she appeared, so lovely that they forgot their quarrel and gave her the pot to share out. She seated the two sides in separate rows and, dancing, poured the nectar only for the devas, while the asuras waited and never noticed.' },
  { key: 'rahuketu', kind: 'legend', name: 'Rahu and Ketu', gloss: 'the shadow planets', claim: null,
    lore: 'The asura Svarbhanu disguised himself as a deva and sat between the Sun and the Moon. He swallowed a drop of amrita before they cried out. Vishnu\'s Sudarshana chakra cut off his head, but the nectar had already touched his throat, so the head lived on as Rahu and the body as Ketu. Rahu still chases the Sun and Moon. When he catches one there is an eclipse, but it slips out of his severed neck.' }
];
const CODEX_BY = Object.fromEntries(CODEX.map(c => [c.key, c]));

const STAGES = [
  {
    name: 'The Churning Begins', bpm: 88, beats: 104, seed: 11, raga: 'bhupali', sa: 146.83, look: 'dawn',
    patterns: { alt4: 5, alt3: 3, eighths: 1 },
    treasures: [[0.24, 'kamadhenu'], [0.52, 'horse'], [0.8, 'airavata']], kurma: 'none',
    story: [
      { scene: 'durvasa', text: 'Long ago, the wandering sage Durvasa, famous for his temper, offered Indra, king of the devas, a garland of flowers that never wilt.' },
      { scene: 'curse', speaker: 'Durvasa', text: '"You let your elephant trample a sacred gift? Then let pride cost you your fortune! Your glory will fade like a crushed flower."' },
      { scene: 'svarga', text: 'Lakshmi, the goddess of fortune, left heaven. The devas grew weak, and the asuras, led by their just but proud king Bali, drove them out of Svarga.' },
      { scene: 'council', speaker: 'Vishnu', text: '"Churn the Ocean of Milk, and amrita, the nectar of immortality, will rise. You cannot do it alone. Make peace with the asuras and share the labour, and leave the sharing of the prize to me."' },
      { scene: 'garuda', text: 'Mount Mandara was uprooted to be the churning rod. Devas and asuras together could not carry it, so Vishnu set it on the back of Garuda, the great eagle, who flew it to the shore.' },
      { scene: 'vasuki', text: 'Vasuki, king of serpents, agreed to be the rope. The devas took his head, but the asuras refused the "lowly" tail and demanded the head. The devas gave way, and Vishnu smiled. It was what he had hoped for.' },
      { scene: 'howto', text: 'Tap the LEFT half of the screen as a note reaches the asuras\' ring, and the RIGHT half for the devas. Pull in rhythm and the ocean will give up its treasures.' }
    ]
  },
  {
    name: 'The Sinking Mountain', bpm: 98, beats: 120, seed: 22, raga: 'yaman', sa: 155.56, look: 'day',
    patterns: { alt4: 4, alt3: 2, eighths: 2, hold: 3, double: 2 },
    treasures: [[0.4, 'kaustubha'], [0.63, 'parijata'], [0.86, 'apsaras']], kurma: 'rise',
    story: [
      { scene: 'sinking', text: 'The churning began, and wonders stirred in the deep. But Mandara had nothing to stand on, and with every pull it sank further into the soft ocean floor.' },
      { scene: 'kurma', text: 'Vishnu took his second avatar, Kurma, a tortoise vast as an island. He dived beneath the mountain and lifted it on his shell. One telling says the turning felt to him like a pleasant scratch on the back.' },
      { scene: 'vasukifire', text: 'Hour after hour Vasuki was dragged to and fro. Fire and smoke poured from his mouths, and the asuras at his head were scorched and tired, while cool rain clouds gathered over the devas at the tail.' },
      { scene: 'howto2', text: 'New notes: HOLD long notes until their golden trail ends. When two notes are joined by a dotted line, tap BOTH sides together.' }
    ]
  },
  {
    name: 'Halahala', bpm: 106, beats: 136, seed: 33, raga: 'bhairav', sa: 138.59, look: 'dusk',
    patterns: { alt4: 4, alt3: 2, eighths: 2, hold: 2, double: 2, poison: 3 },
    treasures: [[0.78, 'varuni'], [0.9, 'chandra']], kurma: 'present', halahala: true,
    story: [
      { scene: 'halahala', text: 'Then the ocean turned black. Out of the depths rose Halahala, a poison so terrible that its fumes began to scorch the three worlds.' },
      { scene: 'fleeing', text: 'Devas and asuras alike dropped the serpent and fled. Even Vishnu said only one could help: Shiva, the destroyer, who sits in meditation on Mount Kailasa.' },
      { scene: 'shiva', text: 'Shiva gathered the poison in his palm and drank it. Parvati pressed his throat so it would not reach the universe he holds within him. The poison stayed in his throat and turned it blue. He became Neelakantha, the blue-throated one.' },
      { scene: 'drops', text: 'A few drops spilled from his hand. Snakes, scorpions and bitter herbs took them up, and that is why they are venomous to this day.' },
      { scene: 'howto3', text: 'Purple poison notes still drift up from the depths. Do NOT tap them. Let them pass, or the mountain will shake.' }
    ]
  },
  {
    name: 'Lakshmi Rises', bpm: 112, beats: 144, seed: 44, raga: 'malkauns', sa: 146.83, look: 'gold',
    patterns: { alt4: 3, alt3: 1, eighths: 3, hold: 2, double: 3, poison: 1, gallop: 2 },
    treasures: [[0.28, 'panchajanya'], [0.5, 'sharanga'], [0.74, 'lakshmi'], [0.93, 'dhanvantari']], kurma: 'present', lakshmi: true,
    story: [
      { scene: 'treasures', text: 'With the poison gone, the churning went on, and wonder after wonder rose. Each was claimed in turn: some by the devas, some by the asuras, some by the sages, and some by Vishnu himself.' },
      { scene: 'lakshmi', text: 'Then the waters parted around a great lotus. On it sat Lakshmi, radiant as dawn, holding a garland of unfading flowers. Every deva, asura and sage hoped she would choose him.' },
      { scene: 'lakshmichoice', text: 'She looked past them all and placed the garland around Vishnu\'s neck. Fortune came back to the worlds, and she has lived in his heart ever since.' },
      { scene: 'howto4', text: 'The churning quickens toward its peak. Same-side double beats are coming: tap the same side twice. The last treasure is near.' }
    ]
  },
  {
    name: 'Mohini', bpm: 120, beats: 160, seed: 55, raga: 'kafi', sa: 146.83, look: 'night',
    patterns: { alt4: 3, alt3: 1, eighths: 3, hold: 2, double: 3, poison: 2, gallop: 3 },
    treasures: [], kurma: 'present', mohini: true,
    story: [
      { scene: 'dhanvantari', text: 'At last Dhanvantari, physician of the gods, rose from the ocean holding a golden pot. It was brimming with amrita.' },
      { scene: 'snatch', text: 'The asuras grabbed the pot at once and ran, quarrelling over who would drink first. The weakened devas could only watch.' },
      { scene: 'mohini', text: 'Then an enchantress appeared among the asuras, so lovely that they forgot their quarrel. It was Mohini, Vishnu\'s only female form. Dazzled, they gave her the pot and agreed to let her share it out.' },
      { scene: 'howto5', speaker: 'Mohini', text: '"Sit in two rows, devas and asuras, and be patient." She dances as she pours. Keep the rhythm, and watch the sky: someone in the line of devas is not who he seems.' }
    ]
  }
];

const ENDING = [
  { scene: 'rahu', text: 'The asura Svarbhanu had slipped into the line of devas in disguise, sitting between the Sun and the Moon. He had swallowed a single drop when they recognised him and cried out.' },
  { scene: 'chakra', text: 'Vishnu\'s Sudarshana chakra cut off his head. But the nectar had already touched his throat, so the head lived on as Rahu and the body as Ketu, the two shadow planets.' },
  { scene: 'eclipse', text: 'Rahu never forgave the Sun and Moon. Now and then he catches one and swallows it, but it slips out of his severed throat. That, the story says, is an eclipse.' },
  { scene: 'restored', text: 'With the amrita, the devas grew strong again and won back Svarga. Lakshmi\'s grace returned, and order returned to the three worlds.' },
  { scene: 'kumbh', text: 'And as the pot was carried away, four drops fell to earth, at Prayagraj, Haridwar, Ujjain and Nashik. To this day millions gather there for the Kumbh Mela to bathe in rivers touched by amrita.' }
];

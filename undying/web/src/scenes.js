// The cutscenes of Ashwatthama: The Undying. Each scene is a set, a cast and a list of beats.
// A beat: { who, text, cam, do: { actor: clip | {clip, to, face, ...} }, fx, wait }.
// Camera shots: 'close:a' 'med:a' 'full:a' 'low:a' 'high:a' 'back:a' 'orbit:a' 'two:a:b' 'ots:a:b',
// or { pos, look, to, lookTo, dur } in world space. Angles in degrees; 0 faces +Z.

const NIGHT = { hemi: ['#8a90c0', '#2a1a18', 1.1], sun: ['#9aa8e0', 0.9], fog: ['#120a10', 0.03], sky: ['#020208', '#14102a', '#3a1a22'] };
const DAWN = { hemi: ['#ffd8b0', '#4a3020', 1.6], sun: ['#ffc890', 2.4], fog: ['#6a4030', 0.018], sky: ['#2a3a6a', '#c8784a', '#ffc070'] };
const DUSTDAY = { hemi: ['#ffe8c8', '#6a4a30', 1.9], sun: ['#fff0d0', 2.6], fog: ['#a07850', 0.02], sky: ['#6a88b0', '#d0a070', '#e8c090'] };
const HOME = { hemi: ['#ffe0b8', '#5a4030', 1.8], sun: ['#ffd8a0', 2.2], fog: ['#6a5040', 0.02], sky: ['#3a5a8a', '#e8a868', '#ffd8a0'] };

export const SCENES = {
  /* ================= PROLOGUE ================= */
  p_lake: {
    title: 'Prologue · The Eighteenth Night', set: { era: 0, tint: NIGHT, props: [['water', 0, -7, 8, '#0a1218'], ['fire', -7, 3, 0.7]] },
    cast: { dur: { m: 'duryodhana', at: [0.8, 0], face: 90, clip: 'lie' }, ash: { m: 'ash_young', at: [-1.1, 0.75], face: 200, clip: 'kneel' }, kripa: { m: 'kripa', at: [0.6, -1.6], face: -30, clip: 'armsCrossed' } },
    beats: [
      { cam: { pos: [7, 4.5, 9], look: [0, 0.4, -1], to: [4.5, 2.6, 6.5], dur: 9 }, text: 'Kurukshetra, the eighteenth night. Eighteen armies marched onto this field. By dusk, the war was over.' },
      { cam: { pos: [2.6, 3.0, 3.6], look: [0.2, 0.25, -0.4], to: [2.0, 2.6, 3.0], dur: 9 }, text: 'Of the hundred Kaurava brothers, one still breathes. Bhima broke Duryodhana\'s thighs with a blow below the waist, a blow no warrior may strike, and left him by the lake to die.' },
      { cam: 'close:dur', who: 'Duryodhana', text: '"Ashwatthama. You came."' },
      { cam: 'close:ash', who: 'Ashwatthama', text: '"They killed my father with a lie, and you with a foul blow. They will not sleep easy tonight."' },
      { cam: 'two:ash:dur', who: 'Duryodhana', text: '"Then take what is left of my army. Kripa, Kritavarma and you. Three men."' },
      { cam: 'close:dur', who: 'Duryodhana', text: '"I make you my commander, son of Drona. Bring me their heads before the sun rises."' },
      { cam: 'med:kripa', text: 'There was no water left for the rite. Kripa anointed him with a handful of the battlefield\'s dust.', do: { kripa: 'lookDown' } },
    ],
  },
  p_owl: {
    title: 'Prologue · The Owl', set: { era: 0, tint: { ...NIGHT, hemi: ['#6a70a0', '#1a1010', 0.9] }, props: [['banyan', 0, -3.5, 1.1], ['birds', 0, 5.6, -3.4], ['owl', 0, 5.4, -3.2], ['glow', 2, 9, -16, '#c8d4ff', 22, 0.55]] },
    cast: { ash: { m: 'ash_young', at: [0.6, -0.4], face: 160, clip: 'sit' }, kripa: { m: 'kripa', at: [-1.7, 0.4], face: 70, clip: 'lieSide', props: false } },
    beats: [
      { cam: { pos: [5, 2.6, 6], look: [0, 1.4, -2], to: [3.6, 2.2, 4.8], dur: 9 }, text: 'That night the three survivors lay down under a banyan tree. Kripa slept. Ashwatthama could not.' },
      { cam: { pos: [1.2, 0.9, 2.2], look: [0, 5.4, -3.4], to: [0.8, 1.0, 1.6], dur: 8 }, text: 'A thousand crows roosted in the branches above him. Then an owl came out of the dark, silent, and killed them one by one as they slept.', fx: { kind: 'burst', pos: [0, 5.6, -3.4], color: [0.05, 0.04, 0.05], n: 40, speed: 3, grav: 4, life: 1.6, size: 0.25 } },
      { cam: 'close:ash', who: 'Ashwatthama', text: '"...As they slept."' },
      { cam: 'two:ash:kripa', who: 'Kripa', do: { kripa: { clip: 'stand', face: 'ash', props: true }, ash: { clip: 'stand', face: 'kripa' } }, text: '"Nephew, no. There is no dharma in killing sleeping men. Wait for the dawn and fight them as a warrior."' },
      { cam: 'ots:kripa:ash', who: 'Ashwatthama', do: { ash: 'talk' }, text: '"Was there dharma in the lie that killed my father? He laid down his bow because they told him I was dead."' },
      { cam: 'close:ash', who: 'Ashwatthama', do: { ash: 'stand' }, text: '"I am done with dharma, uncle."' },
    ],
  },
  p_raid: {
    title: 'Prologue · The Night Raid', set: { era: 0, tint: { ...NIGHT, fog: ['#2a0a06', 0.035] }, props: [['fire', -3, -5, 0.9], ['fire', 3.5, -7, 1.1], ['fire', -6, -10, 1], ['fire', 6, -2, 0.7]] },
    cast: { ash: { m: 'ash_young', at: [0, 6], face: 180, clip: 'guard' } },
    beats: [
      { cam: 'back:ash', do: { ash: { to: [0, 0.5], walk: 'walk', then: 'guard', speed: 1.3 } }, text: 'He walked into the sleeping Pandava camp at midnight.' },
      { cam: { pos: [4, 1.6, -1], look: [0, 1.2, 1], dur: 8 }, fx: { kind: 'flash', color: 'rgba(255,60,20,0.6)' }, text: 'By dawn, Dhrishtadyumna, the man who beheaded his father, was dead. So were the five young sons of Draupadi, who had never done him any harm.' },
      { cam: 'low:ash', text: 'The five Pandavas themselves were not in the camp that night. Krishna had led them away.' },
    ],
  },
  p_curse: {
    title: 'Prologue · The Curse', set: { era: 0, tint: DAWN, props: [['water', 0, -11, 12, '#3a4a5a']] },
    cast: { ash: { m: 'ash_young', at: [0, 1.6], face: 180, clip: 'guard' }, kr: { m: 'krishna', at: [0, -1.3], face: 0, clip: 'stand' }, dr: { m: 'draupadi', at: [-1.9, -1.9], face: 30, clip: 'grief' } },
    beats: [
      { cam: { pos: [-6, 3, 7], look: [0, 1.2, 0], to: [-4.5, 2.2, 5.5], dur: 9 }, text: 'They hunted him to the banks of the Ganga. Cornered, he loosed the Brahmashirsha, the astra that burns worlds. Arjuna loosed his own to meet it.' },
      { cam: { pos: [2, 1.2, 6], look: [0, 6, -10], dur: 8 }, fx: { kind: 'flash', color: 'rgba(255,240,200,0.9)', ms: 1400 }, text: 'The sages begged them both to call their weapons back. Arjuna could. Ashwatthama had never been taught how. So he turned it aside, into the womb of Uttara, at a child not yet born.' },
      { cam: 'close:kr', who: 'Krishna', text: '"You killed children in their sleep, and now a child who has not drawn breath. I will give that child back his life."' },
      { cam: 'low:kr', who: 'Krishna', do: { kr: 'point' }, text: '"But you, son of Drona, will wander the earth for three thousand years, alone and unhealing. You will long for death, and it will not come."' },
      { cam: 'med:dr', who: 'Draupadi', do: { dr: { clip: 'stand', face: 'kr' } }, text: '"Let him live. He is the son of our teacher. I would not have his mother weep as I weep."' },
      { cam: 'two:kr:ash', who: 'Krishna', do: { kr: 'stand' }, text: '"Then he gives up the gem."' },
      { cam: 'close:ash', do: { ash: 'kneelDown' }, fx: [{ kind: 'jewelOff', at: 'ash' }, { kind: 'burst', at: 'ash', color: [0.7, 0.95, 1], n: 60, speed: 6 }, { kind: 'flash', color: 'rgba(200,250,255,0.85)', ms: 900 }, { kind: 'glow', at: 'ash', color: '#ff3a1a', size: 0.25 }], text: 'The Mani was cut from his brow. As it left him, it shattered into six pieces, and the pieces fell through time.' },
      { cam: 'high:ash', text: 'Something in the dark caught them.' },
    ],
  },
  p_kali: {
    title: 'Prologue · The Dark Age', set: { era: 5 },
    cast: { kali: { m: 'kali', at: [0, -16.3], face: 0, clip: 'throne', y: 1 } },
    beats: [
      { cam: { pos: [0, 2, -6], look: [0, 4, -17], to: [0, 2.6, -9], dur: 9 }, who: 'Kali', text: '"Six pieces of a jewel, and a man who cannot die."' },
      { cam: 'low:kali', who: 'Kali', text: '"I am the age that is coming: the age of quarrel, of hypocrisy, of broken things. Every broken thing feeds me. And he is so very broken."' },
      { cam: { pos: [3, 3, -8], look: [0, 3, -16], dur: 8 }, text: 'While Ashwatthama is cursed, the dark age cannot end. So Kali keeps the pieces of the jewel, and waits.' },
    ],
  },
  p_wander: {
    title: '', set: { era: 0 },
    cast: { ash: { m: 'ash', at: [-6, 1], face: 90, clip: 'tiredWalk' } },
    beats: [
      { cam: { pos: [-3, 1.6, 7], look: [-1, 1.3, 1], to: [2, 1.6, 7], lookTo: [4, 1.3, 1], dur: 10 }, do: { ash: { to: [7, 1], walk: 'tiredWalk', then: 'tiredIdle', speed: 1.1 } }, text: 'So the undying man walks, hunting the pieces of the jewel through the centuries.' },
      { cam: 'close:ash', text: 'He cannot die. But every time he falls, the wound in his brow opens a little wider.' },
    ],
  },

  /* ================= CHAPTER 1: KURUKSHETRA ================= */
  c0_intro: {
    title: 'Chapter One · Kurukshetra', set: { era: 0 },
    cast: { ash: { m: 'ash', at: [0, 4], face: 180, clip: 'tiredIdle' } },
    beats: [
      { cam: 'back:ash', text: 'Kurukshetra, a year after the war. The pyres of eighteen armies still burn. The ash does not settle. It walks.' },
      { cam: 'close:ash', who: 'Ashwatthama', text: '"Father. Are you here too?"' },
      { cam: { pos: [0, 2, 9], look: [0, 3, -14], to: [0, 2.4, 6], dur: 9 }, fx: 'shake', text: 'From the largest pyre rose Kapala, the Pyre-Born, made of every grudge of the war. In his chest burns the first piece of the Mani.' },
    ],
  },
  c0_outro: {
    title: 'Memory · The Lie', set: { era: 0, tint: DUSTDAY },
    cast: { drona: { m: 'drona', at: [0, 0], face: 20, clip: 'drawBow' }, ash: { m: 'ash_young', at: [7, 9], face: 210, clip: 'guard' } },
    beats: [
      { cam: 'full:drona', text: 'The fifteenth day of the war. No one could stand against Drona. So Krishna told the Pandavas to kill an elephant named Ashwatthama.' },
      { cam: 'med:drona', text: 'Then Yudhishthira, who had never told a lie, called across the field: "Ashwatthama is dead." And under his breath: "...the elephant." Krishna blew his conch over the last words.' },
      { cam: 'close:drona', who: 'Drona', do: { drona: { clip: 'sitHeels', props: false } }, text: '"My son..."' },
      { cam: 'high:drona', text: 'Drona laid down his bow and closed his eyes. Dhrishtadyumna cut off his head while he sat in meditation.' },
      { cam: 'med:ash', do: { ash: { to: [1.6, 2.4], walk: 'run', then: 'fallKnees', speed: 4.2 } }, fx: 'shake', who: 'Ashwatthama', text: '"FATHER!"' },
      { cam: 'high:ash', text: 'That was the day the son of Drona stopped believing in dharma. It would take him thousands of years to begin again.' },
    ],
  },

  /* ================= CHAPTER 2: DVARAKA ================= */
  c1_intro: {
    title: 'Chapter Two · Dvaraka', set: { era: 1 },
    cast: { ash: { m: 'ash', at: [0, 3.5], face: 180, clip: 'tiredIdle' }, arj: { m: 'arjuna_old', at: [-1.8, -0.2], face: 'ash', clip: 'tiredIdle' } },
    beats: [
      { cam: { pos: [6, 5, 10], look: [0, 1, -4], to: [4, 3.5, 8], dur: 10 }, text: 'Thirty-six years after the war, Krishna died: a hunter\'s arrow, mistaking his foot for a deer. The sea came for his city the same week.' },
      { cam: 'back:ash', text: 'Ashwatthama came to watch Dvaraka drown. The city of the man who cursed him.' },
      { cam: 'med:arj', who: 'Arjuna', text: '"Son of Drona. Have you come to laugh?"' },
      { cam: 'close:ash', who: 'Ashwatthama', do: { ash: { clip: 'stand', face: 'arj' } }, text: '"Arjuna. You are old."' },
      { cam: 'two:ash:arj', who: 'Arjuna', do: { arj: 'talk' }, text: '"He is gone, and the Gandiva grows heavier every day. Bandits robbed the women I was sent to protect, and my arrows would not fly."' },
      { cam: { pos: [3, 2, 6], look: [0, 0, -12], dur: 7 }, fx: 'shake', text: 'The sea heaved. Something vast moved under the drowned palaces: the Makara, the sea-beast that swallowed the second piece of the Mani.' },
      { cam: 'close:ash', who: 'Ashwatthama', do: { arj: 'stand' }, text: '"Get the people to the hills, old man. I will hold the water."' },
    ],
  },
  c1_outro: {
    title: 'Chapter Two · Dvaraka', set: { era: 1, tint: DAWN },
    cast: { ash: { m: 'ash', at: [0.8, 0.5], face: -120, clip: 'tiredIdle' }, arj: { m: 'arjuna_old', at: [-1, -0.4], face: 'ash', clip: 'stand' } },
    beats: [
      { cam: 'two:ash:arj', who: 'Arjuna', text: '"He said no one would ever stand beside you. Yet here you are, standing beside me."' },
      { cam: 'close:ash', who: 'Ashwatthama', text: '"Do not mistake this for forgiveness, Arjuna. I have not forgiven myself. Why should you?"' },
      { cam: { pos: [6, 4, 8], look: [0, 0, -6], to: [8, 6, 11], dur: 9 }, text: 'The sea took Dvaraka that day. But the people of Dvaraka reached the hills.' },
    ],
  },

  /* ================= CHAPTER 3: UJJAIN ================= */
  c2_intro: {
    title: 'Chapter Three · Ujjain', set: { era: 2 },
    cast: { ash: { m: 'ash', at: [0.4, 3], face: 200, clip: 'tiredIdle' }, vik: { m: 'vikram', at: [-1.4, 0.2], face: 'ash', clip: 'stand' } },
    beats: [
      { cam: { pos: [-6, 3, 8], look: [0, 1.2, 0], to: [-4, 2.2, 6], dur: 9 }, text: 'Ujjain, in the age of King Vikramaditya. Every night for a year the king has walked into the cremation ground to carry a corpse to a sorcerer.' },
      { cam: 'med:vik', who: 'Vikramaditya', text: '"Stranger, you bleed from the brow and you do not die. You must be the one the vetalas whisper about."' },
      { cam: 'close:ash', who: 'Ashwatthama', text: '"And you are the king who carries corpses. We all have our burdens."' },
      { cam: 'two:vik:ash', who: 'Vikramaditya', do: { vik: 'talk' }, text: '"The corpse I carry has a master: the Vetala-Raja, king of the cremation ground. He wears a piece of a jewel on his breast. He says it is yours."' },
      { cam: 'close:vik', who: 'Vikramaditya', do: { vik: 'stand' }, text: '"He asks riddles. Answer wrongly and your head bursts into a thousand pieces. Answer truly, and he flies back to his tree."' },
    ],
  },
  c2_boss: {
    title: '', set: { era: 2, tint: { hemi: ['#a0a8e0', '#2a1a2a', 1.2], sun: ['#c0c8ff', 1.2], fog: ['#0a0814', 0.035] } },
    cast: { ash: { m: 'ash', at: [0, 3], face: 180, clip: 'guard' }, vr: { m: 'vetala_raja', at: [0, -1.5], face: 0, clip: 'float', y: 0.6, bob: 0.12 } },
    beats: [
      { cam: 'low:vr', who: 'Vetala-Raja', text: '"Here is my riddle, undying man. A father is killed by a lie. His son kills the liar\'s children as they sleep."' },
      { cam: 'close:vr', who: 'Vetala-Raja', text: '"Is the son a hero, or a demon? Answer truly, or your head bursts into a thousand pieces."' },
      { cam: 'close:ash', who: 'Ashwatthama', text: '"...A demon."' },
      { cam: { pos: [-2.4, 1.7, -3.2], look: [0, 1.45, 3], to: [-2.0, 1.6, -2.4], dur: 7 }, who: 'Ashwatthama', do: { ash: 'stand' }, text: '"His father would have been ashamed of him. I am ashamed of him."' },
      { cam: 'low:vr', who: 'Vetala-Raja', fx: 'shake', do: { ash: 'guard' }, text: '"A true answer! How I hate a true answer!"' },
    ],
  },
  c2_outro: {
    title: 'Memory · The Milk', set: { era: 3, tint: HOME },
    cast: { boy: { m: 'ash_boy', at: [0, 0], face: 10, clip: 'stand' }, mom: { m: 'kripi', at: [1.3, -0.6], face: 'boy', clip: 'stand' }, drona: { m: 'drona', at: [-2.2, -1.4], face: 50, clip: 'stand', props: false } },
    beats: [
      { cam: 'full:boy', text: 'Long before the war, Drona was a poor teacher, too poor to buy a cow.' },
      { cam: 'two:mom:boy', do: { mom: 'offer' }, text: 'The rich boys of the village teased his son, who had never tasted milk. So his mother stirred rice flour into water, and gave him that.' },
      { cam: 'close:boy', who: 'Young Ashwatthama', do: { boy: 'drink', mom: 'stand' }, text: '"Milk! Mother, look, I have milk!"' },
      { cam: 'med:drona', do: { drona: 'lookDown' }, text: 'The other boys laughed. The child danced. And his father turned away so his son would not see him weep.' },
      { cam: 'close:drona', who: 'Drona', text: '"I swear it, my son. You will never be poor again. Whatever it costs."' },
      { cam: 'high:boy', text: 'It cost everything.' },
    ],
  },

  /* ================= CHAPTER 4: ASIRGARH ================= */
  c3_intro: {
    title: 'Chapter Four · Asirgarh Fort, 1601', set: { era: 3 },
    cast: { ash: { m: 'ash', at: [0.5, -12.2], face: 180, clip: 'offer' }, ira: { m: 'ira1601', at: [-2.6, -9], face: 'ash', clip: 'lampStand' } },
    beats: [
      { cam: { pos: [8, 6, 4], look: [0, 1.5, -10], to: [6, 4.5, 1], dur: 10 }, text: 'Asirgarh fort, 1601. The emperor Akbar\'s army has besieged the fort for months. The wells run low, and the cannons never sleep.' },
      { cam: 'back:ash', text: 'Every dawn, before the priest arrives, a fresh flower already lies on the linga in the shrine of Gupteshwar.' },
      { cam: 'med:ira', who: 'Ira', text: '"So it is you. The priest says it is a ghost. I told him ghosts do not pick jasmine."' },
      { cam: 'close:ash', who: 'Ashwatthama', do: { ash: { clip: 'stand', face: 'ira' } }, text: '"Go home, girl. The fort will fall within the month."' },
      { cam: 'two:ira:ash', who: 'Ira', do: { ira: { to: [-0.6, -11.2], then: 'lampStand', speed: 1 } }, text: '"Then I will keep the lamp lit until it does. You are bleeding. Sit. I have oil for that."' },
      { cam: 'two:ash:ira', do: { ash: 'sitHeels', ira: { clip: 'reach', face: 'ash' } }, text: 'For the first time in sixteen hundred years, someone tended the wound.' },
      { cam: 'close:ira', who: 'Ira', text: '"They say the old well is haunted. A brahmin who cursed his own student, and became a demon for it."' },
    ],
  },
  c3_outro: {
    title: 'Chapter Four · Asirgarh Fort, 1601', set: { era: 3, tint: DAWN },
    cast: { ash: { m: 'ash', at: [0.6, -10.6], face: -150, clip: 'tiredIdle' }, ira: { m: 'ira1601', at: [-0.8, -11.6], face: 'ash', clip: 'lampStand' } },
    beats: [
      { cam: 'close:ira', who: 'Ira', text: '"Whatever you did, it was a long time ago."' },
      { cam: 'close:ash', who: 'Ashwatthama', text: '"Not long enough."' },
      { cam: 'two:ira:ash', who: 'Ira', do: { ira: 'lampOffer' }, text: '"Come back when the siege is over. The lamp will be lit. I promise."' },
      { cam: { pos: [7, 5, 2], look: [0, 2, -12], to: [9, 7, 5], dur: 10 }, text: 'Asirgarh fell to Akbar in January 1601, not to cannon but to hunger. He did not go back. He never went back to anyone.' },
    ],
  },

  /* ================= CHAPTER 5: BOMBAY ================= */
  c4_intro: {
    title: 'Chapter Five · Bombay', set: { era: 4 },
    cast: { ash: { m: 'ash', at: [0.6, 2.4], face: 200, clip: 'tiredIdle' }, ira: { m: 'ira_now', at: [-1.2, 0.4], face: 'ash', clip: 'stand' } },
    beats: [
      { cam: { pos: [-7, 5, 9], look: [0, 1, 0], to: [-5, 3.6, 7], dur: 9 }, text: 'Bombay. The monsoon has not stopped for eleven days.' },
      { cam: 'med:ira', who: 'Ira', text: '"You\'re him. The man in the Asirgarh stories. The man in the Ujjain stories. The man in every story."' },
      { cam: 'close:ash', who: 'Ashwatthama', do: { ash: { clip: 'stand', face: 'ira' } }, text: '"...You have her face."' },
      { cam: 'two:ira:ash', who: 'Ira', do: { ira: 'offer' }, text: '"I have her lamp. It has been in my family for four hundred years, with a note: for the man with the wound, when he comes back."' },
      { cam: 'close:ash', who: 'Ashwatthama', text: '"She kept it lit."' },
      { cam: { pos: [2, 1.4, 6], look: [0, 12, -10], dur: 7 }, fx: [{ kind: 'flash', color: 'rgba(200,220,255,0.8)' }, 'shake'], text: 'Above Girgaon, the storm has a hunger. Megha-Asura drinks the lightning, and the fifth piece of the Mani glows in the eye of the cloud.' },
    ],
  },
  c4_outro: {
    title: 'Chapter Five · Bombay', set: { era: 4, tint: { hemi: ['#c8d0e8', '#3a3a40', 1.6], sun: ['#ffe0c0', 1.8], fog: ['#3a3e4a', 0.02], sky: ['#3a4a6a', '#8a8aa0', '#e8b890'] } },
    cast: { ash: { m: 'ash', at: [0.6, 1.4], face: -140, clip: 'tiredIdle' }, ira: { m: 'ira_now', at: [-0.7, 0.2], face: 'ash', clip: 'stand' } },
    beats: [
      { cam: { pos: [6, 4, 8], look: [0, 1.4, 0], to: [4, 2.6, 6], dur: 8 }, text: 'The rain stops for the first time in eleven days.' },
      { cam: 'close:ira', who: 'Ira', text: '"Where will you go?"' },
      { cam: 'close:ash', who: 'Ashwatthama', text: '"To the end of the age. The last piece is there."' },
      { cam: 'two:ira:ash', who: 'Ira', do: { ira: 'talk' }, text: '"Then I\'ll write it down. All of it. Somebody should know that you came back."' },
    ],
  },

  /* ================= CHAPTER 6: THE EDGE OF THE AGE ================= */
  c5_intro: {
    title: 'Chapter Six · The Edge of the Age', set: { era: 5 },
    cast: { ash: { m: 'ash', at: [0, 2], face: 180, clip: 'guard' }, kali: { m: 'kali', at: [0, -16.3], face: 0, clip: 'throne', y: 1 } },
    beats: [
      { cam: 'back:ash', text: 'Five pieces of the jewel pull him out of time, to the edge where an age ends. Statues of forgotten kings lie broken in the ash.' },
      { cam: 'low:kali', who: 'Kali', text: '"Son of Drona. You came all this way to be whole again? Look at you. Every age has broken you a little more."' },
      { cam: 'close:ash', who: 'Ashwatthama', text: '"Every age has given me something back."' },
      { cam: 'close:kali', who: 'Kali', fx: 'shake', text: '"Then let me take it all at once."' },
    ],
  },
  ending: {
    title: 'Epilogue · The Way Home', set: { era: 5, tint: DAWN },
    cast: { ash: { m: 'ash', at: [0, 0.5], face: 180, clip: 'hold' }, kr: { m: 'krishna', at: [0, -3.6], face: 0, clip: 'flute', hide: true } },
    beats: [
      { cam: 'close:ash', fx: [{ kind: 'glow', at: 'ash', pt: 'handR', color: '#ffe0a0', size: 1.4 }, { kind: 'flash', color: 'rgba(255,240,210,0.9)', ms: 1200 }], text: 'The sixth piece rings against the other five. The Mani is whole again, and it burns in his hands like a second sun.' },
      { cam: 'orbit:ash', text: 'Kali falls back into the dark he came from. For the first time since Kurukshetra, the wound stops bleeding.' },
      { cam: { pos: [2.5, 1.6, 4], look: [0, 1.4, -3.6], dur: 8 }, do: { kr: { show: true, clip: 'flute' } }, fx: { kind: 'flash', color: 'rgba(255,250,230,0.7)', ms: 1600 }, text: 'Then the sound of a flute, and a light walks out of the dawn.' },
      { cam: 'close:kr', who: 'Krishna', do: { kr: 'bless' }, text: '"Set it back in your brow and you will be healed, son of Drona. Or carry it to someone who has not yet been born."' },
      { cam: 'close:ash', do: { ash: { clip: 'stand', face: 'kr' } }, text: 'Ashwatthama looks at the jewel for a long time. Then he wraps it in a strip of cloth.' },
      { cam: 'two:ash:kr', who: 'Ashwatthama', text: '"Keep your healing. I have a student to find."' },
      { cam: { pos: [0, 2.4, 9], look: [0, 1.5, -2], to: [0, 4, 14], dur: 12 }, do: { ash: { to: [0, -10], walk: 'tiredWalk', then: 'stand', speed: 1 } }, text: 'At the end of this age, they say, a rider on a white horse will need a teacher of arms. The wandering was the way home.' },
    ],
  },
};

// The order scenes play in.
export const PROLOGUE_SCENES = ['p_lake', 'p_owl', 'p_raid', 'p_curse', 'p_kali', 'p_wander'];
export const CHAPTER_SCENES = [
  { intro: ['c0_intro'], outro: ['c0_outro'] },
  { intro: ['c1_intro'], outro: ['c1_outro'] },
  { intro: ['c2_intro'], boss: ['c2_boss'], outro: ['c2_outro'] },
  { intro: ['c3_intro'], outro: ['c3_outro'] },
  { intro: ['c4_intro'], outro: ['c4_outro'] },
  { intro: ['c5_intro'], outro: ['ending'] },
];

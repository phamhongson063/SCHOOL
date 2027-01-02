export const TIME_ZONE_MINUTES = 9 * 60;

export const WORLD = { x0: -200, x1: 200 };

export const DAYLIGHT = { sunrise: 5 * 60 + 30, sunset: 18 * 60 };

export const ROUTINE = {
  wake: 5 * 60 + 30,
  home: 21 * 60,
};

export const MONEY = { icon: '🪙', name: 'đồng' };

export const SHOP = { open: 5 * 60 + 30, close: 21 * 60, fertilizer: 2 };
export const FISH_SHOP = { open: 5 * 60, close: 19 * 60 };
export const BOAT = { stay: 3 * 60, away: 15, linger: 1, sail: 1.5, rate: 1.6, budget: { produce: 900, fish: 300 }, fishChance: 0.6, hassle: 6, reach: 60, mull: 30, haul: { kinds: ['produce', 'fish'], leave: 0.3, markup: 0.2 } };

export const CHIEF = { open: 6 * 60, close: 20 * 60 };

export const CROP_TIME_FACTOR = 0.0046875;

export const CROP_ECONOMY = {
  waterSpinach: { days: 20, seed: 1, price: 3 },
  bokChoy: { days: 30, seed: 1, price: 4 },
  tomato: { days: 75, seed: 2, price: 2 },
  corn: { days: 70, seed: 2, price: 6 },
  watermelon: { days: 65, seed: 2, price: 11 },
  sweetPotato: { days: 100, seed: 2, price: 5 },
};

export const growDays = (crop) => (CROP_ECONOMY[crop]?.days ?? 30) * CROP_TIME_FACTOR;

export const SPIRIT = {
  seedPerHour: 0.00025,
  days: 7,
  harvests: 30,
  care: { firefly: 5, diamond: 2, intellect: 3 },
  prizes: { diamond: 8, intellect: 10, money: 60 },
  jackpot: 0.1,
  plots: 60,
  careSeconds: 4,
};

export const WORKS = {
  full: 100,
  names: { shop: 'Tiệm buôn', eatery: 'Quán ăn', fish: 'Hàng cá', chief: 'Nhà Lý trưởng', bank: 'Ngân hàng', hall: 'Tòa thị chính', petCenter: 'Nhà thú cưng' },
  hits: 1,
  damage: [35, 60],
  openAt: 60,
  repairCost: 3,
  materials: 3,
  fundPerDay: 20,
  goodwill: 0.35,
  giftShare: 0.3,
  giftMost: 4,
};

export const PET = {
  full: 100,
  drainPerHour: 2.5,
  hungryBelow: 30,
  feedBelow: 80,
  foods: {
    'fish:carp': 30,
    'fish:perch': 35,
    'fish:shrimp': 45,
    'fish:catfish': 60,
    'fish:snakehead': 100,
    tomato: 20,
    corn: 35,
    sweetPotato: 35,
    watermelon: 50,
  },
  levels: [0, 40, 120, 240, 400, 600],
  feedBond: 0.1,
  strokeBond: 1,
  strokes: 3,
  studyBond: 0.1,
  studyBondCap: 6,
  starveLoss: 0.5,
  names: ['Mochi', 'Anko', 'Kinako', 'Momiji', 'Azuki', 'Yuzu', 'Hinata', 'Kogane', 'Goma', 'Kuri', 'Sora', 'Koharu'],
  nameLength: 12,
  species: {
    fox: { name: 'Cáo', icon: '🦊', weight: 40, habitat: 'foothill', stones: 1, branchStone: 0, wildHp: 56, wildAttack: 0.66, tame: 1, price: 1 },
    corgi: { name: 'Corgi', icon: '🐶', weight: 35, habitat: 'riverside', stones: 1, branchStone: 0, wildHp: 60, wildAttack: 0.62, tame: 1, price: 1 },
    owl: { name: 'Cú', icon: '🦉', weight: 45, habitat: 'forest', stones: 1, branchStone: 0.1, wildHp: 54, wildAttack: 0.74, tame: 1, price: 1.2, nightOnly: true },
    tiger: { name: 'Hổ', icon: '🐯', weight: 6, habitat: 'highland', stones: 3, branchStone: 0.3, wildHp: 105, wildAttack: 1.15, tame: 0.5, price: 1.6 },
  },
  coats: { ember: 0.6, honey: 0.25, ash: 0.12, snow: 0.03 },
  stars: [0.3, 0.34, 0.22, 0.11, 0.03],
  growth: [0.85, 1, 1.2, 1.45, 1.75],
  starUp: {
    pets: 4,
    stones: { water: 4, earth: 4, wood: 4 },
    odds: [0.8, 0.6, 0.4, 0.25],
    seekOdds: 0.25,
    work: { fish: { stone: 'water', odds: 0.167 }, farm: { stone: 'earth', odds: 0.067 }, hunt: { stone: 'wood', odds: 0.233 } },
  },
  sale: { stars: [5, 8, 14, 30, 80], coats: { ember: 1, honey: 1.2, ash: 1.6, snow: 3 }, wild: 3, wildOdds: { keen: 0.12, stuck: 0.45, wanted: 0.4, most: 0.7 } },
  raid: {
    bosses: { dragon: { name: 'Rồng thần', icon: '🐉' }, bear: { name: 'Gấu núi', icon: '🐻' } },
    places: {
      middle: { name: 'Đường giữa làng', x: 14, z: 35.5 },
      west: { name: 'Đường phía tây', x: -130, z: 35.5 },
      east: { name: 'Đường phía đông', x: 100, z: 35.5 },
      bankWest: { name: 'Bờ sông phía tây', x: -42, z: 62 },
      bankEast: { name: 'Bờ sông phía đông', x: 88, z: 62 },
    },
    odds: 1,
    from: 22 * 60,
    to: 23 * 60 + 45,
    minutes: 10,
    mailAt: 18 * 60 + 30,
    warn: 5,
    roundSeconds: 6,
    quiz: { seconds: 18, reveal: 1.5, boost: 1.5, slip: 0.9, most: 3, every: 2, hardOdds: 0.3 },
    fighters: 18,
    stamina: 48,
    grit: 1,
    power: 15,
    targets: 0.2,
    mobs: { first: 2, every: 12, base: 1, perPet: 0.35, most: 5, hp: 1.2, lure: 0.4, bite: 0.25, hit: 2, hitShare: 0.02 },
    hit: 8,
    hitShare: 0.1,
    soloEvery: 2,
    soloSoft: 0.15,
    evolve: [1, 2],
    cards: [1, 3],
    lostGift: { energy: 2 },
    lostSeverity: [0.4, 1],
    loot: { share: 0.02, most: 160 },
    branchOdds: 0.14,
    branchTop: 1,
    exp: 20,
    resolve: { base: 0.32, perMight: 0.25, perCrew: 0.04, most: 0.9, farMinutes: 9, win: 0.1, loss: 0.06, memory: 0.25, fade: 0.9 },
    joy: 30,
    call: { base: 0.45, hunger: 0.5, riches: 0.3, lonely: 0.2, pinch: 0.35, most: 0.85, crew: 8, rich: 2, enoughCards: 4, wants: { stone: 0.6, card: 0.2, level: 0.2 }, stake: { spectator: 0.12, loto: 0.45, lotoNear: 0.85, lotoWon: 0.1, waiting: 0.3, show: [0.3, 0.8], hunt: 0.6 } },
  },
  daily: { caveBoss: 1, evolve: 5, branch: 1, water: 4, earth: 4, wood: 4, starter: 1, sold: 5, card: 3 },
  cards: { deck: 'gourmet', most: 12, pull: 0.6 },
  skill: { most: 5, perRank: 0.08 },
  tree: { most: 10, open: 3, perPoint: 0.025, perks: { hp: 0.01, attack: 0.008, armor: 0.008 }, wash: { price: 100000, odds: { mob: 0.00001, boss: 0.0001 }, worth: 20, villagerOdds: 0.05, reserve: 2 } },
  train: { hp: 42, hpPerLevel: 3.6, attack: 0.95, attackPerLevel: 0.06, accuracy: 0.88, right: 1.4, wrong: 0.6, guardRight: 0.85, guardWrong: 0.4, startQi: 1, heavyEvery: 1, seconds: 15, reveal: 1.1, hardOdds: 0.3, riskyGap: 4, respawn: 60, calm: 3, sweep: 0.6, wary: 0.7, zoneReach: 9, joy: 18, fights: 3, fightSeconds: 40, keepHealth: 0.45,
    modes: [
      { id: 'easy', name: 'Câu dễ', icon: '🌱', power: 1.4 },
      { id: 'normal', name: 'Câu vừa', icon: '🔥', power: 1.2 },
      { id: 'hard', name: 'Câu khó', icon: '💀', power: 1 },
    ],
    pack: { hp: 0.55, attack: 0.64 },
    rookie: { until: 10, ease: 0.7 },
    boss: { lv: 50, hp: 1.9, attack: 0.95, stones: { evolve: 2, branch: 1 } },
    zones: [
      { name: 'Động Rêu', levels: [1, 10], kinds: ['shroom', 'bat', 'geode'], crowd: 1, toughness: 1.5, might: 1.5, stoneOdds: 0.08 },
      { name: 'Động Pha Lê', levels: [11, 20], kinds: ['geode', 'beetle', 'wisp'], crowd: 1, toughness: 1.55, might: 1.55, stoneOdds: 0.12 },
      { name: 'Động Thủy Nguyệt', levels: [21, 35], kinds: ['jelly', 'crab', 'bat'], crowd: 2, toughness: 1.48, might: 1.48, stoneOdds: 0.18 },
      { name: 'Động Hỏa Ngục', levels: [36, 50], kinds: ['drake', 'brute', 'wisp'], crowd: 1, toughness: 1.62, might: 1.62, stoneOdds: 0.25 },
      { name: 'Động Hư Không', levels: [51, 80], kinds: ['phantom', 'colossus', 'tyrant'], crowd: 1, toughness: 1.6, might: 1.6, stoneOdds: 0.35 },
    ],
  },
  starters: ['fox', 'corgi', 'owl'],
  starterCharms: 5,
  charms: {
    paper: { name: 'Bùa giấy', icon: '📜', price: 5, odds: [0.4, 0.7] },
    silver: { name: 'Bùa bạc', icon: '🎐', price: 15, odds: [0.6, 0.9] },
    gold: { name: 'Bùa vàng', icon: '🧧', price: 40, odds: [0.85, 1] },
  },
  battle: {
    hp: 60,
    hpPerStar: 8,
    hpPerHeart: 4,
    hpPerLevel: 2,
    attackPerLevel: 0.012,
    formHp: { cub: 0, grown: 22, fierce: 48, spirit: 48, warlord: 84, celestial: 84, overlord: 130, divine: 130 },
    attackPerStar: 0.06,
    attackPerHeart: 0.05,
    formAttack: { cub: 0, grown: 0.2, fierce: 0.5, spirit: 0.42, warlord: 0.82, celestial: 0.72, overlord: 1.2, divine: 1.08 },
    spread: [0.9, 1.1],
    qiMax: 3,
    weakCut: 0.7,
    weakTurns: 2,
    shieldCut: 0.5,
    shieldTurns: 2,
    burn: 0.06,
    burnTurns: 2,
    stunOdds: 0.35,
    heal: 0.25,
    accuracy: { base: 0.72, perHeart: 0.03, perStar: 0.015, form: { cub: 0, grown: 0.03, fierce: 0.06, spirit: 0.08, warlord: 0.08, celestial: 0.1, overlord: 0.1, divine: 0.12 }, most: 0.97, wild: 0.72 },
    charmSeconds: 6,
    catchBelow: 0.3,
    surestAt: 0.1,
    restMinutes: 30,
  },
  board: { fee: 6, exp: 12, perHour: 2, villagerPerHour: 0.25, budget: 12 },
  health: { minutes: 60, least: 0.05, perFood: 0.0025 },
  care: { pods: 4, minutes: 10, fee: 5, budget: 12, far: 8, calm: 0.6, most: 0.85 },
  exp: { perMinute: 0.5, internal: 8, exam: 20, win: 5, perDay: 200, caps: { study: 60, exam: 60, cave: 200, wild: 25, boss: 20, board: 12, arena: 8, blessing: 8, fireworks: 8, lantern: 8, boar: 8 }, step: 240, most: 80, events: { join: 2, most: 8, champion: 2, per: { arena: 1, blessing: 5, fireworks: 5, lantern: 3, boar: 10 } } },
  elements: {
    kinds: { metal: { name: 'Kim', glyph: '金' }, wood: { name: 'Mộc', glyph: '木' }, water: { name: 'Thủy', glyph: '水' }, fire: { name: 'Hỏa', glyph: '火' }, earth: { name: 'Thổ', glyph: '土' } },
    beats: { water: 'fire', fire: 'metal', metal: 'wood', wood: 'earth', earth: 'water' },
    strong: 1.2,
    weak: 0.85,
    mobs: { shroom: 'wood', bat: 'wood', geode: 'metal', beetle: 'metal', wisp: 'fire', jelly: 'water', crab: 'water', drake: 'fire', brute: 'earth', phantom: 'fire', colossus: 'earth', tyrant: 'metal', titan: 'fire' },
    bosses: { dragon: 'water', bear: 'earth' },
  },
  raise: { stones: [{ below: 10, count: 1 }, { below: 20, count: 2 }, { below: 30, count: 3 }, { below: 40, count: 4 }, { below: 50, count: 5 }, { below: 60, count: 6 }, { below: 70, count: 7 }, { below: 80, count: 8 }], villagerOdds: 0.5, saving: 0.12 },
  stones: {
    evolve: { name: 'Đá tiến hóa', icon: '🔮' },
    fierce: { name: 'Đá lửa', icon: '🌋' },
    spirit: { name: 'Đá linh', icon: '🔷' },
    water: { name: 'Đá thủy', icon: '💧' },
    earth: { name: 'Đá thổ', icon: '🪨' },
    wood: { name: 'Đá mộc', icon: '🌿' },
    wash: { name: 'Đá tẩy kỹ năng', icon: '🧼' },
  },
  evolveCost: { grown: { evolve: 6 }, fierce: { evolve: 20, fierce: 2 }, spirit: { evolve: 20, spirit: 2 }, warlord: { evolve: 40, fierce: 6 }, celestial: { evolve: 40, spirit: 6 }, overlord: { evolve: 80, fierce: 12 }, divine: { evolve: 80, spirit: 12 } },
  evolve: { grown: 120, final: 400, apex: 600, levels: [10, 30, 50, 70], pathCap: 6, studyPath: 0.1, huntPath: 0.25, villagerOdds: 0.5, far: 10 },
  keep: 3,
  store: { most: 60, villager: 6 },
  fee: 20,
  center: { nightShift: { open: 22 * 60, close: 6 * 60 } },
  wild: { count: 6, hours: 1, levels: [1, 5], nightFrom: 18 * 60, nightTo: 6 * 60, energy: 4, reach: 5.5, stand: 4.2, joy: 12, carried: 2, villagerCharms: 3, sparOdds: 0.12 },
  adopt: { perHour: 0.04, share: 0.5 },
  budget: 5,
};

export const BOOST = { share: 0.3, most: 0.9, slack: 1.5 };

export const FARMING = {
  thirstShare: 0.6,
  missPenalty: 0.18,
  minVigor: 0.25,
  villagerHoles: 10,
  villagerHolesMax: 20,
  holesPerCoins: 150,
  leases: [
    { days: 3, perHole: 2.7 },
    { days: 7, perHole: 5.4 },
    { days: 15, perHole: 9.9 },
  ],
  spentMinutes: 6 * 60,
};

export const STARTER = { 'seed:waterSpinach': 6, rod: 1, bait: 10 };

export const FISH = {
  carp: { name: 'Cá diếc', icon: '🐟', price: 2, weight: 30, color: 0xa8b0a0 },
  perch: { name: 'Cá rô đồng', icon: '🐟', price: 3, weight: 30, color: 0x7a8a3a },
  shrimp: { name: 'Tôm càng', icon: '🦐', price: 6, weight: 15, color: 0x5a7a9a },
  catfish: { name: 'Cá trê', icon: '🐟', price: 8, weight: 17, rare: true, color: 0x4a4038 },
  snakehead: { name: 'Cá lóc', icon: '🐟', price: 18, weight: 8, rare: true, color: 0x3a4a3a },
};

export const RODS = {
  rod: { name: 'Cần câu tre', art: 'rodBamboo', price: 40, casts: 500, luck: 1, wait: 1 },
  'rod:reel': { name: 'Cần câu máy', art: 'rodReel', price: 80, casts: 200, luck: 2, wait: 0.75 },
  'rod:carbon': { name: 'Cần câu carbon', art: 'rodCarbon', price: 180, casts: 300, luck: 3, wait: 0.5 },
};

export const FISHING = {
  nightHours: [19 * 60, 5 * 60],
  nightLuck: 1.8,
  skillLuck: 1,
  baitPack: 3,
  baitPerPack: 5,
  zones: 20,
  zoneFish: [4, 8],
  zoneRespawn: [2, 4],
  zoneLife: [12, 24],
  biteSeconds: 3,
  villagerAnswer: [2, 6],
  quizSeconds: 20,
  quizCloseMs: 500,
  villagerAnglers: 6,
  villagerCasts: [5, 10],
  villagerSellAt: 3,
  villagerBaitBelow: 5,
  villagerBaitPacks: 2,
  villagerRodCushion: 2,
  castPause: 1.6,
  intellectCap: 5,
  sellTiers: [
    [400, 0.6],
    [300, 0.7],
    [200, 0.8],
    [100, 0.9],
  ],
};

export const PHRASE_QUIZ = { clozeSeconds: 40, meaningSeconds: 20, orderSeconds: 90, choices: 4, readFreeChars: 80, readCharsPerSecond: 3 };

export const WILDLIFE = {
  rabbit: { name: 'Thỏ rừng', icon: '🐇', price: 6, gentle: true, count: 14, speed: 1.5, flee: 5.4, wary: 0.35 },
  pheasant: { name: 'Gà rừng', icon: '🐓', price: 9, gentle: true, count: 10, speed: 1.2, flee: 4.6, wary: 0.3 },
  deer: { name: 'Hoẵng', icon: '🦌', price: 22, gentle: true, count: 8, speed: 1.6, flee: 6.4, wary: 0.45 },
  boar: { name: 'Lợn rừng', icon: '🐗', gentle: false, count: 3, speed: 1.3, charge: 5.2 },
};

export const HUNTING = {
  energy: 4,
  catchRange: 2.4,
  watchRange: 8,
  noticeRange: 3.6,
  runNotice: 9,
  respawn: [540, 1080],
  boarSight: 7,
  boarHit: 6,
  boarCooldown: 6,
  knockback: 6,
  villagerHunters: 4,
  intellectCap: 5,
};

export const HOUSE_PRICES = { small: 700000, medium: 1200000, large: 2000000 };

export const SELF_STUDY = { cooldown: 20 * 60, waitPoll: 1.5, waitMax: 5 * 60, browseStay: [0.5, 1.5] };

export const READING = { longText: 100, fee: 1, value: 3, blankSeconds: 60 };

export const VILLAGER = {
  sellWhen: 6,
  seedStock: 4,
  houseReserve: 30,
  restUntil: 10,
  studyReserve: 2,
  leaseReserve: 20,
  leaseCycles: 3,
  renewBefore: 1.5,
  lodgeNights: 3,
  frugalFull: 0.5,
  nightAwakeHours: 1,
  nightStir: [20, 40],
  morningEnergy: 60,
  resumeMinutes: 10,
};

export const MIND = {
  energyCoin: 0.4,
  comfortMoney: 200,
  debtFloor: 0.5,
  studyValue: 4.5,
  reviewValue: 3,
  weakValue: 8,
  internalValue: 40,
  leisureValue: 1,
  intellectValue: 2,
  diamondValue: 2,
  workSeconds: 5,
  castSeconds: 9,
  fishValue: 4,
  huntSeconds: 5,
  queueSeconds: 60,
  clearShare: { own: 0.1, other: 0.05 },
  crowdCut: 0.4,
  prepValue: 6,
  speakValue: 3,
  noise: [0.85, 1.15],
  stick: 1.2,
  stickSeconds: 120,
};

export const ENERGY = {
  max: 100,
  costs: { plant: 2 / 3, water: 2 / 3, fertilize: 2 / 3, harvest: 1, clear: 0, fish: 1 },
  workMin: 1,
  drain: { seated: 2, idle: 2, walk: 4, study: 6, run: 8 },
  nightFactor: 2,
  sleepPerHour: 10,
  homePerHour: { small: 40, medium: 48, large: 56 },
  restPerHour: 10,
  studyRestPerHour: 15,
  shelterPerHour: 15,
  tiredSpeed: 0.5,
  low: 20,
};

export const MOVE = { walk: 2, run: 3 };

export const MAX_STEP = 0.55;

export const VIEW_SHELL = { side: 2, height: 2.5, reach: 1.5 };

export const ODDS_MINUTES = 10;

export const AWAY = { step: 15, walk: 1.5 };

export const LODGES = {
  inn: { price: 18, perHour: 28, comfort: 0.6, beds: 5 },
  cheap: { price: 14, perHour: 20, comfort: 0.2, beds: 2 },
  cozy: { price: 21, perHour: 36, comfort: 0.7, beds: 2 },
  grand: { price: 32, perHour: 52, comfort: 1, beds: 2 },
  ryokan: { price: 40, perHour: 60, comfort: 1, beds: 10, keeps: true },
};

export const LODGE_ROOMS = {
  inn: { tier: 'inn', name: 'Quán trọ' },
  cheap: { tier: 'cheap', name: 'Nhà trọ Bình Dân' },
  cozy: { tier: 'cozy', name: 'Nhà trọ An Khang' },
  grand: { tier: 'grand', name: 'Nhà trọ Phú Quý' },
  'banco-1': { tier: 'cheap', name: 'Nhà trọ Cây Đa' },
  'banco-2': { tier: 'cheap', name: 'Nhà trọ Bến Đò' },
  'banco-3': { tier: 'cozy', name: 'Nhà trọ Hoa Sen' },
  'banco-4': { tier: 'cozy', name: 'Nhà trọ Thanh Bình' },
  'banco-5': { tier: 'grand', name: 'Nhà trọ Kim Long' },
  ryokan: { tier: 'ryokan', name: '旅館' },
};

export const EATERY = { open: 5 * 60, close: 21 * 60 + 30 };

export const FOODS = {
  che: { icon: '🍧', name: 'Chè đậu xanh', price: 10, energy: 12, uses: { produce: 5 } },
  banhmi: { icon: '🥖', name: 'Bánh mì thịt', price: 20, energy: 25, uses: { produce: 4, protein: 7 } },
  caolau: { icon: '🍜', name: 'Cao lầu', price: 30, energy: 45, uses: { produce: 6, protein: 10 } },
  comga: { icon: '🍛', name: 'Cơm gà Hội An', price: 35, energy: 55, uses: { produce: 8, protein: 12 } },
};

export const CERTIFY = {
  batch: 6,
  remember: 1,
  viewSeconds: 4 * 60,
  learnFee: 1,
  reviewFee: 10,
  speakFee: 10,
  practiceFee: 10,
  relearnFee: 15,
  sitSeconds: 15 * 60,
  pickSeconds: 60,
  relearnSitSeconds: 20 * 60,
  sitWords: 3,
  seatRest: 5 * 60,
  internalFee: 15,
  internalMinutes: 5,
  internalTries: 3,
  examFee: 10,
  retakeFee: 20,
  retakeReserve: 30,
  examTries: 2,
  examIntellect: 20,
  starterIntellect: 20,
  examMinutes: 10,
  practiceMinutes: 15,
  practiceHold: 60,
  examQuickCut: [
    [0.75, 8],
    [0.5, 4],
    [0.25, 2],
  ],
  drillMinutes: 10,
  drillIntellect: 1,
  diamondMinutes: 3,
  roomDiamonds: 5,
  relearnDiamonds: 1,
  pass: 0.9,
  seconds: { n2: 30, sugu1: 60, kanjiN2: 40, kanjiN3: 40, grammarN2: 60, goiN3: 40, gourmet: 40 },
  feeScale: { grammarN2: 2 },
  open: 5 * 60,
  close: 23 * 60,
  dropChance: 0.05,
  sideCloseMs: 500,
  forgetTiers: [100, 300, 600, 900, 1000],
  relearnTries: 5,
  relearnGroup: 10,
  lostMail: 10,
  relearnViewSeconds: 3 * 60,
  harvestQuiz: 0.25,
  harvestQuizIcons: { harvest: '🧺', water: '💧', fertilize: '🧪' },
  harvestDrop: 0.5,
  harvestIntellectCap: 25,
  harvestCoin: 1,
  blessingCoinPer: 5,
  blessingIntellectPer: 5,
  blessingIntellectCap: 30,
};

export const SPEAK = {
  pass: [0.8, 0.7],
  passLength: [10, 30],
  repeatSounds: 3,
  retry: 3,
  dialogs: 5,
  dialogSeconds: 3 * 60,
  minLength: 5,
  tinySounds: 2,
  lineSeconds: [4, 8],
  kanaSeconds: 0.18,
  minChance: 0.15,
  fillers: ['ううん', 'うーん', 'うん', 'ええ', 'ええと', 'えっと', 'えーと', 'あの', 'あのう', 'あのー', 'まあ', 'へえ', 'へー', 'ふうん', 'ふーん', 'ああ', 'あっ', 'えっ', 'おお', 'おっ', 'ほら', 'さあ', 'ねえ'],
  kanjiReadings: {
    呆れ: 'あきれ',
    仰: 'おっしゃ',
    洒落: 'しゃれ',
    凄: 'すご',
    頂: 'いただ',
    勿体: 'もったい',
    宜し: 'よろし',
    綺麗: 'きれい',
    美味し: 'おいし',
    上手: 'うま',
    嬉し: 'うれし',
    色々: 'いろいろ',
    沢山: 'たくさん',
    流石: 'さすが',
    奢: 'おご',
    多分: 'たぶん',
    要: 'い',
    皆: 'みんな',
    本当: 'ほんと',
  },
};

export const MART = { open: 0, close: 24 * 60, house: 'd1', reserve: 80, chance: 0.15, stock: 2 };

export const SNACKS = {
  banhngot: { icon: '🥐', name: 'Bánh ngọt', price: 15, energy: 8 },
  migoi: { icon: '🍜', name: 'Mì ly', price: 22, energy: 12 },
  comnam: { icon: '🍙', name: 'Cơm nắm', price: 32, energy: 18, uses: { produce: 10, protein: 7 } },
};

const totalOf = (foods, field) => Object.values(foods).reduce((sum, food) => sum + food[field], 0);

export const MEAL_ENERGY_PRICE = totalOf(FOODS, 'price') / totalOf(FOODS, 'energy');

export const PRODUCE_MEAL = { perDay: 20, energy: { tomato: 2, corn: 5, sweetPotato: 5, watermelon: 8 } };

export const ENERGY_PRICE = Object.values(SNACKS).reduce((sum, snack) => sum + snack.price / snack.energy, 0) / Object.keys(SNACKS).length;

export const VENDOR = {
  open: 21 * 60,
  close: 60,
  pause: [5, 9],
  hold: 8,
  reach: 2.4,
  chat: 1.3,
  lure: 18,
  roamPause: [8, 18],
  foods: {
    cheden: { icon: '🍧', name: 'Chè đậu đen', price: 8, energy: 10, uses: { produce: 4 } },
    banhgio: { icon: '🥟', name: 'Bánh giò', price: 15, energy: 20, uses: { produce: 3, protein: 5 } },
    xoixeo: { icon: '🍙', name: 'Xôi xéo', price: 18, energy: 25, uses: { produce: 6, protein: 4 } },
    phoganh: { icon: '🍜', name: 'Phở gánh', price: 30, energy: 45, uses: { produce: 6, protein: 10 } },
  },
};

export const GATES = { west: -188, east: 188 };

export const GUARD = {
  stride: 20,
  gateInset: 3,
  pause: 4,
  lag: 1.4,
  gap: 1.3,
  callChance: 0.5,
};

export const PRAYER = { energy: 10 };

export const FIREFLY = {
  density: 0.004,
  catchRadius: 0.9,
  respawn: [25, 60],
  lampMin: 3,
  lampMinutesPerFly: 60,
  villagerKeep: 6,
  villagerSwat: 8,
};

export const ECONOMY = {
  vat: 0.1,
  wages: { guard: 12, chief: 15, mayor: 20, host: 10 },
  tuitionShare: { examiner: 0.05, classroom: 0.1 },
  fundSeed: 5000,
  living: 12,
  pollTax: 2,
  guardFee: 5,
  houseTax: 0.0001,
  buyback: 0.8,
  thrift: 0.6,
  incomeTax: 0.2,
  offline: { sampleDays: 3, minSample: 120 },
};

export const TRADE = {
  buyTiers: [
    [1, 0.5],
    [0.8, 0.6],
    [0.6, 0.7],
    [0.4, 0.8],
    [0.2, 0.9],
    [0, 1],
  ],
  exportRate: 0.6,
  importRate: 0.6,
  cap: { produce: 300, fish: 200, game: 40 },
  opening: { produce: 60, fish: 40, game: 8 },
  pantry: {
    cook: { produce: 150, protein: 200 },
    vendor: { produce: 80, protein: 80 },
    grocer: { produce: 60, protein: 40 },
  },
  stock: { seed: 30, fertilizer: 20, bait: 60, rod: 3, 'rod:reel': 2, 'rod:carbon': 1, snack: 20 },
  restockBelow: 0.5,
  capital: 400,
  buyerCapital: 1200,
  cashFloor: 0.25,
  richLift: 0.5,
  marketFee: 0.05,
  scarce: { protein: 1.5 },
  turnoverWeight: 0.3,
};

export const CERT_VIEW = { seconds: 20 * 60, holdSeconds: 30, quietSeconds: 60, eventLead: 5, intellectCap: 5, quizWeights: { grammar: 2 } };

export const TRAITS = {
  checkSeconds: 5 * 60,
  diligenceStart: [0.4, 0.8],
  diligence: [0.3, 0.97],
  skill: [0.3, 0.9],
  skillStart: [0.45, 0.55],
  skillDepth: 20,
  skillForget: 0.02,
  fullDayEffort: 120,
  taste: [0.75, 1.25],
  habitPull: 0.25,
  habitRate: 0.15,
  cautionStart: [0, 0.5],
  catchUp: 30,
  drift: {
    diligence: { up: { base: 0.02, study: 0.06, pass: 0.03 }, down: { base: 0.02, idle: 0.04, fail: 0.04, tired: 0.03, debt: 0.015 } },
    thrift: { up: { base: 0.03, debt: 0.12, tight: 0.06 }, down: { base: 0.03, flush: 0.1 } },
    comfort: { up: { base: 0.02, flush: 0.05, cozy: 0.06 }, down: { base: 0.04, debt: 0.1 } },
    caution: { up: { short: 0.3 }, down: { base: 0.06 } },
  },
  whim: { diligence: 0.02, thrift: 0.05, comfort: 0.05, caution: 0, taste: 0.08 },
  practiceGap: 2,
};

export const BORED = {
  act: { full: 120, halfLife: 6 * 60, cut: 0.3 },
  food: { full: 1, halfLife: 36 * 60, cut: 0.75 },
  lodge: { full: 1, halfLife: 24 * 60, cut: 0.5 },
  tier: { full: 1, halfLife: 48 * 60, cut: 0.5 },
  spirit: { full: 3, halfLife: 48 * 60, cut: 0.4 },
  boost: { full: 1, halfLife: 24 * 60, cut: 0.6 },
  pet: { full: 3, halfLife: 12 * 60, cut: 0.7 },
};

export const APPETITE = { least: 12, share: [0.05, 0.15] };

export const HUNGER = { lodge: 0.5, paid: 0.5, easyNights: 6, reach: 40, dusk: 2, duskHours: 1.5, cozyFrom: 0.7 };

export const INTELLECT_GOAL = { from: 0.5, early: 0.6, extra: 2 };

export const FLUENCY = { gain: 0.3, slip: 0.2, keep: 0.97, floor: 0.45 };

export const STIPEND = { share: 0.3, top: 3, minCerts: 20, maxEach: 50 };

export const BACKUP = { days: 10, maxEntries: 30 };

export const FATE = { sick: 0.02, sickEnergy: 15, medicine: 12 };

export const CENSUS = { days: 31, tiers: 3 };

export const ABSORB = {
  min: 0.3,
  max: 1,
  talent: [0.4, 0.9],
  start: [0.3, 0.95],
  rate: 0.1,
  catchUp: 30,
  study: 0.1,
  idle: 0.1,
  tired: 0.1,
  debt: 0.05,
  guess: 0.25,
  fade: 0.1,
  ceiling: 0.99,
  forget: 0.3,
  grasp: { certified: 1, studied: 0.95, weak: 0.85, seen: 0.35, new: 0 },
  think: { sure: 0.07, slow: 0.8, guess: [0.55, 1], jitter: [0.85, 1.15] },
};

export const ARENA = {
  decks: ['n2', 'kanjiN2', 'kanjiN3'],
  size: 16,
  matches: 8,
  stages: 8,
  schedule: [{ hours: [20, 21, 22] }],
  lead: 30,
  linger: 1,
  opening: 0.25,
  breather: 10,
  rush: 2,
  pause: 1.5,
  endPause: 4,
  live: { opening: 3.2, reveal: 1.3, strike: 1.9, closing: 2.2 },
  matchSeconds: 210,
  grace: 2,
  callMinutes: 1,
  fee: 2,
  draftCut: 0.3,
  hp: 130,
  hit: 18,
  bonus: [2, 8],
  speed: 0.4,
  seconds: 15,
  hardSeconds: 10,
  read: 4,
  turns: 10,
  tiers: { easy: 2, hard: 6 },
  combo: { step: 0.15, max: 3 },
  rage: { below: 0.3, boost: 1.5 },
  guard: 0.5,
  reward: { base: 1, perWin: 1, champion: 2 },
  damageReward: { per: 100, money: 1 },
  intellectPerWin: 1,
  intellectCap: 20,
  champions: 30,
  npc: { reserve: 10, eager: 0.15, rethink: 5, quicken: 0.25 },
  prep: { before: 120, minCards: 5 },
};

export const HERALD = { lead: 15, every: 3 };

export const TOWNHALL = {
  reserveDays: 5,
  spend: 0.45,
  arenaPrize: 1100,
  history: 14,
  questShare: 0.15,
};

const EVENING_SIGN_OPEN = 19 * 60 + 30;
const FIREWORKS_START = 23 * 60;
const EARLY_WAIT = 15;

export const FIREWORKS = {
  fee: 5,
  purse: 500,
  slots: [
    { start: FIREWORKS_START, signOpen: EVENING_SIGN_OPEN },
  ],
  night: FIREWORKS_START,
  dusk: 1.5,
  minutes: 15,
  gather: 5,
  earlyWait: EARLY_WAIT,
  presenceSeconds: 15,
  heraldLead: 15,
  deck: 'kanjiN2',
  aimSeconds: 5.5,
  wordSlack: 1.56,
  hostShare: 0.1,
  sky: { rise: 0.9, hang: 14, fade: 1.6, retire: 0.35, deal: 1.6, wait: [0.3, 1.6], pop: 0.6 },
  words: 240,
  decoys: 26,
  answerCopies: 2,
  prizes: [0.5, 0.3, 0.2],
  intellectPer: 5,
  intellectCap: 20,
  champions: 30,
  sample: 12,
};

export const LOTO = {
  deck: 'kanjiN3',
  clues: ['meaning'],
  fee: 5,
  purse: 300,
  signOpen: EVENING_SIGN_OPEN,
  start: 22 * 60 + 30,
  callSeconds: 12,
  rounds: 3,
  prizes: [0.6, 0.25, 0.15],
  places: 5,
  intellect: 10,
  pool: 40,
  size: 4,
  wordsPerKanji: 2,
  slip: 0.5,
  wrongCalls: 10,
  gather: 5,
  heraldLead: 15,
};

export const BOAR = {
  fee: 10,
  decks: ['goiN3', 'n2'],
  signOpen: EVENING_SIGN_OPEN,
  start: 23 * 60 + 30,
  minutes: 20,
  usualMinutes: 10,
  gather: 8,
  earlyWait: EARLY_WAIT,
  lateJoin: 6,
  heraldLead: 15,
  crew: 15,
  fitEnergy: 20,
  quitEnergy: 8,
  presenceSeconds: 15,
  purse: 400,
  consolation: 0.25,
  hope: 0.5,
  joy: 2.5,
  intellectPer: 10,
  intellectCap: 10,
  hpPerHead: 42,
  strength: { start: 1, won: 1.05, lost: 0.95 },
  thinkSeconds: 12,
  answerSeconds: 5,
  stones: [2, 4],
  throwSeconds: 6,
  throwGap: 0.35,
  stoneSeconds: 0.5,
  windupSeconds: 1.6,
  dazeSeconds: 3,
  shakeSeconds: 3,
  speed: 8,
  bodyReach: 1.1,
  laneHalf: 1.4,
  hitEnergy: 8,
  herd: 2,
  roam: { radius: 2.8, trot: 2.8, dash: 5, chase: 1.35, leg: [1, 2.6], rest: [0.7, 1.5], restChance: 0.45, flinch: 0.16, flinchGap: 0.7 },
  dodge: { base: 0.85, tired: 0.3, skill: 0.3, react: [0.25, 0.8], range: [0.2, 0.97] },
  wordPool: 6,
};

export const KEEPER_SHIFT = { arrive: 30, linger: 15 };

export const QUEST = {
  pull: 0.5,
  deckPull: 1,
  active: 3,
  minFit: 0.6,
  day: { count: 6, slots: 6 },
  week: {
    count: 3,
    slots: 3,
    weight: 6,
    paths: [
      { weight: 3, steps: ['learn', 'internal', 'exam'] },
      { weight: 2, steps: ['review', 'learn', 'internal'] },
      { weight: 2, steps: ['learn', 'review', 'speak'] },
      { weight: 1, steps: ['sit', 'review', 'exam'] },
      { weight: 2, steps: ['farm', 'fish', 'hunt'] },
    ],
  },
  kinds: {
    learn: { icon: '📖', mind: 'study', deck: true, mode: 'learn', weight: 3, day: [2, 5], week: [3, 5] },
    sit: { icon: '⏳', mind: 'study', deck: true, mode: 'learn', weight: 1, unit: 5, day: [10, 25], week: [15, 30] },
    review: { icon: '🔁', mind: 'study', deck: true, mode: 'review', weight: 2, day: [1, 2], week: [2, 3] },
    speak: { icon: '🎤', mind: 'study', deck: true, mode: 'speak', weight: 1, day: [1, 3], week: [3, 6] },
    internal: { icon: '🏫', mind: 'study', deck: true, fee: 'internalFee', weight: 2, day: [1, 1], week: [1, 2] },
    exam: { icon: '🎓', mind: 'study', deck: true, fee: 'examFee', weight: 1, day: [1, 1], week: [1, 2] },
    read: { icon: '📃', mind: 'study', deck: true, reading: true, weight: 2, day: [1, 2], week: [2, 4] },
    farm: { icon: '🌾', mind: 'farm', weight: 1, day: [6, 10], week: [8, 15] },
    fish: { icon: '🎣', mind: 'fish', weight: 1, day: [2, 4], week: [3, 5] },
    hunt: { icon: '🏹', mind: 'hunt', weight: 1, day: [1, 2], week: [1, 3] },
  },
};

export const LANTERN = {
  fee: 10,
  signOpen: 6 * 60,
  start: 20 * 60,
  end: 21 * 60 + 30,
  heraldLead: 10,
  remindEvery: 15,
  count: 10,
  stagger: 1.5,
  fall: 0.4,
  rise: 0.15,
  sky: 45,
  hover: 1.9,
  candidates: 30,
  bankGap: 1.5,
  reach: 3,
  lock: 20,
  extraTiles: 3,
  thinkSeconds: 8,
  readSeconds: 1,
  tapSeconds: 0.55,
  pickSeconds: 1.5,
  reward: { energy: 1, intellect: 1, maxIntellect: 20, money: 1 },
  prepare: 60,
};

export const BLESSING = {
  fee: 6,
  windows: [19.5, 20.5, 21.5].map((hour) => [hour * 60, hour * 60 + 15]),
  quizSeconds: 3,
  quizCloseMs: 500,
  remindBefore: 10,
  firstQuiz: 3,
  villagerStay: [5 * 60, 15 * 60],
  villagerAnswer: [2.4, 7.2],
  wrongCost: 0.5,
  answerLock: 2,
  lateMinutes: 5,
};

export const TRAINING = {
  fee: 3,
  minutes: 15,
  gap: 1,
  villagerAnswer: [7, 15],
  intellectTiers: [
    [0.9, 3],
    [0.8, 2],
    [0.7, 1],
  ],
  minAnswers: 20,
  dailyTries: 5,
  shortValue: 15,
};

export const RANKING = {
  hours: Array.from({ length: 24 }, (_, hour) => hour * 60),
};

export const BANK = {
  open: 7 * 60,
  close: 17 * 60,
  capital: 3000,
  reserve: 0.2,
  utilization: 0.3,
  deposit: { base: 0.006, min: 0.0015, max: 0.02, swing: 0.9 },
  loan: { spread: 0.007, min: 0.006, max: 0.045, swing: 1.2 },
  noise: 0.12,
  smoothing: 0.5,
  savingTerms: [
    { days: 0, bonus: 0 },
    { days: 3, bonus: 0.0015 },
    { days: 7, bonus: 0.004 },
    { days: 15, bonus: 0.008 },
  ],
  loanTerms: [
    { days: 3, bonus: -0.001 },
    { days: 7, bonus: 0 },
    { days: 15, bonus: 0.003 },
  ],
  overdue: 1.5,
  credit: { base: 200, perRepaid: 100, cap: 1500, house: 0.5, perCert: 2, certCap: 300 },
  minDeposit: 10,
  minLoan: 20,
  maxLoans: 3,
  maxTerms: 5,
  catchUpDays: 60,
  npc: { keepBase: 40, keepSpread: 60, broke: 15, merchantBroke: 0.25, need: 40, repayShare: 0.5, repayMin: 10, dueSoon: 1, maxLine: 3, urgentGap: 60, restGap: 8 * 60, farmMin: 10 },
};

export const ATM = {
  fee: 0,
  minWithdraw: 10,
  detour: 40,
  spots: [
    { id: 'school', name: 'Trường khảo thí', x: 6.6, z: 30.2 },
    { id: 'market', name: 'Phố cổ', x: 48.8, z: 28.8 },
    { id: 'fieldMart', name: 'Siêu thị cánh đồng', x: -156.9, z: 28.9 },
  ],
};

export const FLUORESCENT = 0xeef4ff;

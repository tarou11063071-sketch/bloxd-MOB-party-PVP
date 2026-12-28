// ============================================================
// MOB PARTNER PVP
// Bloxd.io World Code (F8 の index.js に全文を貼り付ける)
// 導入手順と構成は README.md 参照
// ============================================================

// ============================================================
// 1. 設定 (CFG)
// ============================================================
const CFG = {
  // 管理者のプレイヤー名 (例: ["name1", "name2"])。ワールド所有者は書かなくても管理者になる
  admins: [],

  save: { key: "mpp_data_v1", backupKey: "mpp_data_v1_bak", builtKey: "mpp_built_v1", rankKey: "mpp_rank_v1", meshKey: "mpp_mesh_v1", debounceMs: 1000 },
  start: { coins: 200, gems: 100, rating: 1000, weaponTier: 0, armorTier: 1 },

  // ---------- 座標 (origin = 各エリア床の中心。それ以外は origin からの相対座標) ----------
  // half: 1辺の半分。床は -half 〜 half-1
  areas: {
    lobby: {
      name: "ロビー", origin: [0, 80, 0], half: 16, top: 12,
      spawn: [0, 1, 11], look: [0, 0, -1],
      gacha: { single: [-5, 1, 0], event: [0, 1, 0], ten: [5, 1, 0], move: [0, 1, -8] },
      npcGear: { pos: [-10.5, 1, -4], yaw: Math.PI / 2 },
      npcEnchant: { pos: [-10.5, 1, 6.5], yaw: Math.PI / 2 },
      // 1位, 2位, 3位 の展示位置
      podium: [[11.5, 4, 0.5], [11.5, 3, -2.5], [11.5, 2, 3.5]],
      gates: [
        { mode: "ffa1", x: -12, color: "Red" },
        { mode: "ffa2", x: -4, color: "Orange" },
        { mode: "duel", x: 3, color: "Blue" },
        { mode: "solo", x: 11, color: "Lime" },
      ],
      gatePadZ: [-14, -12],
    },
    ffa1: {
      name: "自由乱闘 ソロ会場", origin: [100, 80, 0], half: 22, top: 14,
      entry: [0, 2, 0],
      spawns: [[-18, 1, -8], [18, 1, 8], [-18, 1, 8], [18, 1, -8], [-8, 1, -18], [8, 1, 18], [8, 1, -18], [-8, 1, 18]],
    },
    ffa2: {
      name: "自由乱闘 ダブル会場", origin: [-100, 80, 0], half: 26, top: 14,
      entry: [0, 2, 0],
      spawns: [[-22, 1, -9], [22, 1, 9], [-22, 1, 9], [22, 1, -9], [-9, 1, -22], [9, 1, 22], [9, 1, -22], [-9, 1, 22]],
    },
    duel: {
      name: "1vs1 会場", origin: [0, 80, 100], half: 14, top: 12,
      entry: [0, 5, -17],                 // 待機デッキ
      wait: [[-3, 5, -17], [3, 5, -17]],
      signs: [[-3, 6.2, -19.6], [3, 6.2, -19.6]],   // 1体戦 / 2体戦 の受付板
      red: [-11, 1, 0], blue: [11, 1, 0], // 赤コーナー / 青コーナー
    },
    solo: {
      name: "ソロ稼ぎ会場", origin: [0, 80, -100], half: 18, top: 12,
      entry: [0, 1, 0],
      mobSpawns: [[-14, 1, -6], [14, 1, 6], [-14, 1, 6], [14, 1, -6], [-6, 1, -14], [6, 1, 14], [6, 1, -14], [-6, 1, 14]],
    },
  },
  // 2部屋目以降の原点。1部屋目は上の areas。行を足す / 消すと部屋数が変わる (間隔は half x 2 + 20 以上あける)
  rooms: {
    ffa1: [[180, 80, 0], [260, 80, 0]],
    ffa2: [[-190, 80, 0], [-280, 80, 0]],
    duel: [[-70, 80, 100], [70, 80, 100], [-140, 80, 100], [140, 80, 100], [0, 80, 165], [-70, 80, 165], [70, 80, 165], [-140, 80, 165], [140, 80, 165]],
    solo: [[-70, 80, -100], [70, 80, -100], [-140, 80, -100], [140, 80, -100]],
  },
  areaMargin: 9,      // 現在地判定で外側に広げる幅
  voidDepth: 12,      // 床からこれだけ落ちたらロビーへ戻す

  // restTicks: 次のエリアへ移る前の待ち時間。短いと地形の読み込みが上限を超えて、本家に止められる
  // auto: 管理者が入ったとき、未建築の部屋があれば自動で全部建てる
  build: { auto: true, opsPerTick: 10, maxRect: [16, 8, 16], maxBlocks: 256, viewHeight: 15, stallTicks: 600, restTicks: 100, maxRestTicks: 600 },

  modes: {
    ffa1: { name: "自由乱闘 ソロ (1体)", area: "ffa1", party: 1 },
    ffa2: { name: "自由乱闘 ダブル (2体)", area: "ffa2", party: 2 },
    duel: { name: "1vs1 タイマン待機所", area: "duel", party: 1 },
    solo: { name: "一人用ソロ稼ぎ", area: "solo", party: 1 },
  },

  // ---------- 装備 ----------
  // dealMul / takeMul は最終ティアだけに付ける補正 (素材性能がダイヤと同等なため)
  weapons: [
    { name: "木の剣", item: "Wood Sword", cost: 0, dealMul: 1 },
    { name: "石の剣", item: "Stone Sword", cost: 300, dealMul: 1 },
    { name: "鉄の剣", item: "Iron Sword", cost: 900, dealMul: 1 },
    { name: "金の剣", item: "Gold Sword", cost: 2200, dealMul: 1 },
    { name: "ダイヤの剣", item: "Diamond Sword", cost: 5000, dealMul: 1 },
    { name: "ムーンストーンの剣", item: "Moonstone Sword", cost: 12000, dealMul: 1.1 },
  ],
  // Bloxd に Moonstone の防具は存在しないため、最終ティアは実在する Astral 一式を使う
  armors: [
    { name: "防具なし", set: null, cost: 0, takeMul: 1 },
    { name: "木の防具", set: "Wood", cost: 200, takeMul: 1 },
    { name: "鉄の防具", set: "Iron", cost: 1000, takeMul: 1 },
    { name: "金の防具", set: "Gold", cost: 2500, takeMul: 1 },
    { name: "ダイヤの防具", set: "Diamond", cost: 6000, takeMul: 1 },
    { name: "ムーンストーン級防具", set: "Astral", cost: 14000, takeMul: 0.9 },
  ],
  armorParts: [[46, "Helmet"], [47, "Chestplate"], [48, "Gauntlets"], [49, "Leggings"], [50, "Boots"]],
  slots: { weapon: 0, skill: [1, 2], order: 3, menu: 8 },
  menuItem: "Stick",       // 本は「本を開く」動作が優先されるため使えない
  // 出撃中だけ配るアイテム (右クリックしても本家の効果が出ない素材を使う)
  battleItems: { skill: ["Moonstone Fragment", "Diamond Fragment"], order: "Iron Fragment", back: "Wooden Key" },

  // ---------- エンチャント (費用 = cost x 次のレベル) ----------
  enchants: {
    weapon: [
      { name: "Damage", jp: "ダメージ", max: 5, cost: 300, desc: "攻撃力が上がる" },
      { name: "Critical Damage", jp: "クリティカル", max: 3, cost: 250, desc: "クリティカル時のダメージが上がる" },
      { name: "Attack Speed", jp: "攻撃速度", max: 3, cost: 350, desc: "攻撃の間隔が短くなる" },
      { name: "Horizontal Knockback", jp: "ノックバック", max: 3, cost: 250, desc: "相手を遠くへ飛ばす" },
      { name: "Vertical Knockback", jp: "打ち上げ", max: 2, cost: 250, desc: "相手を上へ飛ばす" },
    ],
    armor: [
      { name: "Protection", jp: "防護", max: 3, cost: 400, desc: "受けるダメージが減る" },
      { name: "Health", jp: "体力", max: 3, cost: 350, desc: "最大体力が増える" },
      { name: "Health Regen", jp: "体力再生", max: 3, cost: 350, desc: "体力の自然回復が速くなる" },
      { name: "Knockback Resist", jp: "ふんばり", max: 3, cost: 250, desc: "ノックバックを受けにくくなる" },
    ],
  },
  // 本家のエンチャント台で使う Aura。戦闘報酬のコイン1枚につき auraPerCoin 入る (100で1レベル)
  table: { maxAuraLevel: 100, auraPerCoin: 8 },

  // ---------- ガチャ ----------
  gacha: {
    cost1: 100, cost10: 900, gemCost1: 100, gemCost10: 900,
    pityEpic: 30, pityLegendary: 100, cooldownMs: 700,
    moveShare: 0.2,           // 普通のガチャ1回が、モブの代わりに技になる割合 (最初の1体を引くまでは必ずモブ)
    // 技ガチャ: 10連だけ。pity 回以内に Epic 以上が出る
    move: { cost10: 100, pity: 10 },
    maxShowMeshes: 44,        // 演出用メッシュの合計上限 (超えた分は粒子だけになる)
    // イベントガチャ: periodMs ごとに list が順番に入れ替わる (1日 = 日本時間の朝9時)
    event: {
      cost1: 150, cost10: 1350, gemCost1: 150, gemCost10: 1350,
      periodMs: 86400000, pickupShare: 0.75, pity: 80,
      rates: { common: 48, rare: 28, epic: 16, legendary: 7, mythic: 1 },
      list: [      // pickup の先頭が目玉。pity 回で確定する
        { name: "氷結フェス", color: "#7fe0ff", rgb: [90, 200, 255], pickup: ["frostgolem", "frostzombie"] },
        { name: "灼熱フェス", color: "#ff8a3c", rgb: [255, 110, 40], pickup: ["magmagolem", "bear"] },
        { name: "大地フェス", color: "#7dff8a", rgb: [70, 190, 90], pickup: ["cavegolem", "gorilla"] },
      ],
    },
    rarities: {
      common: { name: "Common", rate: 55, color: "#c8c8c8", rgb: [200, 200, 200], order: 0, shards: [3, 5, 8, 12] },
      rare: { name: "Rare", rate: 28, color: "#4aa3ff", rgb: [74, 163, 255], order: 1, shards: [2, 4, 6, 10] },
      epic: { name: "Epic", rate: 12, color: "#b05cff", rgb: [176, 92, 255], order: 2, shards: [2, 3, 4, 6] },
      legendary: { name: "Legendary", rate: 4.5, color: "#ffb020", rgb: [255, 176, 32], order: 3, shards: [1, 2, 3, 4] },
      mythic: { name: "Mythic", rate: 0.5, color: "#ffd700", rgb: [255, 215, 0], order: 4, shards: [1, 1, 2, 2] },
    },
  },

  // ---------- モブ (type は api.attemptSpawnMob に渡す実在名) ----------
  // base は Lv1 / 星1 の性能 (atk 物理攻撃, spa 特殊攻撃)。spd は移動速度倍率。view は育成メニューに立つときの大きさの倍率。kind と desc は図鑑の説明
  mobs: {
    pig: { name: "ブタ", type: "Pig", rarity: "common", base: { hp: 75, atk: 5, spa: 6, def: 5, spd: 1 }, view: 1.1, kind: "バランス型", desc: "のんびり屋で育てやすい最初の相棒" },
    sheep: { name: "ヒツジ", type: "Sheep", rarity: "common", base: { hp: 70, atk: 5, spa: 8, def: 8, spd: 1 }, view: 1, kind: "防御型", desc: "ふかふかの毛で攻撃をやわらげる" },
    cow: { name: "ウシ", type: "Cow", rarity: "common", base: { hp: 95, atk: 5, spa: 5, def: 8, spd: 0.95 }, view: 0.9, kind: "体力型", desc: "コモンで一番の体力。盾役に向く" },
    wildcat: { name: "ヤマネコ", type: "Wildcat", rarity: "common", base: { hp: 70, atk: 7, spa: 5, def: 4, spd: 1.12 }, view: 1.2, kind: "速攻型", desc: "打たれ弱いが身軽で攻撃が鋭い" },
    wolf: { name: "オオカミ", type: "Wolf", rarity: "rare", base: { hp: 95, atk: 8, spa: 6, def: 6, spd: 1.15 }, view: 1.1, kind: "速攻型", desc: "全モブで一番足が速い狩人" },
    zombie: { name: "ドラウグゾンビ", type: "Draugr Zombie", rarity: "rare", base: { hp: 120, atk: 8, spa: 5, def: 8, spd: 0.95 }, view: 0.75, kind: "体力型", desc: "倒れにくく前線で長く粘る" },
    skeleton: { name: "ドラウグスケルトン", type: "Draugr Skeleton", rarity: "rare", base: { hp: 90, atk: 10, spa: 10, def: 4, spd: 1 }, view: 0.75, kind: "遠距離型", desc: "離れた所から矢のように攻める" },
    gorilla: { name: "ゴリラ", type: "Gorilla", rarity: "epic", base: { hp: 150, atk: 11, spa: 7, def: 10, spd: 1.05 }, view: 0.7, kind: "攻撃型", desc: "力が強く足もそこそこ速い" },
    bear: { name: "クマ", type: "Bear", rarity: "epic", base: { hp: 155, atk: 12, spa: 8, def: 10, spd: 1 }, view: 0.75, kind: "攻撃型", desc: "体力と攻撃を両立した森の王者" },
    frostzombie: { name: "フロストゾンビ", type: "Frost Zombie", rarity: "epic", base: { hp: 145, atk: 10, spa: 13, def: 13, spd: 0.98 }, view: 0.75, kind: "防御型", desc: "氷の体でエピック一の守りを誇る" },
    cavegolem: { name: "ケイブゴーレム", type: "Cave Golem", rarity: "legendary", base: { hp: 190, atk: 13, spa: 9, def: 18, spd: 0.95 }, view: 0.5, kind: "防御型", desc: "岩の体で強敵の攻撃を受け止める" },
    magmagolem: { name: "マグマゴーレム", type: "Magma Golem", rarity: "legendary", base: { hp: 175, atk: 16, spa: 16, def: 14, spd: 0.97 }, view: 0.5, kind: "攻撃型", desc: "レジェンド一の火力で焼き尽くす" },
    frostgolem: { name: "フロストゴーレム", type: "Frost Golem", rarity: "mythic", base: { hp: 210, atk: 17, spa: 18, def: 20, spd: 1 }, view: 0.5, kind: "万能型", desc: "体力も攻撃も守りも最高クラス" },
  },

  // ---------- 育成 ----------
  growth: {
    maxLv: 100, startPoints: 5, pointsPerLv: 3, maxStars: 5,
    minPoint: -40,           // 基礎値を削ってほかの能力に回せる量 (1つの能力につき40ポイント分まで)
    perLv: { hp: 0.01, atk: 0.008, spa: 0.008, def: 0.01, spd: 0.001 },          // 1Lvごとの伸び
    perPoint: { hp: 0.005, atk: 0.004, spa: 0.004, def: 0.006, spd: 0.002 }, // 1ポイントごとの伸び
    starMul: [1, 1.08, 1.17, 1.27, 1.4],
    spdCap: 1.8,
    barMax: { hp: 900, atk: 80, spa: 80, def: 100, spd: 1.8 },            // 3Dバーが満タンになる値
  },
  // 特性: Mul は getMobStats() に反映。ownerSpeed / lifesteal / regenPerSec は戦闘中に参照する
  traits: {
    brave: { name: "もえるとうし", desc: "物攻、特攻、必殺技+15%", atkMul: 1.15, spaMul: 1.15, skillMul: 1.15 },
    ironwall: { name: "がんこなからだ", desc: "受けるダメージ-20%", takenMul: 0.8 },
    swift: { name: "かぜのあしどり", desc: "主人と相棒が加速", spdMul: 1.15, ownerSpeed: 1 },
    vampire: { name: "いのちすい", desc: "攻撃命中で主人を回復", lifesteal: 0.1 },
    regen: { name: "わきでるちから", desc: "主人と相棒が自動回復", regenPerSec: 0.01 },
    spirit: { name: "ひらめきごころ", desc: "技と必殺技の待ち時間-20%", cdMul: 0.8 },
    guts: { name: "ピンチのいじ", desc: "HP3分の1以下で相棒の攻撃1.5倍", pinchMul: 1.5 },
  },
  // 必殺技: ダメージ = (power + 相棒の攻撃力 x scale) x 必殺技威力
  skills: {
    shockwave: { name: "衝撃波", rarity: "common", desc: "周囲にダメージと吹き飛ばし", cdMs: 14000, radius: 6, power: 10, scale: 1, push: 10 },
    freeze: { name: "凍結波", rarity: "epic", spec: true, desc: "周囲にダメージと強スロー", cdMs: 16000, radius: 6, power: 6, scale: 0.6, durationMs: 2500, level: 3 },
    heal: { name: "ヒールパルス", rarity: "common", desc: "主人と相棒を回復", cdMs: 18000, healFrac: 0.3 },
    speed: { name: "スピードブースト", rarity: "rare", desc: "主人の速度とジャンプ強化", cdMs: 16000, durationMs: 4000, level: 2 },
    thunder: { name: "サンダーボルト", rarity: "legendary", spec: true, only: true, desc: "視線の先に落雷", cdMs: 15000, range: 12, radius: 2.5, power: 18, scale: 1.6 },
    poison: { name: "ポイズンミスト", rarity: "rare", spec: true, desc: "周囲に継続ダメージ", cdMs: 17000, radius: 6, durationMs: 5000, power: 3, scale: 0.3 },
    power: { name: "パワーチャージ", rarity: "epic", only: true, desc: "主人の攻撃力を強化", cdMs: 20000, durationMs: 5000, level: 2 },
  },

  // 技: 1体につき3つまで付けられ、相棒が自動で使う。一覧は MOVE_TABLE。普通のガチャでも出る。only: true は技ガチャだけで出る (必殺技も同じ)
  // pow = レア度ごとの威力 (範囲や追加効果がある技は少し下がる)。技Lvが1上がるごとに威力と効果が levelMul ずつ増える
  // pvpMax = 1回の技が人に与える合計ダメージの上限。weakMul / softMul = 攻撃 / 防御を下げられたときの倍率
  moveRule: {
    slots: 3, maxLv: 5, levelMul: 0.08, gapMs: 2500, pvpMax: 30, starter: ["push", "rush", "song", "shockwave", "heal"], refund: 5,
    pow: { common: 0.62, rare: 0.82, epic: 1.05, legendary: 1.4, mythic: 1.8 },
    cdMs: { common: 7000, rare: 8500, epic: 10500, legendary: 12500, mythic: 14000 },
    upMs: 6000, weakMul: 0.75, softMul: 1.25,
  },
  moves: {},
  // 技の演出。maxMeshes = 同時に出すブロックの数 (全体), perPlayer = 1人分, maxTotal = 看板やメニューも含めたメッシュがこれ以上なら粒子だけにする
  fx: {
    maxMeshes: 170, perPlayer: 84, maxTotal: 350, madePerTick: 40, maxParts: 700,      // 同時に出す部品の上限 (全体 / 1人 / ほかのメッシュも含めた合計)
    tilt: true,      // 部品を傾けて描く。実機で部品がばらばらに見えるときは false にする
    words: true,     // 当たったときの「ドゴォン」などの文字
    shake: 1,        // 画面のゆれの強さ。0 でゆれない
  },

  // ---------- 戦闘 ----------
  battle: {
    aiEveryTicks: 4,          // 相棒と敵の思考間隔
    seek: 12,                 // 主人からこの範囲の敵を狙う
    orderRange: 24,           // 指示モード: 狙える距離と、待機させたまま離れられる距離
    followDist: 10, warpDist: 14,   // これ以上離れたら主人のもとへ戻る / ワープする
    attackMs: 1200, reach: 2.8, runSpeed: 5.2,
    rangedReach: { "Draugr Skeleton": 9, "Frost Skeleton": 9 },
    downMs: 15000,            // 倒れた相棒の再召喚まで
    respawnSecs: 3, protectMs: 2500,
    focusMs: 5000,            // 主人が殴った / 殴られた相手を優先する時間
    creditMs: 8000,           // 落下などの死亡を、直前に攻撃した人の撃破とみなす時間
    pvpCap: 18, pvpHalf: 30,  // 対人ダメージ = pvpCap x ATK / (ATK + pvpHalf)。育成差で一撃にならないための頭打ち
    pveMul: 1.6,              // モブに対する相棒の攻撃倍率
    maxUnits: 100,            // 召喚中モブの総数の上限 (敵モブだけがこの制限で待たされる)
  },
  // xp は編成中の相棒に入る経験値
  ffa: {
    roomMax: 8,               // 1部屋の定員
    ffa1: { coins: 35, gems: 10, xp: 40 },
    ffa2: { coins: 45, gems: 12, xp: 50 },
    bountyFrom: 3, bountyPerStreak: 20, bountyMax: 200,
  },
  duel: {
    countMs: 3000, limitMs: 120000, resultMs: 3500, minRating: 800,
    win: { rating: 25, coins: 80, gems: 25, xp: 60 },
    lose: { rating: -15, coins: 15, gems: 0, xp: 20 },
  },
  solo: {
    maxAlive: 5, spawnMs: 700, restMs: 4000, bossEvery: 5, dropGemRate: 0.4,
    foes: [
      { type: "Draugr Zombie", name: "ドラウグゾンビ", from: 1, hp: 60, atk: 6, spd: 0.8 },
      { type: "Wolf", name: "はぐれオオカミ", from: 2, hp: 50, atk: 6, spd: 1.05 },
      { type: "Draugr Skeleton", name: "ドラウグスケルトン", from: 3, hp: 45, atk: 6, spd: 0.8 },
      { type: "Frost Zombie", name: "フロストゾンビ", from: 5, hp: 90, atk: 8, spd: 0.8 },
      { type: "Frost Skeleton", name: "フロストスケルトン", from: 7, hp: 70, atk: 8, spd: 0.8 },
      { type: "Bear", name: "荒ぶるクマ", from: 9, hp: 140, atk: 11, spd: 0.95 },
      { type: "Cave Golem", name: "ケイブゴーレム", from: 12, hp: 200, atk: 13, spd: 0.75 },
    ],
    bosses: [
      { type: "Draugr Knight", name: "ドラウグナイト" },
      { type: "Magma Golem", name: "マグマゴーレム" },
      { type: "Frost Golem", name: "フロストゴーレム" },
      { type: "Draugr Reaver", name: "ドラウグリーヴァー" },
    ],
    boss: { hp: 320, atk: 12, spd: 0.8, scale: 1.6, slamMs: 7000, slamRadius: 5 },
    hpPerWave: 0.12, atkPerWave: 0.06,
  },
  podiumColors: [
    { css: "#ffd700", rgb: [255, 205, 40] }, { css: "#d8dee8", rgb: [205, 212, 224] }, { css: "#d99a5b", rgb: [205, 127, 62] },
  ],

  // ---------- 3Dメニュー ----------
  // メッシュ総数の上限は400。固定設置物とカプセルの分を残し、メニュー全体は meshBudget まで
  // modelRight, modelNear: 本物のモブが立つ位置 (パネル中央からの右方向と手前方向)
  // tagUp: 名札の文字はメッシュの下端からこの高さに出る。charW: 文字1pxあたりの全角の幅。どちらも実機の画面から測った値
  menu: { dist: 3.2, centerY: 1.72, width: 4.9, height: 3.1, meshBudget: 228, jobsPerTick: 12, closeDist: 6, mobsPerPage: 6, tagUp: 0.55, charW: 0.0043, modelRight: -1.12, modelNear: 0.85 },
};

// 部屋を複製する。キーは "ffa1" (1部屋目), "ffa1-2", "ffa1-3" ... で、中身は1部屋目と同じ
const ROOMS = {};         // 種類 -> 部屋のキーの一覧
for (const kind of Object.keys(CFG.areas)) {
  const base = CFG.areas[kind];
  base.kind = kind;
  base.room = 1;
  ROOMS[kind] = [kind].concat((CFG.rooms[kind] || []).map(function (origin, i) {
    const key = kind + "-" + (i + 2);
    CFG.areas[key] = Object.assign({}, base, { origin: origin, room: i + 2, name: base.name + " ルーム" + (i + 2) });
    return key;
  }));
  if (ROOMS[kind].length > 1) base.name += " ルーム1";
}

// ============================================================
// 1-2. 技の一覧 (200種)
// ============================================================
// 1行 = 名前キー | 技名 | 種類 | レア度 | 属性 | モブの動き | 演出の形 | 数値
//   種類: p 物理 / s 特殊 / h サポート / d 妨害
//   レア度: c Common / r Rare / e Epic / l Legendary / m Mythic。大文字は技ガチャだけで出る
//   モブの動きは ACTS。演出の形は「動き*物の絵」で、SHAPES の動きと ART_TEXT の絵を組み合わせる。+ でつなぐと重なる
//   数値: n 回数, rg 届く距離, r 範囲の半径, s 大きさ, me 主人のまわりに出す, w 当たったときに出る文字
//         push とばす, lift 打ち上げ, pull 引きよせ, burn 継続ダメージの秒数, drain 吸収の割合
//         slow 遅くする / stun 動きを止める / weak 攻撃を下げる / soft 防御を下げる / blind 目をくらます / seal 技を封じる (ミリ秒)
//         atk 物攻 / spa 特攻 / spd 速さ の倍率, def 受けるダメージの倍率, ms 強化の長さ, jump ジャンプ強化
//         heal 回復の割合, hot 1秒ごとの回復 (回数,割合), shield 盾の量, cdr 必殺技の待ちを減らす, revive 復帰を早める, clean 弱体を消す
const MOVE_TABLE = `
push|どすこいアタック|p|c|normal|lunge|thrust*palm|push:9 w:ドスコイッ
rush|れんだひっかき|p|c|normal|lunge|claw|n:3 w:ガリガリッ
kick|ぴょんぴょんキック|p|c|wind|hop|kick*boot|n:2 w:ゲシッ
tail|しっぽビンタ|p|c|normal|spin|whirl*tail|r:3 w:ベチンッ
peck|つんつんラッシュ|p|c|wind|shake|thrust*bird|n:4 w:ツンツンッ
bonk|ずつきドリル|p|c|rock|charge|thrust*tough+drill|n:2 w:ギュルルッ
hip|ヒップドロップン|p|c|earth|leap|smash*rear|r:3 w:ドッシン
rock|ころころロック|p|c|rock|squash|rollby*boulder|rg:9 w:ゴロゴロッ
bite|ガブリンチョ|p|c|dark|hop|bite*jaw|w:ガブッ
chop|てのひらチョップ|p|c|normal|stand|swing*hand|w:ビシッ
mudk|どろんこシュート|p|c|earth|back|hold*boot+toss*clod+splat|rg:8 slow:2000 w:ベチャッ
roll|くるくるアタック|p|c|wind|charge|blades|n:2 w:クルクルッ
slap|おうふくパッチン|p|c|normal|dance|swat*palm|n:4 w:バチンッ
stick|こえだスイング|p|c|grass|stand|swing*branch|w:バキッ
nail|つめとぎスラッシュ|p|c|metal|back|swat*talon+claw|n:2 w:シャキンッ
bump|おなかバウンド|p|c|normal|squash|thrust*belly|push:12 w:ボヨーン
mole|もぐもぐアッパー|p|c|earth|dive|rise*mole|lift:9 w:モグゥッ
poke|ちくちくつつき|p|c|poison|hop|thrust*needle|n:3 burn:2 w:チクチクッ
burn|メラメラパンチ|p|r|fire|lunge|thrust*fist+blaze|burn:3 w:ボワァッ
dash|いなずまとっしん|p|R|thunder|blink|image+bolttrail|rg:10 w:バチィッ
fang|すいとりキバ|p|R|dark|lunge|bite*jaw+suck|drain:1 w:チュゥゥッ
knuck|れんぞくゲンコツ|p|r|rock|roar|pound*knuckle|n:3 w:ゴツンッ
icec|コチコチクロー|p|r|ice|leap|claw+freeze|slow:2000 w:カチーン
wing|つばさのわざぐるま|p|r|wind|twirl|wheel*wing|rg:6 w:バサァッ
spear|つららスピア|p|r|ice|stand|thrust*lance+freeze|rg:6 slow:2000 w:グサッ
iron|てっかいタックル|p|r|metal|charge|thrust*ingot|push:10 w:ガキィン
vinew|しなるツタムチ|p|r|grass|shake|whip|n:2 rg:5 w:ビシィッ
venf|じわじわファング|p|r|poison|blink|bite*fangs+splat|burn:3 w:ジワァッ
volt|ビリビリアッパー|p|r|thunder|squash|rise*knuckle+sparks|stun:600 w:ビリビリッ
ftail|ひだねテール|p|r|fire|twirl|whirl*ftail+blaze|r:3.2 burn:2 w:ボォォッ
clamp|はさみプレス|p|r|metal|stand|snip*shear|w:ジャキン
sew|かげぬいスラッシュ|p|r|dark|blink|stitch+slash|soft:4000 w:チクチクッ
wheel|ころがりだいしゃりん|p|r|earth|charge|rollby*wheel|r:3 w:グルングルン
horn|つきあげホーン|p|r|light|charge|rise*horn|lift:8 w:ズドーン
sandk|すなけむりキック|p|r|earth|hop|kick*boot+cloud|blind:1500 w:モワァッ
iball|てっきゅうまわし|p|r|metal|spin|whirl*ironball|r:3.5 w:ブォンッ
paw|はがねのまえあし|p|r|metal|roar|pound*paw|weak:4000 w:ドスンッ
leafb|このはまいスラッシュ|p|r|grass|dance|slash+swirl*leaf|n:3 w:ズバッ
stomp|ドッスンスタンプ|p|e|earth|leap|pound*foot+quake|r:4.5 push:7 w:ドッスン
yuki|ゆきだるまダイブ|p|e|ice|leap|smash*snowman|r:3 slow:2500 w:ボフッ
mpunch|りゅうせいパンチ|p|e|star|float|plunge*fist|r:3 n:2 w:ズガーン
fullm|まんげつスラッシュ|p|e|light|float|backdrop*moon+crescent|n:2 rg:6 w:スパァン
crack|じわれスタンプ|p|e|earth|stomp|fissure|rg:7 r:3 stun:700 w:バキバキッ
swallow|ひかりのつばめ|p|E|light|charge|fly*swallow|n:3 w:シュバッ
drake|あばれりゅうのキバ|p|e|fire|roar|chomp+blaze|n:2 burn:3 w:ガブゥッ
screw|ねじれドリルタックル|p|e|metal|twirl|drill|n:4 soft:4000 s:1.5 w:ギュイーン
mantis|カマキリダンス|p|e|grass|dance|swat*sickle|n:4 w:シャシャッ
mallet|おもみのハンマー|p|e|metal|roar|swing*hammer|stun:800 w:ドゴォン
bunsin|ぶんしんラッシュ|p|E|dark|blink|clones*ninja|n:6 w:シュババッ
cyclk|たつまきキック|p|e|wind|twirl|tornado+kick*boot|r:3.5 lift:8 n:3 w:ゴォォッ
scorp|さそりのひとさし|p|e|poison|back|sting|burn:4 w:ブスッ
icem|こおりのおおつち|p|e|ice|stand|swing*hammer+freeze|slow:2500 w:カチコーン
spirit|きあいのずつき|p|e|heart|roar|thrust*tough+blaze|atk:1.2 ms:4000 w:ゴチーン
earthq|おおじしんダイブ|p|l|rock|leap|quake+fissure|r:5 lift:9 w:ゴゴゴゴ
phoenix|ふしちょうタックル|p|l|fire|charge|fly*phoenix+blaze|r:3 burn:4 w:ゴワァァッ
senbon|せんぼんクロー|p|l|thunder|blink|claw+flurry|n:6 w:ズバババ
moonh|つきおとしハンマー|p|l|dark|float|swing*moonmallet+quake|r:3.5 soft:4000 w:ドゴォン
raiko|らいこうざんまい|p|l|thunder|blink|slash+thunder|n:3 stun:600 w:ピシャァン
swordd|けんのまいおどり|p|l|metal|dance|whirl*sword|r:4 n:4 w:ザンザンッ
anchor|いかりのおおなわ|p|l|water|spin|whirl*anchor|r:4 pull:8 w:ブォォン
cometk|ほうきぼしキック|p|l|star|leap|plunge*boot|r:3.5 push:11 w:ドカーン
giga|ギガントブレイク|p|m|rock|leap|pound*knuckle+quake|s:1.6 push:14 w:ドガァァン
ragna|しゅうまつのキバ|p|m|dark|float|bite*doomjaw+vortex|n:3 r:4 drain:.5 s:1.5 w:ガブォォッ
tenchi|てんちむそうけん|p|m|light|twirl|flurry+swing*sword|n:7 s:1.3 w:ズバァァン
gaia|だいちのいかり|p|m|earth|stomp|quake+rise*volcano|r:6 n:3 lift:9 stun:800 w:ドッカーン
mud|べちゃどろボール|s|c|earth|hop|toss*clod+splat|slow:2000 w:ベチャッ
ember|ひのこパラパラ|s|c|fire|shake|toss*flame|n:4 burn:2 w:パラパラッ
spray|しぶきシャワー|s|c|water|squash|pour*shower|w:シャァァッ
leafs|はっぱのつぶて|s|c|grass|spin|toss*leaf|n:3 w:ピシピシッ
foam|あわあわポップ|s|c|water|hop|bubbles|n:4 slow:1500 w:ポポポンッ
zap|パチパチボール|s|c|thunder|shake|orb+sparks|w:パチパチッ
gust|そよかぜカッター|s|c|wind|stand|crescent|w:ヒュッ
snow|ゆきだまほうり|s|c|ice|back|toss*snowball|slow:2000 w:ボフッ
ray|ちいさなひかり|s|c|light|stand|hold*torch+beam|w:ピカッ
note|おんぷアタック|s|c|sound|dance|toss*note|n:3 w:ポロロン
pebble|いしころのあめ|s|c|rock|stomp|rain|r:2.5 w:コツコツッ
gas|もくもくブレス|s|c|poison|stand|breath+cloud|burn:2 w:モクモクッ
petal|はなびらひらり|s|c|flower|twirl|toss*petal|n:5 w:ヒラヒラッ
puff|かぜのわっか|s|c|wind|hop|rings|push:8 w:ボワンッ
dust|すなぼこりスピン|s|c|earth|spin|tornado|blind:1200 w:ザザァッ
starb|ほしくずショット|s|c|star|hop|toss*star|n:3 w:キラキラッ
shade|かげのつぶ|s|c|dark|float|toss*shadow|n:4 w:ズズッ
scrap|てつくずシュート|s|c|metal|back|toss*gear|n:3 s:1.3 w:ガシャンッ
flame|ごうごうブレス|s|r|fire|roar|breath+blaze|n:3 burn:3 w:ゴォォォッ
swirl|うずしおリング|s|r|water|spin|vortex|pull:7 w:グルグルッ
bolt|ジグザグサンダー|s|r|thunder|stand|zig|stun:600 w:ジグザグッ
icew|こおりのさざなみ|s|r|ice|stomp|wave+freeze|r:3 slow:2000 w:パキパキッ
acorn|どんぐりれんしゃ|s|r|grass|stand|toss*acorn|n:6 w:コココンッ
psi|ゆらゆらねんぱ|s|r|cosmic|float|spiralshot*spiral|n:2 weak:4000 w:ユラァッ
flash|ピカピカフラッシュ|s|r|light|roar|hold*sparkle+nova|r:4 blind:1800 w:ピカーッ
spike|いわのトゲばしら|s|r|rock|stomp|row*spike|lift:7 w:ザクザクッ
vrain|どくのしずくあめ|s|r|poison|dance|pour*ecloud|r:3 burn:3 w:ジュワァッ
echo|こだまのさけび|s|r|sound|roar|hold*megaphone+rings|r:3 weak:3000 w:ワァァァッ
gale|つむじまきまき|s|r|wind|twirl|tornado|r:3 lift:8 w:ビュォォッ
kage|かげのてっぽう|s|r|dark|back|hold*gun+bullet|soft:4000 w:バキュン
magma|ようがんボール|s|r|fire|back|toss*lavaball+blaze|r:2.5 burn:2 w:ドロォッ
kira|きらきらフリーズ|s|r|ice|twirl|breath+swirl*flake|slow:2000 w:キラキラッ
laser|まっすぐレーザー|s|r|metal|back|beam|soft:3000 w:ビィィッ
sakura|さくらのうず|s|r|flower|dance|tornado+swirl*petal|drain:.5 w:フワァッ
coin|キラキラコインなげ|s|r|star|hop|toss*coin|n:5 w:チャリーン
surf|おおなみすべり|s|r|water|charge|ride*board+wave|r:3 push:9 rg:9 w:ザブーン
mine|ひかりのじらい|s|r|light|hop|mines|n:4 r:3 w:ボンボンッ
frost|カチコチブレス|s|E|ice|float|breath+freeze|r:3.5 slow:2500 w:カチコチッ
tribeam|さんれんビーム|s|e|thunder|float|beam|n:3 w:ビビビッ
tower|ひばしらタワー|s|e|fire|roar|pillar+blaze|r:3 burn:3 w:ボォォッ
blizz|ふぶきのおどり|s|e|ice|float|tornado+swirl*flake|r:3.5 slow:2500 w:ビュォォッ
juji|じゅうじサンダー|s|e|thunder|stomp|cross|r:3.5 stun:700 w:ピシャッ
nagi|よこなぎレーザー|s|E|light|twirl|scan|r:4.5 w:ビィィィッ
wserp|みずへびのうねり|s|e|water|twirl|serpent*shead|n:2 w:ザバァッ
bloom|まんかいフラワー|s|e|flower|float|bloom|r:3 drain:.6 w:パァッ
srain|つるぎのあめ|s|E|metal|float|drop*sword|n:5 w:グサグサッ
hole|ちいさなブラックホール|s|E|cosmic|float|hole|r:4 pull:9 w:ズォォッ
chain|でんきのくさり|s|e|thunder|shake|chain|r:5 w:ビリリリッ
moth|やみのアゲハ|s|e|dark|dance|flutter*bwing|soft:4000 w:ヒラヒラッ
jail|こおりのばくはつ|s|e|ice|squash|prison|stun:800 w:ガシャーン
crescb|みかづきカッター|s|e|light|dance|crescent|n:2 w:スパッ
fsqual|ひのやスコール|s|e|fire|back|drop*arrow|n:8 r:3 burn:2 w:ヒュンヒュン
planet|わくせいスピン|s|e|cosmic|spin|orbital*planet|n:3 w:ゴツゴツッ
meteor|きらぼしメテオ|s|l|star|float|plunge*star|r:3.5 s:1.3 w:ズドォォン
helix|らせんのごうか|s|l|fire|stand|helix|n:4 burn:4 w:ゴォォォッ
garden|かみなりのにわ|s|l|thunder|roar|field|r:5 stun:800 w:ゴロゴロッ
tsunami|おおつなみ|s|l|water|roar|wave|r:5 push:12 s:1.4 w:ザッパーン
lcannon|ひかりのたいほう|s|l|light|squash|hold*cannon+beam|soft:4000 n:2 w:ドォォォン
ryujin|りゅうじんのほむら|s|l|fire|float|serpent*dhead|n:3 r:3 burn:3 w:ゴァァァッ
night|よるのおおうず|s|l|dark|roar|backdrop*moon+vortex|r:4.5 weak:4000 pull:10 w:ズォォォッ
icestar|こおりのほしぞら|s|l|ice|float|drop*star|r:4.5 n:12 slow:2500 w:シャラララッ
nova|ちょうしんせいノヴァ|s|m|cosmic|squash|nova|r:6 n:3 push:12 w:ドッカーン
judge|さばきのひかりのけん|s|m|light|roar|drop*sword+smash*sword|n:9 r:4 soft:5000 s:1.3 w:ザシュゥゥン
shoot|ながれぼしのよる|s|m|star|dance|plunge*ystar|n:5 r:5 w:キラーン
prism|にじいろキャノン|s|m|rainbow|float|hold*cannon+rainbeam|n:5 r:3 s:1.4 w:ドドドドッ
song|げんきのうた|h|c|sound|dance|hold*mic+swirl*note|heal:.08
wind|おいかぜダッシュ|h|c|wind|spin|streaks|me:1 spd:1.25 ms:4000
sunny|ぽかぽかひなたぼっこ|h|c|light|squash|pop*sun+halo|heal:.08
ponpon|がんばれポンポン|h|c|heart|hop|pair*pompom|atk:1.2
shell|こうらガード|h|c|rock|squash|cover*shell|me:1 def:.85
sip|おみずごくごく|h|c|water|hop|drink*cup|heal:.08
brave|ゆうきのまなざし|h|c|fire|roar|pop*brave+blaze|atk:1.2 def:.95
calm|しずかなしゅうちゅう|h|c|cosmic|stand|ripple|spa:1.2
bounce|ぴょんぴょんのまい|h|c|grass|hop|parade*rabbit|me:1 jump:1 spd:1.15
snack|おやつタイム|h|c|heart|dance|feed*donut|heal:.08
warmup|じゅんびたいそう|h|c|normal|shake|frames*gym|spd:1.25
flag|おうえんフラッグ|h|c|star|hop|flag|atk:1.15 spa:1.15
guard|カチカチバリア|h|r|ice|roar|dome|me:1 def:.75 ms:4000
cheer|がんばれエール|h|R|heart|dance|hold*megaphone+fireworks|atk:1.3
herb|やくそうのかおり|h|r|grass|float|stand*herb+petals|hot:3,.035
magic|まほうのおまじない|h|r|cosmic|twirl|hold*wand+circle|spa:1.3
march|かけあしマーチ|h|r|sound|hop|parade*shoe|spd:1.35
buckler|ひかりのこだて|h|r|light|stand|plates*buckler|me:1 shield:15
spring|いやしのいずみ|h|r|water|stomp|fountain|hot:3,.035
fuel|ねんりょうまんたん|h|r|fire|squash|drink*fuelcan+blaze|atk:1.25 spa:1.15
purify|さらさらきよめ|h|r|water|twirl|drink*pitcher+halo|me:1 clean:1 heal:.06
angel|てんしのはね|h|r|light|float|wear*wing+halo|heal:.12
alarm|めざましベル|h|r|metal|shake|rattle*alarm|cdr:3000
steel|てつのこころ|h|r|metal|roar|beat*heart|def:.75
bond|きずなのリボン|h|r|heart|stand|pop*bow+link|heal:.11
clover|しあわせクローバー|h|r|grass|dance|pop*clover+swirl*leaf|atk:1.15 spa:1.15 spd:1.15
rain|いやしのしずく|h|e|water|float|pour*cloud|hot:5,.035
fort|とりでのまもり|h|e|rock|stomp|ramparts|me:1 def:.65
soul|たましいのほのお|h|e|fire|spin|pop*soul+blaze|atk:1.4
moonl|つきのめぐみ|h|e|light|twirl|backdrop*moon+light|hot:3,.035 spa:1.2
wish|ねがいのおくりもの|h|E|star|float|gift*ystar|heal:.18
hayate|はやてのつばさ|h|e|wind|twirl|wear*wing+streaks|me:1 spd:1.5 jump:1
mana|まりょくのいずみ|h|e|cosmic|float|fountain+circle|spa:1.4
aurora|にじのとばり|h|e|rainbow|spin|curtain|me:1 shield:25 def:.85
bell|よみがえりのすず|h|E|light|shake|rattle*bell+light|revive:6000 heal:.1
fight|ファイトコール|h|l|heart|roar|pair*glove+blaze|atk:1.5 spa:1.3
oak|せかいじゅのいぶき|h|l|grass|stomp|stand*tree+petals|hot:6,.045
crown|おうじゃのかんむり|h|l|star|float|pop*crown+light|atk:1.35 def:.75
warp|ときのゆがみ|h|l|cosmic|spin|clock+circle|cdr:8000 spd:1.3
castle|ふめつのとりで|h|l|metal|stomp|stand*castle+plates*buckler|me:1 def:.55 shield:30
pray|ふしぎなおいのり|h|m|light|float|pop*prayer+light|me:1 heal:.2 def:.75
seraph|だいてんしのしゅくふく|h|m|rainbow|roar|stand*angel+wear*wing+fireworks|heal:.22 atk:1.3 spa:1.3 spd:1.3
sticky|ねばねばネット|d|c|grass|hop|net|slow:2500
smoke|もくもくえんまく|d|c|dark|squash|cloud|blind:2000
growl|ガオーのいかく|d|c|normal|roar|loom*lion+rings|weak:4000
slip|つるつるゆか|d|c|ice|stand|rink|slow:2500
tickle|くすぐりのはね|d|c|wind|dance|pair*feather|weak:4000
stare|じっとにらむ|d|c|dark|stand|loom*eyes|soft:4000
block|とおせんぼブロック|d|c|rock|stomp|wall+sign*nosign|push:9 slow:1200
yawn|ふわふわあくび|d|c|cosmic|float|float3*zed|slow:1800 weak:2500
web|くものすトラップ|d|r|poison|back|cobweb+descend*spider|r:3 slow:2500
omori|おもりのくさり|d|r|metal|stand|smash*weight+chains|slow:3000 weak:2500
rust|さびさびミスト|d|r|poison|float|cloud|r:3 soft:5000
magnet|じしゃくひきよせ|d|r|metal|roar|hold*magnet+suck|pull:11 slow:1500
zip|おくちチャック|d|r|heart|hop|zip|seal:3000
ghost|おばけのて|d|r|dark|float|haunt*ghost|slow:2500 weak:3500
bog|ぬかるみひろば|d|r|earth|stomp|pool|r:3.5 slow:2800
giddy|ぐるぐるめまい|d|r|cosmic|twirl|spinover*spiral+dizzy*ystar|blind:2500
cuff|ひかりのてじょう|d|r|light|squash|latch*cuffs|stun:900
vine|ぐるぐるツタ|d|E|grass|stomp|vines|r:5 slow:2500
cage|てつごうしケージ|d|e|metal|stomp|cage|stun:1200
thief|げんきどろぼう|d|e|dark|back|steal*thief+suck|weak:4000 heal:.1
curse|のろいのまなざし|d|e|dark|roar|loom*evileye+pop*skull|weak:4000 soft:4000
prison|こおりのろうごく|d|e|ice|roar|cage+freeze|r:3 slow:3000 soft:3000
clock|とまるはりどけい|d|E|cosmic|stand|clock|seal:4000 slow:2500
suna|すなのおおあな|d|e|earth|spin|vortex+rise*antlion|r:4 pull:8 slow:2500
abyss|ならくのて|d|l|dark|stomp|hands*dhand|r:4.5 stun:900 soft:4000
silence|せいじゃくのかね|d|l|light|shake|rattle*bell+press|r:5 seal:5000 weak:4000
gravity|じゅうりょくのまじん|d|l|cosmic|roar|loom*majin+press|r:5 slow:3000 weak:4000 soft:4000
despair|ぜつぼうのとばり|d|m|dark|float|shroud+pop*skull|r:5 stun:1000 weak:5000 soft:5000 seal:3000
`;

// 属性: 演出の色、ブロック、粒子、音
const ELEMENTS = {
  normal: { name: "ノーマル", rgb: [255, 225, 150], blocks: ["White Concrete", "Yellow Neon"], tex: "critical_hit", cast: "drumSwish1", hit: "hit1" },
  fire: { name: "炎", rgb: [255, 120, 40], blocks: ["Magma", "Orange Neon"], tex: "generic_2", cast: "fireBurn", hit: "lowDrum1" },
  water: { name: "水", rgb: [70, 150, 255], blocks: ["Light Blue Glass", "Blue Neon"], tex: "bubble", cast: "waterEnter1", hit: "splash1" },
  ice: { name: "氷", rgb: [170, 225, 255], blocks: ["Ice", "Light Blue Neon"], tex: "snowflake", cast: "snow1", hit: "glass1" },
  thunder: { name: "雷", rgb: [255, 240, 90], blocks: ["Yellow Neon", "Block of Gold"], tex: "glint", cast: "zapAccent2", hit: "zapAccent1" },
  grass: { name: "草", rgb: [110, 210, 80], blocks: ["Maple Leaves", "Lime Neon"], tex: "pixel_puff_6", cast: "grass1", hit: "grass3" },
  rock: { name: "岩", rgb: [170, 165, 155], blocks: ["Messy Stone", "Stone"], tex: "square_particle", cast: "stone1", hit: "stone3" },
  earth: { name: "地", rgb: [190, 140, 80], blocks: ["Dirt", "Sand"], tex: "square_particle", cast: "gravel1", hit: "lowDrum2" },
  wind: { name: "風", rgb: [200, 255, 235], blocks: ["White Glass", "Cyan Neon"], tex: "drift", cast: "bigDrumSwish1", hit: "drumSwish2" },
  light: { name: "光", rgb: [255, 250, 200], blocks: ["White Neon", "Block of Gold"], tex: "glint", cast: "magicAccent1", hit: "magicAccent3" },
  dark: { name: "闇", rgb: [130, 60, 190], blocks: ["Obsidian", "Purple Neon"], tex: "soul_0", cast: "cryptWhoosh", hit: "horrorAccent1" },
  poison: { name: "毒", rgb: [170, 80, 220], blocks: ["Purple Concrete", "Magenta Neon"], tex: "pixel_puff_6", cast: "waterBubble1", hit: "extinguisherSpray" },
  metal: { name: "鋼", rgb: [205, 210, 220], blocks: ["Block of Iron", "Light Gray Neon"], tex: "critical_hit", cast: "rpgDrawKnife1", hit: "rpgMetalPot1" },
  star: { name: "星", rgb: [255, 215, 90], blocks: ["Block of Gold", "Yellow Neon"], tex: "glint", cast: "harp_pling", hit: "firecracker1" },
  sound: { name: "音", rgb: [255, 130, 220], blocks: ["Pink Neon", "Magenta Concrete"], tex: "effect_5", cast: "trumpetNote1", hit: "snare" },
  heart: { name: "心", rgb: [255, 110, 140], blocks: ["Pink Concrete", "Red Neon"], tex: "heart", cast: "magicAccent2", hit: "bass" },
  flower: { name: "花", rgb: [255, 170, 210], blocks: ["Cherry Leaves", "Pink Neon"], tex: "drift", cast: "harp_pling", hit: "grass2" },
  cosmic: { name: "宇宙", rgb: [150, 110, 255], blocks: ["Crystal Block", "Purple Neon"], tex: "glint", cast: "futureStrangePulse", hit: "warperPhase1" },
  rainbow: { name: "虹", rgb: [255, 200, 255], blocks: ["Red Neon", "Orange Neon", "Yellow Neon", "Lime Neon", "Light Blue Neon", "Purple Neon"], tex: "glint", cast: "magicAccent4", hit: "firecracker3" },
};

// 表から CFG.moves を作る。威力はレア度で決まり、範囲や追加効果がある分だけ下がる
const MOVE_CODES = { type: { p: "phys", s: "spec", h: "support", d: "hinder" }, rarity: { c: "common", r: "rare", e: "epic", l: "legendary", m: "mythic" } };
const CONTACT_RANGE = { charge: 7, leap: 6.5, blink: 9, dive: 7 };      // 自分から近づく動きは遠くから使える
const SELF_AREA = ["spin", "dance", "twirl", "stomp", "roar"];          // 物理の範囲技のうち、相棒が中心になる動き
for (const line of MOVE_TABLE.trim().split("\n")) {
  const c = line.split("|"), R = CFG.moveRule, code = c[3].toLowerCase();
  const mv = { name: c[1], type: MOVE_CODES.type[c[2]], rarity: MOVE_CODES.rarity[code], el: c[4], act: c[5], shape: c[6] };
  if (c[3] !== code || code === "l" || code === "m") mv.only = true;
  for (const part of c[7] ? c[7].split(" ") : []) {
    const kv = part.split(":");
    mv[kv[0]] = kv[0] === "w" ? kv[1] : kv[0] === "hot" ? kv[1].split(",").map(Number) : Number(kv[1]);
  }
  const attack = mv.type === "phys" || mv.type === "spec";
  mv.spec = mv.type === "spec";
  mv.rg = mv.rg || (mv.type === "phys" ? CONTACT_RANGE[mv.act] || 3.4 : 10);
  mv.self = mv.type === "phys" && SELF_AREA.indexOf(mv.act) >= 0;
  mv.cdMs = R.cdMs[mv.rarity] + (attack ? 0 : 4000);
  if (attack) {
    let pow = R.pow[mv.rarity] * (mv.r ? 0.85 : 1) * (mv.rg > 5 ? 0.94 : 1);
    for (const k of ["push", "lift", "pull", "slow", "stun", "weak", "soft", "blind", "burn", "drain", "atk"]) if (mv[k]) pow *= 0.93;
    mv.scale = Math.round(pow * 100) / 100;
    mv.power = Math.round(pow * 65) / 10;
  }
  CFG.moves[c[0]] = mv;
}

// 技の説明を数値から作る。[種類と威力, 追加効果]
function moveText(k) {
  const mv = CFG.moves[k], sec = function (ms) { return Math.round(ms / 100) / 10 + "秒"; }, pct = function (n) { return Math.round(n * 100) + "%"; };
  const head = [{ phys: "物理", spec: "特殊", support: "サポート", hinder: "妨害" }[mv.type] + " / " + ELEMENTS[mv.el].name], fx = [];
  if (mv.power) head.push("威力" + Math.round(mv.scale * 100));
  if (mv.type !== "support") head.push(mv.r ? "範囲" + mv.r : mv.type !== "phys" ? "遠距離" : /toss|rollby/.test(mv.shape) ? "投げ技" : "直接攻撃");
  head.push("待ち" + sec(mv.cdMs));
  const add = function (key, text) { if (mv[key]) fx.push(text); };
  if (mv.n > 1 && mv.power) fx.push(mv.n + "連続");
  add("heal", "主人と相棒を" + pct(mv.heal) + "回復");
  if (mv.hot) fx.push(mv.hot[0] + "秒かけて" + pct(mv.hot[0] * mv.hot[1]) + "回復");
  add("shield", "盾" + mv.shield);
  for (const u of [["atk", "物攻"], ["spa", "特攻"], ["spd", "速さ"]]) add(u[0], u[1] + "+" + pct(mv[u[0]] - 1));
  add("def", "受けるダメージ-" + pct(1 - mv.def));
  add("jump", "ジャンプ強化");
  if (mv.atk || mv.spa || mv.spd || mv.def || mv.jump) fx.push(sec(mv.ms || CFG.moveRule.upMs) + "間");
  add("clean", "弱体を消す");
  add("cdr", "必殺技の待ち-" + sec(mv.cdr));
  add("revive", "倒れた相棒の復帰-" + sec(mv.revive));
  add("burn", "継続ダメージ" + mv.burn + "秒");
  add("drain", "与えた分の" + pct(mv.drain) + "を吸収");
  add("stun", "動きを止める" + sec(mv.stun));
  add("slow", "遅くする" + sec(mv.slow));
  add("weak", "攻撃を下げる" + sec(mv.weak));
  add("soft", "防御を下げる" + sec(mv.soft));
  add("blind", "目をくらます" + sec(mv.blind));
  add("seal", "技を封じる" + sec(mv.seal));
  add("push", "ふき飛ばし");
  add("lift", "打ち上げ");
  add("pull", "引きよせ");
  return [head.join(" "), fx.join(" ") || "素直に当てる技"];
}

const STAT_KEYS = ["hp", "atk", "spa", "def", "spd"];
const STAT_NAMES = { hp: "HP", atk: "物攻", spa: "特攻", def: "防御", spd: "速さ" };
const COL = { ok: "#7CFC9A", bad: "#ff8080", info: "#9fd8ff", gold: "#ffd700", dim: "#b8b8b8", white: "#ffffff" };

// ============================================================
// 2. 共通ユーティリティ
// ============================================================
const PL = {};            // playerId -> セッション状態
const TIMERS = [];        // { at, fn }
const errorSeen = {};
let tickCount = 0;

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function int(v, def, lo, hi) {
  return typeof v === "number" && isFinite(v) ? clamp(Math.floor(v), lo, hi) : def;
}
function later(ms, fn) { TIMERS.push({ at: api.now() + ms, fn: fn }); }

// 地形の読み込みが上限を超えると、本家は約2秒間すべての API を止める。その間は何も呼ばずに待つ
let apiWait = 0;          // 残りtick
let missedLeave = false;  // 止まっている間に抜けた人がいるかもしれない
function noteApiLimit(e) {
  const text = String(e && e.message ? e.message : e);
  if (!/too many chunks|before using api/i.test(text)) return false;
  if (apiWait > 0) return true;
  const secs = /wait (\d+(?:\.\d+)?) ?s/i.exec(text);
  apiWait = Math.ceil((secs ? Number(secs[1]) : 2) * 20) + 10;
  if (BUILD) BUILD.wait = BUILD.rest = Math.min(CFG.build.maxRestTicks, BUILD.rest * 2);   // 建築の移動が速すぎた
  return true;
}
function apiReady() {
  if (apiWait > 0) return false;
  try {
    api.now();
    return true;
  } catch (e) {
    if (!noteApiLimit(e)) throw e;
    return false;
  }
}
// API が止まっている間のコールバックは fallback を返す
function guarded(fallback, fn) {
  return function () {
    if (apiWait > 0) return fallback;
    try {
      return fn.apply(null, arguments);
    } catch (e) {
      if (!noteApiLimit(e)) throw e;
      return fallback;
    }
  };
}

// 1か所の失敗で全体を止めない。同じエラーは1回だけログに出す
function safe(label, fn) {
  if (apiWait > 0) return undefined;
  try {
    return fn();
  } catch (e) {
    if (noteApiLimit(e)) return undefined;
    const key = label + ":" + (e && e.message ? e.message : e);
    if (!errorSeen[key]) {
      errorSeen[key] = true;
      api.log("[MPP] " + key);
      // ログを見なくても気づけるよう、管理者にはチャットでも知らせる
      for (const id in PL) {
        try { if (isAdmin(id)) api.sendMessage(id, "[不具合の記録] " + key, { color: "#ff8080" }); } catch (e2) { /* 通知の失敗は無視 */ }
      }
    }
    return undefined;
  }
}

function tell(id, text, color) { api.sendMessage(id, text, { color: color || COL.white }); }
function sound(id, name, rate) { safe("sound", function () { api.playSound(id, name, 0.7, rate || 1); }); }

function isAdmin(id) {
  if (CFG.admins.indexOf(api.getEntityName(id)) >= 0) return true;
  return !!api.ownerDbId && api.getPlayerDbId(id) === api.ownerDbId;
}

function toWorld(areaKey, local) {
  const o = CFG.areas[areaKey].origin;
  return [o[0] + local[0], o[1] + local[1], o[2] + local[2]];
}

function areaAt(pos) {
  for (const key in CFG.areas) {
    const a = CFG.areas[key];
    const r = a.half + CFG.areaMargin;
    if (Math.abs(pos[0] - a.origin[0]) <= r && Math.abs(pos[2] - a.origin[2]) <= r &&
        pos[1] > a.origin[1] - CFG.voidDepth && pos[1] < a.origin[1] + 40) return key;
  }
  return null;
}

function burst(pos, rgb, count, size, texture, spread) {
  const s = spread || 0.2;
  safe("burst", function () {
    api.playParticleEffect({
      dir1: [-1, 0.2, -1], dir2: [1, 1.6, 1],
      pos1: [pos[0] - s, pos[1] - 0.2, pos[2] - s],
      pos2: [pos[0] + s, pos[1] + 0.2, pos[2] + s],
      texture: texture || "square_particle",
      minLifeTime: 0.4, maxLifeTime: 1, minEmitPower: 2, maxEmitPower: 4,
      minSize: size * 0.6, maxSize: size, manualEmitCount: count,
      gravity: [0, -6, 0],
      colorGradients: [{ timeFraction: 0, minColor: [rgb[0], rgb[1], rgb[2], 1], maxColor: [255, 255, 255, 1] }],
      velocityGradients: [{ timeFraction: 0, factor: 1, factor2: 1 }],
      blendMode: 1,
    });
  });
}

// ============================================================
// 3. メッシュ管理 (作成数を数え、削除に失敗したら再試行する)
// ============================================================
const MESH = {};          // entityId -> グループ名 ("fixture" / "podium:<順位>" / "capsule:<playerId>" / "menu:<playerId>" / "demo:<playerId>" / "fx:<playerId>")
const meshTrash = [];
let meshChanged = false;

function meshCount(prefix) {
  let n = 0;
  for (const id in MESH) if (MESH[id].indexOf(prefix) === 0) n++;
  return n;
}

// 本家のメッシュは下端が基準点なので、pos が中心になるように半分の高さだけ下げて置く (Person は足元のまま)
const MESH_HALF = {};     // entityId -> 高さの半分
function setMeshHalf(id, type, opts) {
  MESH_HALF[id] = type === "Box" ? opts.height / 2 : type === "BloxdBlock" ? (Array.isArray(opts.size) ? opts.size[1] : opts.size) / 2 : 0;
}
function placeMesh(id, pos) { api.setPosition(id, pos[0], pos[1] - MESH_HALF[id], pos[2]); }
function reshapeMesh(id, type, opts) {
  api.updateMeshEntity(id, type, opts);
  setMeshHalf(id, type, opts);
}

function makeMesh(group, type, opts, pos, name) {
  const id = api.attemptCreateMeshEntity(type, opts, name || "");
  if (id === null || id === undefined) return null;
  MESH[id] = group;
  meshChanged = true;
  setMeshHalf(id, type, opts);
  placeMesh(id, pos);
  return id;
}

function removeMesh(id) {
  if (id === null || id === undefined) return;
  try {
    api.deleteMeshEntity(id);
    delete MESH[id];
    delete MESH_HALF[id];
    delete LABELS[id];
    meshChanged = true;
  } catch (e) {
    if (meshTrash.indexOf(id) < 0) meshTrash.push(id);
  }
}

function removeGroup(group) {
  for (const id of Object.keys(MESH)) if (MESH[id] === group) removeMesh(id);
}

// 1秒ごと: 削除の再試行と、持ち主がいないメニュー・必殺技演出の回収
function sweepMeshes() {
  for (const id of meshTrash.splice(0)) removeMesh(id);
  for (const id of Object.keys(MESH)) {
    const g = MESH[id];
    if (g.indexOf("menu:") === 0) {
      const p = PL[g.slice(5)];
      if (!p || !p.menu) removeMesh(id);
    } else if (g.indexOf("capsule:") === 0) {
      const p = PL[g.slice(8)];
      if (!p || !p.show) removeMesh(id);
    } else if (g.indexOf("demo:") === 0) {
      const p = PL[g.slice(5)];
      if (!p || !p.demo) removeMesh(id);
    } else if (g.indexOf("fx:") === 0) {
      const p = PL[g.slice(3)];
      if (!p || !p.b) removeMesh(id);
    }
  }
}

// World Code を保存し直すと MESH が空になり、前のメッシュが残って二重になることがある。
// 作成中の ID をロビーDBに控えておき、起動時に消してから作り直す
function rememberMeshes() {
  if (!meshChanged) return;
  meshChanged = false;
  safe("rememberMeshes", function () { api.setLobbyDbValue(CFG.save.meshKey, JSON.stringify(Object.keys(MESH))); });
}
function removeOldMeshes() {
  const ids = safe("oldMeshes", function () { return JSON.parse(api.getLobbyDbValue(CFG.save.meshKey) || "[]"); });
  for (const id of Array.isArray(ids) ? ids : []) {
    if (!MESH[id]) safe("oldMesh", function () { api.deleteMeshEntity(id); });
  }
}

// 全員に見える看板用のネームタグ
const LABELS = {};        // entityId -> 看板の表示内容
function setLabelAll(id, title, subtitle, color) {
  LABELS[id] = {
    backgroundColor: "rgba(15, 18, 30, 0.8)",
    content: [{ str: title, style: { color: color || COL.white, fontSize: "26px" } }],
    subtitle: subtitle ? [{ str: subtitle, style: { color: COL.dim, fontSize: "18px" } }] : [],
    healthbar: { display: "never" },
  };
  api.setTargetedPlayerSettingForEveryone(id, "nameTagInfo", LABELS[id], true);
  for (const q in PL) if (PL[q].menu && PL[q].menu.ui) api.setOtherEntitySetting(q, id, "nameTagInfo", null);
}
// 看板の文字は壁やパネルを透けて見えるので、育成メニューを開いている間は本人にだけ消す
function showLabel(id, e, visible) {
  if (LABELS[e]) safe("labels", function () { api.setOtherEntitySetting(id, e, "nameTagInfo", visible ? LABELS[e] : null); });
}
function showLabels(id, visible) {
  for (const e in LABELS) showLabel(id, e, visible);
}

function setInteractAll(id, prompt) {
  api.setTargetedPlayerSettingForEveryone(id, "canAttack", false, true);
  api.setTargetedPlayerSettingForEveryone(id, "interactable", true, true);
  api.setTargetedPlayerSettingForEveryone(id, "interactionPrompt", prompt, true);
}

// ============================================================
// 4. プレイヤーデータの保存と読み込み
// ============================================================
const GEAR_SLOTS = [CFG.slots.weapon].concat(CFG.armorParts.map(function (p) { return p[0]; }));

function newData() {
  return {
    v: 2, coins: CFG.start.coins, gems: CFG.start.gems,
    kills: 0, deaths: 0, wins: 0, rating: CFG.start.rating,
    pity: 0,       // 最後の Legendary 以上からの回数
    pityEpic: 0,   // 最後の Epic 以上からの回数
    weaponTier: CFG.start.weaponTier, armorTier: CFG.start.armorTier,
    weaponEnchants: [], armorEnchants: [],   // ショップの指定エンチャント
    tableEnchants: {},                       // エンチャント台で付けた分。スロット番号 -> { 効果名: レベル }
    aura: 0,
    mobs: [], nextUid: 1, party1: null, party2: [],
    bestWave: 0,
    moves: starterMoves(),   // 持っている技と必殺技。名前 -> 技Lv
    pityMove: 0,
    manual: false,           // 相棒の動き。false = 自動 / true = 指示を出す
    pityEvent: 0,  // イベントの目玉モブを最後に引いてからの回数
  };
}

// 技と必殺技をまとめて名前で引く
const ownKey = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
function moveDef(k) { return ownKey(CFG.moves, k) ? CFG.moves[k] : ownKey(CFG.skills, k) ? CFG.skills[k] : null; }
function moveType(k) { return CFG.moves[k] ? CFG.moves[k].type : "ult"; }
const MOVE_TYPE_NAMES = { phys: "物理技", spec: "特殊技", support: "サポート技", hinder: "妨害技", ult: "必殺技" };
// 種類の絞り込み。"attack" は物理と特殊の両方、省略すると3枠に付けられる技すべて
function isMoveType(k, type) {
  const t = moveType(k);
  return !type ? t !== "ult" : type === "attack" ? t === "phys" || t === "spec" : t === type;
}
function starterMoves() {
  const o = {};
  for (const k of CFG.moveRule.starter) o[k] = 1;
  return o;
}
function moveLvMul(d, k) { return 1 + ((d.moves[k] || 1) - 1) * CFG.moveRule.levelMul; }

// 持っている技だけを、重なりなしで3枠に並べる。一度も編成していなければ最初の技を付ける
function cleanMoves(d, list) {
  const src = Array.isArray(list) ? list : ["push", "rush", "song"], out = [];
  for (let i = 0; i < CFG.moveRule.slots; i++) {
    const k = src[i];
    out.push(typeof k === "string" && ownKey(CFG.moves, k) && d.moves[k] && out.indexOf(k) < 0 ? k : null);
  }
  return out;
}

// 保存文字列を短くするため、モブだけは配列に詰める
function packData(d) {
  const o = Object.assign({}, d);
  // 技は 技Lvごとに名前をつなぐ: ["push.rush", "song", ...]
  o.moves = [1, 2, 3, 4, 5].slice(0, CFG.moveRule.maxLv).map(function (lv) { return Object.keys(d.moves).filter(function (k) { return d.moves[k] === lv; }).join("."); });
  o.mobs = d.mobs.map(function (m) {
    return [m.uid, m.typeId, m.lv, m.stars, m.shards, m.statPoints,
      [m.stats.hp, m.stats.atk, m.stats.def, m.stats.spd, m.stats.spa], m.traitId, m.skillId, m.xp, m.sorties, m.kills, m.moves];
  });
  return JSON.stringify(o);
}

function cleanEnchants(list, defs) {
  const out = [];
  for (const def of defs) {
    const e = Array.isArray(list) ? list.find(function (x) { return x && x.name === def.name; }) : null;
    const level = e ? int(e.level, 0, 0, def.max) : 0;
    if (level > 0) out.push({ name: def.name, level: level });
  }
  return out;
}

// { 効果名: レベル } の形だけを残す。台の効果は種類が多いので名前は限定しない
function cleanPerks(o) {
  const out = {};
  for (const name of o && typeof o === "object" ? Object.keys(o) : []) {
    const level = int(o[name], 0, 0, 20);
    if (level > 0 && /^[A-Za-z ]{1,30}$/.test(name)) out[name] = level;
  }
  return out;
}

// 壊れた値や、CFG から消えた項目があっても安全な形に直す
function unpackData(raw) {
  const s = JSON.parse(raw);
  if (!s || typeof s !== "object") throw new Error("invalid save");
  const d = newData();
  for (const k of ["coins", "gems", "kills", "deaths", "wins", "pity", "pityEpic", "pityEvent", "pityMove", "bestWave"]) d[k] = int(s[k], d[k], 0, 1e12);
  d.rating = int(s.rating, d.rating, 0, 1e6);
  d.weaponTier = int(s.weaponTier, d.weaponTier, 0, CFG.weapons.length - 1);
  d.armorTier = int(s.armorTier, d.armorTier, 0, CFG.armors.length - 1);
  d.weaponEnchants = cleanEnchants(s.weaponEnchants, CFG.enchants.weapon);
  d.armorEnchants = cleanEnchants(s.armorEnchants, CFG.enchants.armor);
  for (const slot of GEAR_SLOTS) {
    const perks = cleanPerks(s.tableEnchants && s.tableEnchants[slot]);
    if (Object.keys(perks).length) d.tableEnchants[slot] = perks;
  }
  d.manual = s.manual === true;
  d.aura = int(s.aura, 0, 0, 1e6);
  if (Array.isArray(s.moves)) {
    d.moves = {};
    s.moves.forEach(function (names, i) { for (const k of String(names).split(".")) if (k && moveDef(k)) d.moves[k] = clamp(i + 1, 1, CFG.moveRule.maxLv); });
  } else if (s.moves && typeof s.moves === "object") {
    d.moves = {};
    for (const k of Object.keys(s.moves)) if (moveDef(k)) d.moves[k] = int(s.moves[k], 1, 1, CFG.moveRule.maxLv);
  }
  const older = !(s.v >= 2), g = CFG.growth;     // v1 は1Lvで2ポイントだったので、足りない分を足す
  const pt = function (n) { return int(n, 0, g.minPoint, 1e4); };
  let maxUid = 0;
  for (const a of Array.isArray(s.mobs) ? s.mobs : []) {
    if (!Array.isArray(a) || !CFG.mobs[a[1]]) continue;
    const st = Array.isArray(a[6]) ? a[6] : [];
    const skill = a[8] === "speedboost" ? "speed" : a[8];   // 第1回のセーブデータでの名前
    const m = {
      uid: String(a[0]), typeId: a[1],
      lv: int(a[2], 1, 1, CFG.growth.maxLv), stars: int(a[3], 1, 1, CFG.growth.maxStars),
      shards: int(a[4], 0, 0, 1e6), statPoints: int(a[5], 0, 0, 1e4) + (older ? (int(a[2], 1, 1, g.maxLv) - 1) * (g.pointsPerLv - 2) : 0),
      stats: { hp: pt(st[0]), atk: pt(st[1]), spa: pt(st[4]), def: pt(st[2]), spd: pt(st[3]) },
      traitId: CFG.traits[a[7]] ? a[7] : Object.keys(CFG.traits)[0],
      skillId: CFG.skills[skill] ? skill : Object.keys(CFG.skills)[0],
      xp: int(a[9], 0, 0, 1e9), sorties: int(a[10], 0, 0, 1e9), kills: int(a[11], 0, 0, 1e9),
      moves: cleanMoves(d, a[12]),
    };
    if (!d.moves[m.skillId]) d.moves[m.skillId] = 1;     // 技ガチャができる前から付いていた必殺技
    if (findMob(d, m.uid)) continue;
    d.mobs.push(m);
    maxUid = Math.max(maxUid, int(Number(m.uid.slice(2)), 0, 0, 1e9));
  }
  d.nextUid = Math.max(int(s.nextUid, 1, 1, 1e9), maxUid + 1);
  d.party1 = findMob(d, s.party1) ? s.party1 : null;
  d.party2 = (Array.isArray(s.party2) ? s.party2 : [])
    .filter(function (u, i, arr) { return findMob(d, u) && arr.indexOf(u) === i; }).slice(0, 2);
  return d;
}

function loadPlayer(id) {
  const p = {
    d: null, dbId: null, canSave: true, dirtyAt: 0, area: null, mode: null, room: null, menu: null, sel: null,
    lastAlt: 0, useSide: "", useAt: 0, gachaUntil: 0, show: null, gateUntil: 0, hudSig: "", boardSig: "",
    b: null,                       // 出撃中だけある戦闘状態 (startBattle)
    solo: null, queue: 0, quitAt: 0, callUntil: 0, outSecs: 0,
  };
  let raw = null;
  try {
    p.dbId = api.getPlayerDbId(id);
    raw = UNSAVED[p.dbId] || api.getPlayerDbValue(id, CFG.save.key);
  } catch (e) {
    if (noteApiLimit(e)) throw e;        // 一時的に止まっているだけなので、あとで読み直す
    // 読めなかったときに初期値で上書きすると消えてしまうので、このセッションは保存しない
    p.canSave = false;
    tell(id, "セーブデータを読み込めませんでした。今回の進行は保存されません。入り直してください。", COL.bad);
    api.log("[MPP] load failed: " + e);
  }
  if (typeof raw === "string" && raw.length > 0) {
    try {
      p.d = unpackData(raw);
    } catch (e) {
      api.log("[MPP] broken save, backup kept: " + e);
      safe("backup", function () { api.setPlayerDbValue(id, CFG.save.backupKey, raw); });
    }
  }
  if (!p.d) p.d = newData();
  if (p.d.mobs.length) p.sel = p.d.party1 || p.d.mobs[0].uid;
  PL[id] = p;
  if (UNSAVED[p.dbId]) {
    p.dirtyAt = 1;         // 次の保存の機会に書き込む
    delete UNSAVED[p.dbId];
  }
  return p;
}

function markDirty(id) {
  const p = PL[id];
  if (p && !p.dirtyAt) p.dirtyAt = api.now();
}

const UNSAVED = {};       // DB ID -> 退出後で書けなかったセーブデータ
function savePlayer(id) {
  const p = PL[id];
  if (!p || !p.canSave) return;
  safe("save", function () {
    const data = packData(p.d);
    try {
      api.setPlayerDbValue(id, CFG.save.key, data);
    } catch (e) {
      if (noteApiLimit(e) || api.playerIsInGame(id)) throw e;
      UNSAVED[p.dbId] = data;      // すでに抜けていて書けない。次に入ったときに渡す
    }
    p.dirtyAt = 0;
  });
}

function saveAll() { for (const id in PL) if (PL[id].dirtyAt) savePlayer(id); }

// 足りなければ false を返し、何も減らさない
function spend(id, key, amount) {
  const d = PL[id].d;
  if (d[key] < amount) return false;
  d[key] -= amount;
  markDirty(id);
  return true;
}
function addCoins(id, amount) { PL[id].d.coins += Math.floor(amount); markDirty(id); updateHud(id); }
function addGems(id, amount) { PL[id].d.gems += Math.floor(amount); markDirty(id); updateHud(id); }

// ============================================================
// 5. 装備とエンチャント
// ============================================================
function armorItem(tier, part) {
  const set = CFG.armors[tier].set;
  return set ? set + " " + part : null;
}

// このゲームが配る全アイテム (再配布時に古い装備を消すため)。Book は以前の版のメニュー用
const MANAGED_ITEMS = {};
["Book", CFG.menuItem, CFG.battleItems.back, CFG.battleItems.order].concat(CFG.battleItems.skill).forEach(function (n) { MANAGED_ITEMS[n] = true; });
CFG.weapons.forEach(function (w) { MANAGED_ITEMS[w.item] = true; });
CFG.armors.forEach(function (a, tier) {
  CFG.armorParts.forEach(function (p) { if (a.set) MANAGED_ITEMS[armorItem(tier, p[1])] = true; });
});

// そのスロットの装備に付く効果。指定エンチャントと台の結果の高い方を使う
function gearPerks(d, slot) {
  const perks = Object.assign({}, d.tableEnchants[slot]);
  for (const e of slot === CFG.slots.weapon ? d.weaponEnchants : d.armorEnchants) perks[e.name] = Math.max(perks[e.name] || 0, e.level);
  return perks;
}

function gearItem(d, slot) {
  if (slot === CFG.slots.weapon) return CFG.weapons[d.weaponTier].item;
  return armorItem(d.armorTier, CFG.armorParts.find(function (p) { return p[0] === slot; })[1]);
}

function enchantAttributes(perks, displayName) {
  const attrs = { customDisplayName: displayName };
  const total = Object.keys(perks).reduce(function (sum, k) { return sum + perks[k]; }, 0);
  if (total) attrs.customAttributes = { enchantments: perks, enchantmentTier: "Tier " + clamp(total, 1, 5) };
  return attrs;
}

// エンチャント台で装備に付いた効果をセーブデータに取り込む。下がった効果は元のレベルを保つ。
// 新しく増えた効果の説明を配列で返す
function readTableEnchants(id) {
  const d = PL[id].d, gained = [];
  for (let i = 0; i <= 50; i++) {
    const it = api.getItemSlot(id, i);
    if (!it || !MANAGED_ITEMS[it.name]) continue;
    const slot = GEAR_SLOTS.find(function (g) { return gearItem(d, g) === it.name; });
    const attrs = it.attributes && it.attributes.customAttributes;
    if (slot === undefined || !attrs) continue;
    const have = gearPerks(d, slot), got = cleanPerks(attrs.enchantments);
    for (const name in got) {
      if (got[name] <= (have[name] || 0)) continue;
      if (!d.tableEnchants[slot]) d.tableEnchants[slot] = {};
      d.tableEnchants[slot][name] = got[name];
      const def = CFG.enchants.weapon.concat(CFG.enchants.armor).find(function (x) { return x.name === name; });
      gained.push((def ? def.jp : name) + " Lv" + got[name]);
    }
  }
  if (gained.length) markDirty(id);
  return gained;
}

function setAura(id) {
  safe("aura", function () { api.setTotalAura(id, PL[id].d.aura); });
}

// ロビーにいる間、台で使われた Aura と付いた効果を1秒ごとに反映する
function syncTable(id) {
  const p = PL[id];
  if (p.mode) return;
  const aura = Math.floor(api.getAuraInfo(id).totalAura);
  if (aura !== p.d.aura) {
    p.d.aura = aura;
    markDirty(id);
  }
  const gained = readTableEnchants(id);
  if (!gained.length) return;
  gearChanged(id);
  tell(id, "エンチャント台の結果を保存しました: " + gained.join(", "), COL.ok);
}

// 現在のティアとエンチャントどおりに武器・防具を配り直す。
// 9番目のスロットはロビーでは育成メニュー、出撃中は帰還アイテム。必殺技は出撃中だけ配る
function givePlayerGear(id) {
  const p = PL[id];
  if (!p) return;
  const d = p.d;
  safe("readTable", function () { readTableEnchants(id); });   // 配り直しで台の効果が消えないように先に取り込む
  for (let i = 0; i <= 50; i++) {
    const it = api.getItemSlot(id, i);
    if (it && MANAGED_ITEMS[it.name]) api.setItemSlot(id, i, "Air");
  }
  const w = CFG.weapons[d.weaponTier];
  const a = CFG.armors[d.armorTier];
  api.setItemSlot(id, CFG.slots.weapon, w.item, null, enchantAttributes(gearPerks(d, CFG.slots.weapon), w.name));
  if (a.set) {
    for (const part of CFG.armorParts) {
      api.setItemSlot(id, part[0], armorItem(d.armorTier, part[1]), null, enchantAttributes(gearPerks(d, part[0]), a.name));
    }
  }
  if (p.mode) {
    api.setItemSlot(id, CFG.slots.menu, CFG.battleItems.back, null, {
      customDisplayName: "ロビーへ戻る", customDescription: "右クリックでロビーに帰還する",
    });
  } else {
    api.setItemSlot(id, CFG.slots.menu, CFG.menuItem, null, {
      customDisplayName: "育成メニュー", customDescription: "使うと目の前に3Dメニューが開く",
    });
  }
  if (p.b) for (let i = 0; i < p.b.party.length; i++) giveSkillItem(id, i);
  if (p.b && d.manual) {
    api.setItemSlot(id, CFG.slots.order, CFG.battleItems.order, null, {
      customDisplayName: "相棒への指示", customDescription: "右クリック: 敵を見て攻撃、地面を見て移動して待機 / しゃがんで右クリック: ついてくる",
    });
  }
  // 台に装備を入れられるよう、ロビーでは持ち物を動かせるようにする
  api.setClientOptions(id, { inventoryItemsMoveable: !p.mode || isAdmin(id) });
  applyDamageMul(id);
}

// 主人が与える / 受けるダメージの倍率
function applyDamageMul(id) {
  const p = PL[id], b = p.b, now = api.now(), R = CFG.moveRule, pas = b ? b.passive : { deal: 0, take: 0 };
  const deal = b ? upOf(b, "atk", now) * (downOf(b, "weak", now) ? R.weakMul : 1) : 1, take = b ? upOf(b, "def", now) * (downOf(b, "soft", now) ? R.softMul : 1) : 1;
  api.setClientOptions(id, {
    dealingDamageMultiplier: CFG.weapons[p.d.weaponTier].dealMul * (1 + pas.deal) * deal,
    receivingDamageMultiplier: CFG.armors[p.d.armorTier].takeMul * (1 - pas.take) * take,
  });
}

function gearChanged(id) {
  markDirty(id);
  givePlayerGear(id);
  refreshShop(id);
  updateHud(id);
}

function notify(id, text, color) {
  tell(id, text, color);
  safe("overshop", function () { api.sendOverShopInfo(id, text); });
}

function upgradeGear(id, kind) {
  const d = PL[id].d;
  const isWeapon = kind === "weapon";
  const key = isWeapon ? "weaponTier" : "armorTier";
  const next = (isWeapon ? CFG.weapons : CFG.armors)[d[key] + 1];
  if (!next) return notify(id, "これ以上は強化できません (最大ティア)", COL.info);
  if (!spend(id, "coins", next.cost)) return notify(id, "コインが足りません (必要 " + next.cost + ")", COL.bad);
  d[key]++;
  gearChanged(id);
  sound(id, "levelup");
  notify(id, next.name + " に強化しました", COL.ok);
}

function enchantLevel(list, name) {
  const e = list.find(function (x) { return x.name === name; });
  return e ? e.level : 0;
}

function setEnchantLevel(list, name, level) {
  const e = list.find(function (x) { return x.name === name; });
  if (e) e.level = level;
  else list.push({ name: name, level: level });
}

// kind: "weapon" / "armor"
function enchantGear(id, kind, name) {
  const d = PL[id].d;
  const def = CFG.enchants[kind].find(function (x) { return x.name === name; });
  if (!def) return;
  if (kind === "armor" && !CFG.armors[d.armorTier].set) return notify(id, "先に防具を用意してください", COL.bad);
  const list = d[kind + "Enchants"];
  const next = enchantLevel(list, name) + 1;
  if (next > def.max) return notify(id, def.jp + " は最大レベルです", COL.info);
  if (!spend(id, "coins", def.cost * next)) return notify(id, "コインが足りません (必要 " + def.cost * next + ")", COL.bad);
  setEnchantLevel(list, name, next);
  gearChanged(id);
  sound(id, "magicAccent1");
  notify(id, def.jp + " Lv" + next + " を付与しました", COL.ok);
}

// ============================================================
// 6. ショップ画面 (装備 / エンチャント / ガチャ)
// ============================================================
function shopItem(id, category, key, item) {
  api.createShopItemForPlayer(id, category, key, Object.assign({ canBuy: true }, item));
}

function refreshShop(id) {
  safe("shop", function () {
    const d = PL[id].d;
    const w = CFG.weapons[d.weaponTier], wn = CFG.weapons[d.weaponTier + 1];
    const a = CFG.armors[d.armorTier], an = CFG.armors[d.armorTier + 1];
    shopItem(id, "mpp_gear", "weapon", {
      image: (wn || w).item, sortPriority: 2, customTitle: "武器: " + w.name,
      description: wn ? "次: " + wn.name : "最大ティアです",
      buyButtonText: wn ? "強化 " + wn.cost + "コイン" : "最大", canBuy: !!wn,
    });
    shopItem(id, "mpp_gear", "armor", {
      image: (an || a).set + " Chestplate", sortPriority: 1, customTitle: "防具: " + a.name,
      description: an ? "次: " + an.name + " (5部位一式)" : "最大ティアです",
      buyButtonText: an ? "強化 " + an.cost + "コイン" : "最大", canBuy: !!an,
    });
    let order = 50;
    for (const kind of ["weapon", "armor"]) {
      const jp = kind === "weapon" ? "武器" : "防具";
      for (const def of CFG.enchants[kind]) {
        const lv = enchantLevel(d[kind + "Enchants"], def.name);
        const full = lv >= def.max;
        shopItem(id, "mpp_enchant", kind + ":" + def.name, {
          image: def.name + " Enchantment", sortPriority: order--,
          customTitle: jp + " " + def.jp + " Lv" + lv + "/" + def.max, description: def.desc,
          buyButtonText: full ? "最大" : "付与 " + def.cost * (lv + 1) + "コイン", canBuy: !full,
        });
      }
    }
    const g = CFG.gacha;
    const ev = currentEvent();
    const rateText = function (rates) {
      return Object.keys(g.rarities).map(function (k) { return g.rarities[k].name + " " + (rates ? rates[k] : g.rarities[k].rate) + "%"; }).join(" / ");
    };
    let gachaOrder = 20;
    for (const kind of ["event", "normal"]) for (const times of [1, 10]) for (const cur of ["coins", "gems"]) {
      shopItem(id, "mpp_gacha", kind + ":" + times + ":" + cur, {
        image: cur === "coins" ? "Block of Gold" : "Moonstone", sortPriority: gachaOrder--,
        customTitle: (kind === "event" ? "イベント: " + ev.name + " " : "") + (times === 1 ? "単発" : "10連"),
        description: (kind === "event" ? "ピックアップ " + eventPickupText(ev) + "。" : "") + rateText(kind === "event" ? g.event.rates : null),
        buyButtonText: gachaCost(kind, times, cur) + (cur === "coins" ? "コイン" : "ガチャ石"),
      });
    }
    api.configureShopCategoryForPlayer(id, "mpp_gear", { customTitle: "装備強化", sortPriority: 3 });
    api.configureShopCategoryForPlayer(id, "mpp_enchant", { customTitle: "エンチャント", sortPriority: 2 });
    api.configureShopCategoryForPlayer(id, "mpp_gacha", { customTitle: "モブガチャ", sortPriority: 1 });
  });
}

function openShopAt(id, category) {
  safe("openShop", function () { api.openShop(id, false, category); });
}

function handleShopBuy(id, category, key) {
  readTableEnchants(id);     // ティアが変わる前に、台の効果を取り込んでおく
  if (category === "mpp_gear") return upgradeGear(id, key);
  if (category === "mpp_enchant") {
    const at = key.indexOf(":");
    const kind = key.slice(0, at), name = key.slice(at + 1);
    return enchantGear(id, kind, name);
  }
  if (category === "mpp_gacha") {
    const k = key.split(":");
    return doGacha(id, k[0] === "event" ? "event" : "normal", k[1] === "10" ? 10 : 1, k[2] === "gems" ? "gems" : "coins");
  }
}

// ============================================================
// 7. モブ (所持・性能計算・育成)
// ============================================================
function findMob(d, uid) { return d.mobs.find(function (m) { return m.uid === uid; }) || null; }

function mobTitle(m) { return CFG.mobs[m.typeId].name + " Lv" + m.lv + " ★" + m.stars; }

// 持っている技の一覧。type は isMoveType と同じ ("ult" もある)。珍しい順
function ownedMoves(d, type) { return MOVE_ORDER.filter(function (k) { return ownKey(d.moves, k) && isMoveType(k, type); }); }

// 枠 slot に技を入れる。ほかの枠に付いていたら入れ替える
function setMove(id, m, slot, key) {
  const from = key ? m.moves.indexOf(key) : -1;
  if (from >= 0) m.moves[from] = m.moves[slot];
  m.moves[slot] = key;
  markDirty(id);
  sound(id, "uiClick");
}

// 構成をまとめて決める。plan は3枠の種類
function planMoves(id, m, plan) {
  const d = PL[id].d, used = [];
  const good = mainAttack(m) === "spa" ? "spec" : "phys";     // 攻撃技は得意な方を先に選ぶ
  const best = function (t) { return ownedMoves(d, t).sort(function (a, b) { return moveRank(b) - moveRank(a) || d.moves[b] - d.moves[a]; }); };
  for (const type of plan) {
    const k = best(type === "attack" ? good : type).concat(best(type === "support" ? "hinder" : type), best()).find(function (x) { return used.indexOf(x) < 0; });
    used.push(k || null);
  }
  m.moves = used;
  markDirty(id);
  sound(id, "exp_levelup");
}

// 被りは欠片+1。戻り値 { isNew, mob }
function grantMob(id, typeId) {
  const p = PL[id], d = p.d;
  const owned = d.mobs.find(function (m) { return m.typeId === typeId; });
  markDirty(id);
  if (owned) {
    owned.shards++;
    return { isNew: false, mob: owned };
  }
  const mob = {
    uid: "m_" + d.nextUid++, typeId: typeId, lv: 1, stars: 1, shards: 0,
    statPoints: CFG.growth.startPoints, stats: { hp: 0, atk: 0, spa: 0, def: 0, spd: 0 },
    traitId: pick(Object.keys(CFG.traits)), skillId: pick(ownedMoves(d, "ult")), xp: 0, sorties: 0, kills: 0,   // 出撃回数と、一緒に倒した数
    moves: cleanMoves(d, null),
  };
  d.mobs.push(mob);
  if (!d.party1) d.party1 = mob.uid;           // 初めてのモブは自動で編成する
  if (d.party2.length < 2) d.party2.push(mob.uid);
  if (!p.sel) p.sel = mob.uid;
  return { isNew: true, mob: mob };
}

// 育成を反映した戦闘用の最終性能。passive は主人への常時ボーナス
function getMobStats(m) {
  const def = CFG.mobs[m.typeId], g = CFG.growth, t = CFG.traits[m.traitId], s = CFG.skills[m.skillId];
  const v = {};
  for (const k of STAT_KEYS) {
    v[k] = def.base[k] * (1 + g.perLv[k] * (m.lv - 1)) * (1 + g.perPoint[k] * m.stats[k]) * (t[k + "Mul"] || 1);
    if (k !== "spd") v[k] *= g.starMul[m.stars - 1];
  }
  v.spd *= 1 + (g.starMul[m.stars - 1] - 1) * 0.25;  // 速度は伸びすぎると追従が壊れるため控えめ
  return {
    type: def.type, name: def.name,
    hp: Math.round(v.hp), atk: Math.round(v.atk * 10) / 10, spa: Math.round(v.spa * 10) / 10, def: Math.round(v.def * 10) / 10,
    spd: Math.round(Math.min(v.spd, g.spdCap) * 100) / 100,
    damageTakenMul: 100 / (100 + v.def) * (t.takenMul || 1),
    lifesteal: t.lifesteal || 0, regenPerSec: t.regenPerSec || 0, pinchMul: t.pinchMul || 1, cdMul: t.cdMul || 1, ownerSpeed: t.ownerSpeed || 0,
    skillMul: (t.skillMul || 1) * (1 + (m.stars - 1) * 0.05),
    passive: { hp: Math.round(Math.min(30, v.hp / 30)), deal: Math.min(0.15, Math.max(v.atk, v.spa) / 600), take: Math.min(0.15, v.def / 700) },
    skillId: m.skillId, skillCdMs: Math.round(s.cdMs * (t.cdMul || 1)),
  };
}

// そのモブの主力になる攻撃: 付けている技に多い方。同じなら基礎値の高い方
function mainAttack(m) {
  const n = function (t) { return m.moves.filter(function (k) { return k && moveType(k) === t; }).length; };
  const base = CFG.mobs[m.typeId].base, d = n("spec") - n("phys") || base.spa - base.atk;
  return d > 0 ? "spa" : "atk";
}
// 割り振る前の値。レベルと★で伸びる
function baseStats(m) { return getMobStats(Object.assign({}, m, { stats: { hp: 0, atk: 0, spa: 0, def: 0, spd: 0 } })); }

// 強さの目安。体力、守り、主力の攻撃、速さをまとめた1つの数
function mobPower(m) {
  const s = getMobStats(m);
  return Math.round(10 * Math.sqrt(s.hp / s.damageTakenMul * s[mainAttack(m)] * s.spd));
}

// count = 1 / 2 (連れ歩きモード)。編成中モブの配列を返す
function getParty(id, count) {
  const d = PL[id].d;
  return (count === 2 ? d.party2 : [d.party1]).map(function (u) { return findMob(d, u); }).filter(Boolean);
}

function levelCost(lv) { return Math.round(15 + 4 * lv + 0.12 * lv * lv); }

// 「HP 95→97 / 物攻 9.2→9.4」のように、伸びた基礎値だけを並べる
function growthText(before, m) {
  const now = baseStats(m);
  return STAT_KEYS.filter(function (k) { return now[k] !== before[k]; }).map(function (k) { return STAT_NAMES[k] + " " + before[k] + "→" + now[k]; }).join(" / ") || "変化なし";
}

function levelUp(id, m, times) {
  const p = PL[id], old = baseStats(m);
  let done = 0, paid = 0;
  while (done < times && m.lv < CFG.growth.maxLv) {
    const cost = levelCost(m.lv);
    if (!spend(id, "coins", cost)) break;
    m.lv++;
    m.statPoints += CFG.growth.pointsPerLv;
    done++;
    paid += cost;
  }
  if (!done) {
    return tell(id, m.lv >= CFG.growth.maxLv ? "最大レベルです" : "コインが足りません (必要 " + levelCost(m.lv) + " / 所持 " + p.d.coins + ")", COL.bad);
  }
  sound(id, "exp_levelup");
  tell(id, mobTitle(m) + " になりました (-" + paid + "コイン)\n基礎値: " + growthText(old, m) + "\n自由に振れるポイント +" + done * CFG.growth.pointsPerLv, COL.ok);
}

// 戦闘で得る経験値。試合中は p.b.gain にため、試合が終わったときに payXp がまとめて渡す
function xpNeed(lv) { return Math.round(20 + 5 * lv + 0.15 * lv * lv); }
// 戻り値は1体ごとの結果の文
function giveMobXp(id, mobs, amount) {
  const out = [];
  for (const m of mobs) {
    const name = CFG.mobs[m.typeId].name;
    if (m.lv >= CFG.growth.maxLv) {
      out.push(name + ": 最大レベル");
      continue;
    }
    m.xp += amount;
    const before = m.lv, old = baseStats(m);
    while (m.lv < CFG.growth.maxLv && m.xp >= xpNeed(m.lv)) {
      m.xp -= xpNeed(m.lv);
      m.lv++;
      m.statPoints += CFG.growth.pointsPerLv;
    }
    if (m.lv === before) out.push(name + ": Lv" + m.lv + " 経験値 " + m.xp + " / " + xpNeed(m.lv));
    else out.push(name + ": Lv" + before + " → Lv" + m.lv + "  基礎値 " + growthText(old, m) + "  ポイント+" + (m.lv - before) * CFG.growth.pointsPerLv);
    if (m.lv > before && api.playerIsInGame(id)) sound(id, "exp_levelup");
  }
  markDirty(id);
  return out;
}
// 試合の終わり (ロビーへ戻る、倒れる、決着) に、倒した数などで決まった経験値を渡す
function payXp(id, quitting) {
  const p = PL[id], g = p && p.b && p.b.gain;
  if (!g || !g.xp) return;
  p.b.gain = newGain();
  const lines = giveMobXp(id, p.b.party.map(function (s) { return s.mob; }), g.xp);
  if (!quitting) tell(id, "試合結果: 倒した数 " + g.kills + (g.note ? " / " + g.note : "") + " → 経験値 +" + g.xp + "\n" + lines.join("\n"), COL.ok);
}
function newGain() { return { xp: 0, kills: 0, note: "" }; }

function shardNeed(m) {
  return m.stars >= CFG.growth.maxStars ? 0 : CFG.gacha.rarities[CFG.mobs[m.typeId].rarity].shards[m.stars - 1];
}

function limitBreak(id, m) {
  const need = shardNeed(m);
  if (!need) return tell(id, "すでに★5です", COL.info);
  if (m.shards < need) return tell(id, "欠片が足りません (" + m.shards + "/" + need + ")", COL.bad);
  m.shards -= need;
  m.stars++;
  markDirty(id);
  sound(id, "trumpetFlare");
  tell(id, CFG.mobs[m.typeId].name + " が★" + m.stars + " に限界突破しました", COL.gold);
}

// amount がマイナスなら、振った分や基礎値を削ってポイントに戻す
function addStat(id, m, key, amount) {
  if (amount < 0) {
    const back = Math.min(-amount, m.stats[key] - CFG.growth.minPoint);
    if (back <= 0) return tell(id, STAT_NAMES[key] + " はこれ以上減らせません", COL.bad);
    m.statPoints += back;
    m.stats[key] -= back;
    markDirty(id);
    return sound(id, "uiClick");
  }
  const n = Math.min(amount, m.statPoints);
  if (n <= 0) return tell(id, "ポイントがありません。「振る量」を減らす側にすると、ほかの能力から回せます", COL.bad);
  m.statPoints -= n;
  m.stats[key] += n;
  markDirty(id);
  sound(id, "uiClick");
}

function randomStats(id, m) {
  if (m.statPoints <= 0) return tell(id, "能力値ポイントがありません", COL.bad);
  while (m.statPoints > 0) {
    m.stats[pick(STAT_KEYS)]++;
    m.statPoints--;
  }
  markDirty(id);
  sound(id, "harp_pling");
  tell(id, "ランダム振り分け: " + STAT_KEYS.map(function (k) { return STAT_NAMES[k] + " " + m.stats[k]; }).join(" / "), COL.ok);
}

// 総合力が一番伸びる能力へ1ポイントずつ振る
function bestStats(id, m) {
  if (m.statPoints <= 0) return tell(id, "能力値ポイントがありません", COL.bad);
  const g = CFG.growth, sub = mainAttack(m) === "atk" ? "spa" : "atk";      // 付けている技で使わない方の攻撃には振らない
  while (m.statPoints > 0) {
    let best = null, top = -1;
    for (const k of STAT_KEYS) {
      if (k === sub) continue;
      const s = getMobStats(m);
      if (k === "spd" && s.spd >= g.spdCap) continue;
      // 1ポイントで何割伸びるか。守りは「受けるダメージ」に効く割合に直す
      let gain = g.perPoint[k] / (1 + g.perPoint[k] * m.stats[k]);
      if (k === "def") gain *= s.def / (100 + s.def);
      if (gain > top) { top = gain; best = k; }
    }
    m.stats[best]++;
    m.statPoints--;
  }
  markDirty(id);
  sound(id, "exp_levelup");
  tell(id, CFG.mobs[m.typeId].name + " のおすすめ振り: " + STAT_KEYS.map(function (k) { return STAT_NAMES[k] + " " + m.stats[k]; }).join(" / "), COL.ok);
}

// 総合力の高い順に、1体用と2体用の両方を組む
function bestParty(id) {
  const d = PL[id].d, list = d.mobs.slice().sort(function (a, b) { return mobPower(b) - mobPower(a); });
  d.party1 = list[0].uid;
  d.party2 = list.slice(0, 2).map(function (m) { return m.uid; });
  markDirty(id);
  sound(id, "exp_levelup");
  tell(id, "おすすめ編成: " + list.slice(0, 2).map(function (m) { return CFG.mobs[m.typeId].name; }).join(" と "), COL.ok);
}

function resetStats(id, m) {
  for (const k of STAT_KEYS) {
    m.statPoints += m.stats[k];
    m.stats[k] = 0;
  }
  markDirty(id);
  sound(id, "uiClick");
  tell(id, "振り分けをリセットしました (残り " + m.statPoints + "ポイント)", COL.ok);
}

// field: "traitId" / "skillId"。key を省略するとランダム
function setMobChoice(id, m, field, key) {
  const table = field === "traitId" ? CFG.traits : CFG.skills;
  const keys = field === "traitId" ? Object.keys(table) : ownedMoves(PL[id].d, "ult");
  const isRandom = !key;
  if (isRandom) key = pick(keys.filter(function (k) { return k !== m[field]; })) || m[field];
  m[field] = key;
  markDirty(id);
  sound(id, isRandom ? "harp_pling" : "uiClick");
  tell(id, (field === "traitId" ? "特性" : "必殺技") + (isRandom ? " (ランダム決定)" : "") + ": " + table[key].name + " - " + table[key].desc, COL.ok);
}

// ============================================================
// 8. ガチャ
// ============================================================
const MOBS_BY_RARITY = {};
for (const k in CFG.mobs) {
  const r = CFG.mobs[k].rarity;
  (MOBS_BY_RARITY[r] = MOBS_BY_RARITY[r] || []).push(k);
}

// rates を渡すとその確率で抽選する (イベントガチャ用)。天井の回数は共通
function rollRarity(d, rates) {
  d.pity++;
  d.pityEpic++;
  const minOrder = d.pity >= CFG.gacha.pityLegendary ? 3 : d.pityEpic >= CFG.gacha.pityEpic ? 2 : 0;
  const table = CFG.gacha.rarities;
  const rate = function (k) { return rates ? rates[k] : table[k].rate; };
  const keys = Object.keys(table).filter(function (k) { return table[k].order >= minOrder; });
  let roll = Math.random() * keys.reduce(function (s, k) { return s + rate(k); }, 0);
  let hit = keys[keys.length - 1];
  for (const k of keys) {
    roll -= rate(k);
    if (roll < 0) { hit = k; break; }
  }
  if (table[hit].order >= 2) d.pityEpic = 0;
  if (table[hit].order >= 3) d.pity = 0;
  return hit;
}

// 開催中のイベント。時刻だけで決まるので、どのロビーでも同じになる
function currentEvent() {
  const E = CFG.gacha.event;
  return E.list[Math.floor(api.now() / E.periodMs) % E.list.length];
}
function eventPickupText(ev) {
  return ev.pickup.map(function (k) { return CFG.mobs[k].name; }).join(" / ");
}

// 1回分の抽選。戻り値はモブの種類
function rollMob(d, kind) {
  if (kind !== "event") return pick(MOBS_BY_RARITY[rollRarity(d)]);
  const E = CFG.gacha.event, ev = currentEvent();
  let rarity = rollRarity(d, E.rates), hit;
  if (++d.pityEvent >= E.pity) {                  // イベント天井: 目玉モブが確定
    hit = ev.pickup[0];
    d.pity = d.pityEpic = 0;
  } else {
    const featured = ev.pickup.filter(function (k) { return CFG.mobs[k].rarity === rarity; });
    hit = featured.length && Math.random() < E.pickupShare ? pick(featured) : pick(MOBS_BY_RARITY[rarity]);
  }
  if (hit === ev.pickup[0]) d.pityEvent = 0;
  return hit;
}

function gachaCost(kind, times, currency) {
  if (kind === "move") return CFG.gacha.move.cost10;
  const g = kind === "event" ? CFG.gacha.event : CFG.gacha;
  return currency === "gems" ? (times === 10 ? g.gemCost10 : g.gemCost1) : (times === 10 ? g.cost10 : g.cost1);
}

// 技ガチャ1回分。同じ技なら技Lvが上がり、最大ならコインを返す
// 技の一覧に並べる順 (珍しい順)
const MOVE_ORDER = Object.keys(CFG.moves).concat(Object.keys(CFG.skills)).sort(function (a, b) { return moveRank(b) - moveRank(a); });
function moveRank(k) { return CFG.gacha.rarities[moveDef(k).rarity].order; }
const MOVES_BY_RARITY = {};
for (const k of Object.keys(CFG.moves).concat(Object.keys(CFG.skills))) {
  const r = moveDef(k).rarity;
  (MOVES_BY_RARITY[r] = MOVES_BY_RARITY[r] || []).push(k);
}
function inNormalGacha(k) { return !moveDef(k).only; }
// special = 技ガチャ。普通のガチャでは only の技が出ず、技ガチャの天井も進まない
function drawMove(id, special) {
  const d = PL[id].d, table = CFG.gacha.rarities, sure = special && ++d.pityMove >= CFG.gacha.move.pity;
  const pool = function (r) { return MOVES_BY_RARITY[r].filter(function (k) { return special || inNormalGacha(k); }); };
  const keys = Object.keys(table).filter(function (r) { return pool(r).length && (!sure || table[r].order >= 2); });
  let roll = Math.random() * keys.reduce(function (a, k) { return a + table[k].rate; }, 0);
  const rarity = keys.find(function (k) { return (roll -= table[k].rate) < 0; }) || keys[0];
  if (special && table[rarity].order >= 2) d.pityMove = 0;
  const key = pick(pool(rarity)), def = moveDef(key), lv = d.moves[key] || 0;
  let note = "新規入手";
  if (lv >= CFG.moveRule.maxLv) {
    d.coins += CFG.moveRule.refund;
    note = "技Lv最大: " + CFG.moveRule.refund + "コイン返却";
  } else {
    d.moves[key] = lv + 1;
    if (lv) note = "技Lv" + (lv + 1) + " になった";
  }
  return { name: def.name, rarity: table[rarity], isNew: !lv, note: MOVE_TYPE_NAMES[moveType(key)] + (def.el ? " " + ELEMENTS[def.el].name : "") + " / " + note };
}

// kind: "normal" / "event" / "move"
function doGacha(id, kind, times, currency) {
  const p = PL[id], g = CFG.gacha, now = api.now();
  if (kind === "move") times = 10;
  if (p.show) {                                   // 演出中にもう一度押したら結果まで飛ばす
    if (now - p.show.at > 800) finishShow(id, true);
    return;
  }
  if (now < p.gachaUntil) return;
  p.gachaUntil = now + g.cooldownMs;
  const cost = gachaCost(kind, times, currency), unit = currency === "gems" ? "ガチャ石" : "コイン";
  if (!spend(id, currency, cost)) {
    return notify(id, unit + "が足りません (必要 " + cost + " / 所持 " + p.d[currency] + ")", COL.bad);
  }
  const results = [];
  for (let i = 0; i < times; i++) {
    if (kind === "move" || (kind === "normal" && p.d.mobs.length && Math.random() < g.moveShare)) {
      results.push(drawMove(id, kind === "move"));
      continue;
    }
    const typeId = rollMob(p.d, kind), def = CFG.mobs[typeId], res = grantMob(id, typeId);
    results.push({ name: def.name, rarity: g.rarities[def.rarity], isNew: res.isNew, shards: res.mob.shards });
  }
  const msg = [(kind === "event" ? currentEvent().name + " " : kind === "move" ? "技ガチャ " : "ガチャ ") + times + "回の結果\n"];
  for (const r of results) {
    msg.push({ str: "[" + r.rarity.name + "] " + r.name, style: { color: r.rarity.color } });
    if (r.note) msg.push(" " + r.note + "\n");
    else msg.push(r.isNew ? " 新規入手\n" : " 所持済み: 欠片+1 (計" + r.shards + ")\n");
  }
  if (kind === "move") msg.push({ str: "Epic以上確定まで " + (g.move.pity - p.d.pityMove) + "回。技は育成メニューの「技の構成」で付けられます", style: { color: COL.dim } });
  else msg.push({ str: "Epic以上確定まで " + (g.pityEpic - p.d.pityEpic) + "回 / Legendary以上確定まで " + (g.pityLegendary - p.d.pity) + "回" +
    (kind === "event" ? " / " + CFG.mobs[currentEvent().pickup[0]].name + "確定まで " + (g.event.pity - p.d.pityEvent) + "回" : ""), style: { color: COL.dim } });
  savePlayer(id);   // 抽選結果は即保存 (入り直しによる引き直しや、演出中の退出による損を防ぐ)
  updateHud(id);
  startShow(id, kind === "event" || kind === "move" ? kind : times === 10 ? "ten" : "single", results, msg);
}

// ---------- ガチャ演出 ----------
// p.show = { at, best, msg, orbs, handle }。結果は抽選済みなので、途中で終わっても損はしない
const RARITY_BY_ORDER = Object.keys(CFG.gacha.rarities).map(function (k) { return CFG.gacha.rarities[k]; }).sort(function (a, b) { return a.order - b.order; });
const RAINBOW = [[255, 70, 70], [255, 170, 40], [255, 240, 70], [80, 255, 120], [70, 190, 255], [190, 90, 255]];

function tint(id, rgb, alpha) {
  safe("tint", function () {
    if (rgb) api.setClientOption(id, "cameraTint", [rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, alpha]);
    else api.setClientOptionToDefault(id, "cameraTint");
  });
}

function startShow(id, machine, results, msg) {
  const p = PL[id];
  const best = results.reduce(function (a, b) { return b.rarity.order > a.rarity.order ? b : a; });
  const show = p.show = { at: api.now(), best: best, msg: msg, orbs: [], handle: FIX.handles[machine] };
  // 出撃中やロビーの外から引いたときは結果だけ出す
  if (!FIX.ready || p.mode || areaAt(api.getPosition(id)) !== "lobby") return finishShow(id, true);
  const base = toWorld("lobby", CFG.areas.lobby.gacha[machine]);
  const out = [base[0], base[1] + 0.75, base[2] + 1.75];
  const top = best.rarity.order;
  const step = function (ms, fn) {
    later(ms, function () { if (PL[id] === p && p.show === show) safe("gachaShow", fn); });
  };
  const addOrb = function (rarity, to) {
    const mesh = meshCount("capsule") < CFG.gacha.maxShowMeshes
      ? makeMesh("capsule:" + id, "Box", orbOpts(rarity, 0.5), out) : null;
    const orb = { id: mesh, to: to, from: out, born: api.now() };
    show.orbs.push(orb);
    return orb;
  };

  sound(id, "suspenseRiser", results.length > 1 ? 1 : 1.3);
  bigText(id, machine === "event" ? currentEvent().name : (machine === "move" ? "技ガチャ" : results.length > 1 ? "10連ガチャ" : "ガチャ"), 450, COL.white);
  burst([base[0], base[1] + 2.4, base[2]], [255, 255, 255], 30, 0.3, "glint", 1.2);
  // Legendary 以上の6割で、始まった直後に予告が入る
  if (top >= 3 && Math.random() < 0.6) {
    step(500, function () {
      sound(id, "ominousBellHit");
      bigText(id, "激アツ", 600, COL.bad);
      tint(id, [255, 40, 40], 0.25);
      burst([base[0], base[1] + 3, base[2]], [255, 60, 40], 80, 0.5, "generic_2", 1.5);
    });
    step(1000, function () { tint(id); });
  }

  let t = 700;
  const shown = [];
  if (results.length === 1) {
    step(t, function () {
      soundAt(out, "pickUp");
      shown.push(addOrb(RARITY_BY_ORDER[0], [base[0], base[1] + 2.4, base[2] + 2.6]));
    });
    t += 600;
  } else {
    // 良いものほど後に開く
    const sorted = results.slice().sort(function (a, b) { return a.rarity.order - b.rarity.order; });
    for (let i = 0; i < sorted.length; i++) {
      step(t + i * 70, function () {
        soundAt(out, "pickUp", 0.9 + i * 0.06);
        shown.push(addOrb(RARITY_BY_ORDER[0], [base[0] + (i % 5 - 2) * 0.8, base[1] + 3.1 - Math.floor(i / 5) * 0.9, base[2] + 2.6]));
      });
    }
    t += 1200;
    for (let i = 0; i < sorted.length - 1; i++) {
      step(t, function () {
        const r = sorted[i].rarity, orb = shown[i];
        paintOrb(orb, r, 0.6);
        burst(orb.to, r.rgb, 18 + r.order * 18, 0.3, r.order >= 2 ? "glint" : null, 0.3);
        soundAt(orb.to, r.order >= 3 ? "trumpetFlare" : r.order === 2 ? "magicAccent2" : "harp_pling", 0.8 + i * 0.08);
        if (r.order >= 3) {
          tint(id, r.rgb, 0.2);
          fireworks(base, r.order, 3);
        }
      });
      t += sorted[i].rarity.order >= 3 ? 700 : 230;
    }
    step(t, function () { tint(id); });
    t += 250;
  }

  // 最後の1個: レア度の数だけ昇格していく
  for (let o = 1; o <= top; o++) {
    step(t, function () {
      const r = RARITY_BY_ORDER[o], orb = shown[shown.length - 1];
      paintOrb(orb, r, 0.5 + o * 0.12);
      burst(orb.to, r.rgb, 30 + o * 15, 0.35, "glint", 0.4);
      sound(id, "magicAccent" + o, 0.9 + o * 0.1);
      bigText(id, "昇格 " + r.name, 400, r.color);
    });
    t += 480 + o * 70;
  }
  if (top >= 3) {                                 // 開く直前のため
    step(t, function () {
      sound(id, "suspenseRiser", 1.6);
      tint(id, [0, 0, 0], 0.45);
    });
    t += 900;
  }
  step(t, function () { grandReveal(id, best, shown[shown.length - 1], base); });
  if (top >= 1) step(t + 350, function () { tint(id, best.rarity.rgb, 0.12); });
  step(t + 700, function () { tint(id); });
  step(t + [700, 900, 1300, 2300, 3300][top], function () { finishShow(id, false); });
}

function orbOpts(rarity, size) {
  return { width: size, height: size, depth: size, diffuseColor: rarity.rgb, emissiveColor: rarity.rgb };
}
function paintOrb(orb, rarity, size) {
  if (orb.id !== null) reshapeMesh(orb.id, "Box", orbOpts(rarity, size));
}

// 花火を times 発、時間差で打ち上げる。Mythic は虹色
function fireworks(base, order, times) {
  for (let i = 0; i < times; i++) {
    later(i * 220, function () {
      const ang = i * 2.4, at = [base[0] + Math.cos(ang) * 3.5, base[1] + 4.5 + i % 3, base[2] + 1 + Math.sin(ang) * 3];
      burst(at, order >= 4 ? RAINBOW[i % RAINBOW.length] : RARITY_BY_ORDER[order].rgb, 70, 0.4, i % 2 ? "glint" : "square_particle", 0.3);
      soundAt(at, i % 3 ? "firecracker1" : "cannonFire1", 1 + i % 3 * 0.15);
    });
  }
}

function grandReveal(id, best, orb, base) {
  const r = best.rarity, o = r.order;
  paintOrb(orb, r, 0.7 + o * 0.15);
  burst(orb.to, r.rgb, 40 + o * 40, 0.3 + o * 0.08, o >= 2 ? "glint" : null, 0.4 + o * 0.15);
  bigText(id, r.name.toUpperCase(), 1000 + o * 400, r.color);
  safe("gachaName", function () {
    api.queueMiddleTextLower(id, [{ str: (best.isNew ? "NEW " : "") + best.name, style: { color: r.color } }], 1000 + o * 400);
  });
  sound(id, ["harp_pling", "magicAccent1", "levelup", "trumpetFlare", "trumpetFlare"][o]);
  if (!o) return;
  tint(id, r.rgb, 0.12 + o * 0.06);
  // 光の柱: Epic 1本、Legendary 3本、Mythic 5本
  const pillars = [0, 0, 1, 3, 5][o];
  for (let i = 0; i < pillars && meshCount("capsule") < CFG.gacha.maxShowMeshes; i++) {
    const rgb = o >= 4 ? RAINBOW[i] : r.rgb;
    makeMesh("capsule:" + id, "Box", { width: 0.35, height: 9, depth: 0.35, diffuseColor: rgb, emissiveColor: rgb },
      [base[0] + (i - (pillars - 1) / 2) * 1.6, base[1] + 4.5, base[2] - 1.8]);
  }
  if (o < 3) return;
  sound(id, "crowdCheer");
  soundAt(base, "cannonFire1");
  fireworks(base, o, o >= 4 ? 14 : 8);
}

function finishShow(id, skipped) {
  const p = PL[id], show = p.show;
  if (!show) return;
  const r = show.best.rarity;
  p.show = null;
  p.gachaUntil = api.now() + CFG.gacha.cooldownMs;
  removeGroup("capsule:" + id);
  if (show.handle) safe("handle", function () { api.setEntityRotation(show.handle, 0, 0, 0); });
  if (FIX.ready) tint(id);
  if (skipped) {
    bigText(id, r.name.toUpperCase() + " " + show.best.name, 900, r.color);
    sound(id, r.order >= 3 ? "trumpetFlare" : "harp_pling");
  }
  api.sendMessage(id, show.msg);
  if (r.order >= 3) {
    api.broadcastMessage("[" + r.name + "] " + api.getEntityName(id) + " が " + show.best.name + " を引き当てました!", { color: r.color, fontWeight: 700 });
  }
  if (p.menu) renderMenu(id);
}

// カプセルを取り出し口から浮かせて回す。ハンドルも回す
function showTick() {
  const now = api.now();
  for (const id in PL) {
    const show = PL[id].show;
    if (!show) continue;
    const sec = (now - show.at) / 1000;
    if (show.handle) api.setEntityRotation(show.handle, 0, 0, sec * 7);
    show.orbs.forEach(function (orb, i) {
      if (orb.id === null) return;
      const k = clamp((now - orb.born) / 400, 0, 1), y = Math.sin(sec * 4 + i) * 0.08;
      placeMesh(orb.id, [orb.from[0] + (orb.to[0] - orb.from[0]) * k, orb.from[1] + (orb.to[1] - orb.from[1]) * k + y, orb.from[2] + (orb.to[2] - orb.from[2]) * k]);
      api.setEntityRotation(orb.id, 0, sec * 4, 0);
    });
  }
}

// ============================================================
// 9. ロビーの設置物 (ガチャマシン / NPC / 看板 / 展示台)
// ============================================================
const FIX = { ready: false, gacha: {}, handles: {}, eventSign: null, eventName: "", gates: {}, duel: {}, npcGear: null, npcEnchant: null, podium: [], rankSig: [] };
const LOBBY_MARK = "Block of Moonstone";   // ガチャ台の真下。このブロックの有無で建築済みかを判断する

// body = 本体の色、capsules = 中のカプセル数
function gachaParts(body, capsules) {
  const c = {
    red: body, dark: [35, 38, 52], gold: [255, 200, 60], white: [245, 245, 250],
  };
  const box = function (x, y, z, w, h, d, color, glow) {
    return { type: "Box", at: [x, y, z], opts: Object.assign({ width: w, height: h, depth: d, diffuseColor: color }, glow ? { emissiveColor: color } : {}) };
  };
  const parts = [
    box(0, 0.6, 0, 2.6, 1.2, 2.6, c.red),                 // 土台
    box(0, 0.06, 0, 2.9, 0.12, 2.9, c.gold),              // 台座の縁
    box(0, 1.27, 0, 2.7, 0.14, 2.7, c.gold),              // 帯
    box(0, 0.62, 1.34, 1.1, 0.8, 0.12, c.dark),           // 取り出し口
    box(0, 0.18, 1.52, 1.3, 0.12, 0.5, c.white),          // 受け皿
    box(0.95, 0.75, 1.36, 0.4, 0.4, 0.14, c.gold),        // ハンドルの軸
    box(0.95, 1.06, 1.46, 0.12, 0.62, 0.1, c.white),      // ハンドル (下端の軸を中心に回る)
    { type: "BloxdBlock", at: [0, 2.35, 0], opts: { blockName: "Glass", size: [2.4, 2, 2.4] } },   // ガラスケース
    box(0, 3.45, 0, 2.7, 0.2, 2.7, c.gold),               // 天板の縁
    box(0, 3.75, 0, 2.2, 0.4, 2.2, c.red),                // 屋根
    box(0, 4.2, 0, 0.6, 0.6, 0.6, c.gold, true),          // 頂上の飾り
  ];
  const order = ["common", "rare", "epic", "legendary", "mythic"];
  for (let i = 0; i < capsules; i++) {                    // カプセル
    const layer = Math.floor(i / 6), ang = (i % 6) * Math.PI / 3 + layer * 0.5;
    const rad = layer ? 0.42 : 0.72;
    parts.push(box(Math.cos(ang) * rad, 1.62 + layer * 0.46, Math.sin(ang) * rad, 0.4, 0.4, 0.4, CFG.gacha.rarities[order[i % 5]].rgb, i % 5 === 4));
  }
  return parts;
}

function createFixtures() {
  const L = CFG.areas.lobby;
  removeGroup("fixture");
  FIX.gacha = {};
  FIX.gates = {};
  FIX.duel = {};
  FIX.podium = [];
  FIX.rankSig = [];
  FIX.handles = {};
  const machines = {
    single: { body: [205, 45, 55], capsules: 6, title: "単発ガチャ", sub: "クリック " + CFG.gacha.cost1 + "コイン", prompt: "単発ガチャ (" + CFG.gacha.cost1 + "コイン)" },
    event: { body: [120, 50, 190], capsules: 12, title: "イベントガチャ", sub: "", prompt: "イベントガチャ (" + CFG.gacha.event.cost1 + "コイン / しゃがみで10連)" },
    move: { body: [25, 150, 120], capsules: 5, title: "技ガチャ (10連)", sub: "クリック " + CFG.gacha.move.cost10 + "コイン", prompt: "技ガチャ10連 (" + CFG.gacha.move.cost10 + "コイン)" },
    ten: { body: [35, 95, 215], capsules: 10, title: "10連ガチャ", sub: "クリック " + CFG.gacha.cost10 + "コイン", prompt: "10連ガチャ (" + CFG.gacha.cost10 + "コイン)" },
  };
  for (const key in machines) {
    const m = machines[key], g = toWorld("lobby", L.gacha[key]);
    // 当たり判定。3台になる前に建築したロビーにも足りない分を置く
    const x = g[0] - 1, z = g[2] - 1;
    if (api.getBlock(x, g[1], z) === "Air") safe("gachaBlock", function () { api.setBlockRect([x, g[1], z], [x + 1, g[1] + 3, z + 1], "Invisible Solid"); });
    gachaParts(m.body, m.capsules).forEach(function (part, i) {
      const id = makeMesh("fixture", part.type, part.opts, [g[0] + part.at[0], g[1] + part.at[1], g[2] + part.at[2]]);
      if (id === null) return;
      if (i < 11) {
        FIX.gacha[id] = key;
        setInteractAll(id, m.prompt);
      }
      if (i === 6) FIX.handles[key] = id;
      if (i !== 10) return;
      setLabelAll(id, m.title, m.sub, COL.gold);
      if (key === "event") FIX.eventSign = id;
    });
  }
  FIX.eventName = "";
  updateEventSign();

  const npc = function (cfg, head, title, sub, prompt, color) {
    const id = makeMesh("fixture", "Person", { size: 1, pose: "standing", textures: { head: head } }, toWorld("lobby", cfg.pos));
    if (id === null) return null;
    api.setTargetedPlayerSettingForEveryone(id, "lockHeadToBody", true, true);
    api.setEntityRotation(id, 0, cfg.yaw, 0);
    setInteractAll(id, prompt);
    setLabelAll(id, title, sub, color);
    return id;
  };
  FIX.npcGear = npc(L.npcGear, "trader_black", "装備強化", "武器と防具のティアを上げる", "装備を強化する", "#ffb066");
  FIX.npcEnchant = npc(L.npcEnchant, "wizard", "エンチャント", "好きな効果を選んで付ける", "エンチャントする", "#d6a0ff");

  const sign = function (at, size, block, title, sub, color) {
    const id = makeMesh("fixture", "BloxdBlock", { blockName: block, size: size }, toWorld("lobby", at));
    if (id !== null) setLabelAll(id, title, sub, color);
    return id;
  };
  L.gates.forEach(function (gate, i) {
    const id = sign([gate.x + 0.5, 4.1, -13.9], [2.6, 0.5, 0.15], gate.color + " Concrete", (i + 1) + ". " + CFG.modes[gate.mode].name, "色の床に乗るかクリックで出撃");
    if (id === null) return;
    FIX.gates[id] = gate.mode;
    setInteractAll(id, "出撃する");
  });
  L.podium.forEach(function (pos, i) {
    FIX.podium.push(sign([pos[0] - 1.6, pos[1] - 0.5, pos[2]], [0.1, 0.5, 1.4], ["Block of Gold", "Block of Iron", "Orange Baked Clay"][i], (i + 1) + "位", "トップランカー", CFG.podiumColors[i].css));
  });
  if (getBuilt().duel) {
    CFG.areas.duel.signs.forEach(function (at, i) {
      const id = makeMesh("fixture", "BloxdBlock", { blockName: ["Blue Concrete", "Purple Concrete"][i], size: [2.4, 1, 0.2] }, toWorld("duel", at));
      if (id === null) return;
      FIX.duel[id] = i + 1;
      setInteractAll(id, (i + 1) + "体戦の対戦相手を探す");
      setLabelAll(id, (i + 1) + "体戦に参加", "クリック / !duel " + (i + 1), COL.white);
    });
  }
  FIX.ready = true;
  refreshPodium();
}

// イベントが入れ替わったら看板とショップを書き換える
function updateEventSign() {
  const ev = currentEvent();
  if (!FIX.eventSign || FIX.eventName === ev.name) return;
  FIX.eventName = ev.name;
  setLabelAll(FIX.eventSign, "イベントガチャ: " + ev.name, "ピックアップ " + eventPickupText(ev) + " / クリック " + CFG.gacha.event.cost1 + "コイン / しゃがみで10連", ev.color);
  for (const id in PL) refreshShop(id);
}

function tryCreateFixtures() {
  if (FIX.ready) return updateEventSign();
  if (BUILD) return;
  const m = toWorld("lobby", [0, 0, 0]);
  if (api.getBlock(m[0], m[1], m[2]) !== LOBBY_MARK) return;   // 未ロード("Unloaded")か未建築
  for (const key in CFG.areas.lobby.gacha) {
    const g = toWorld("lobby", CFG.areas.lobby.gacha[key]);
    if (!api.isBlockInLoadedChunk(g[0] - 1, g[1], g[2] - 1) || !api.isBlockInLoadedChunk(g[0], g[1], g[2])) return;
  }
  createFixtures();
}

// 右クリックされたブロックがどのガチャ台か (なければ null)
function gachaAt(x, y, z) {
  if (typeof x !== "number") return null;
  return Object.keys(CFG.areas.lobby.gacha).find(function (key) {
    const g = toWorld("lobby", CFG.areas.lobby.gacha[key]);
    return x >= g[0] - 1 && x <= g[0] && z >= g[2] - 1 && z <= g[2] && y >= g[1] && y <= g[1] + 3;
  }) || null;
}

// ============================================================
// 10. ワールド自動建築 (!buildworld)
// ============================================================
let BUILD = null;
let builtAreas = null;   // { lobby: 1, ffa1: 1, ... }

function getBuilt() {
  if (!builtAreas) {
    const raw = safe("built", function () { return api.getLobbyDbValue(CFG.save.builtKey); });
    builtAreas = safe("builtParse", function () { return raw ? JSON.parse(raw) : {}; }) || {};
  }
  return builtAreas;
}

// エリア中心からの相対座標で設計図を書くための道具
function planner(areaKey) {
  const area = CFG.areas[areaKey], o = area.origin, h = area.half, ops = [], seen = {};
  const M = CFG.build.maxRect;
  const B = {
    room: area.room,
    r: function (x1, y1, z1, x2, y2, z2, block) {
      const lo = [Math.min(x1, x2), Math.min(y1, y2), Math.min(z1, z2)];
      const hi = [Math.max(x1, x2), Math.max(y1, y2), Math.max(z1, z2)];
      const key = lo.join() + "|" + hi.join() + "|" + block;
      if (seen[key]) return;          // 左右対称の処理で重なった同一指定は省く
      seen[key] = true;
      // setBlockRect は1回に置ける数に上限がある (実機で360) ので、高さを減らして収める
      const flat = Math.min(M[0], hi[0] - lo[0] + 1) * Math.min(M[2], hi[2] - lo[2] + 1);
      const stepY = clamp(Math.floor(CFG.build.maxBlocks / flat), 1, M[1]);
      for (let y = lo[1]; y <= hi[1]; y += stepY) {
        for (let x = lo[0]; x <= hi[0]; x += M[0]) {
          for (let z = lo[2]; z <= hi[2]; z += M[2]) {
            ops.push({
              area: areaKey, block: block,
              a: [o[0] + x, o[1] + y, o[2] + z],
              b: [o[0] + Math.min(x + M[0] - 1, hi[0]), o[1] + Math.min(y + stepY - 1, hi[1]), o[2] + Math.min(z + M[2] - 1, hi[2])],
            });
          }
        }
      }
    },
    // x と z の両方で鏡写しにして4か所へ置く
    s4: function (x1, y1, z1, x2, y2, z2, block) {
      B.r(x1, y1, z1, x2, y2, z2, block);
      B.r(-1 - x1, y1, z1, -1 - x2, y2, z2, block);
      B.r(x1, y1, -1 - z1, x2, y2, -1 - z2, block);
      B.r(-1 - x1, y1, -1 - z1, -1 - x2, y2, -1 - z2, block);
    },
    // 外周の壁
    ring: function (d, y1, y2, block) {
      const a = -h + d, b = h - 1 - d;
      B.r(a, y1, a, b, y2, a, block);
      B.r(a, y1, b, b, y2, b, block);
      B.r(a, y1, a, a, y2, b, block);
      B.r(b, y1, a, b, y2, b, block);
    },
    // 整地 + 床 + 外周壁 + 壁の上の見えない柵
    shell: function (floor, base, wall, wallTop) {
      B.r(-h, 1, -h, h - 1, area.top, h - 1, "Air");
      B.r(-h, -1, -h, h - 1, -1, h - 1, base);
      B.r(-h, 0, -h, h - 1, 0, h - 1, floor);
      B.ring(0, 1, wallTop, wall);
      B.ring(0, wallTop + 1, area.top, "Invisible Solid");
    },
    ops: ops,
  };
  return B;
}

const PLANS = {
  lobby: function (B) {
    const L = CFG.areas.lobby;
    B.shell("Smooth Stone", "Stone Bricks", "Stone Bricks", 5);
    // 床の模様
    B.ring(1, 0, 0, "Smooth Darkstone");
    B.r(-2, 0, -14, 1, 0, 14, "Smooth Andesite");
    B.r(-14, 0, -2, 14, 0, 1, "Smooth Andesite");
    B.r(-7, 0, -7, 6, 0, 6, "Smooth Darkstone");
    B.r(-6, 0, -6, 5, 0, 5, "Block of Quartz");
    B.r(-3, 0, -3, 2, 0, 2, "Smooth Diorite");
    B.r(-1, 0, -1, 0, 0, 0, LOBBY_MARK);
    for (const key in L.gacha) {                           // ガチャ台の当たり判定
      const g = L.gacha[key];
      B.r(g[0] - 1, 1, g[2] - 1, g[0], 4, g[2], "Invisible Solid");
    }
    // 壁: 窓、柱、照明
    B.r(-9, 2, 15, -6, 4, 15, "Light Blue Glass");
    B.r(5, 2, 15, 8, 4, 15, "Light Blue Glass");
    B.r(15, 2, 7, 15, 4, 10, "Light Blue Glass");
    B.r(15, 2, -11, 15, 4, -8, "Light Blue Glass");
    B.ring(0, 5, 5, "Smooth Darkstone");
    B.s4(-15, 1, -15, -15, 5, -15, "Darkstone Bricks");
    B.s4(-15, 6, -15, -15, 6, -15, "Glow Lamp");
    B.s4(-7, 0, -7, -7, 0, -7, "Glow Lamp");
    // 出撃ゲート
    for (const g of L.gates) {
      B.r(g.x - 2, 1, -15, g.x + 2, 5, -15, g.color + " Concrete");
      B.r(g.x - 1, 1, -15, g.x + 1, 3, -15, g.color + " Glass");
      B.r(g.x - 2, 1, -14, g.x - 2, 4, -14, "Darkstone Bricks");
      B.r(g.x + 2, 1, -14, g.x + 2, 4, -14, "Darkstone Bricks");
      B.r(g.x - 2, 0, L.gatePadZ[0], g.x + 2, 0, L.gatePadZ[1], "White Concrete");
      B.r(g.x - 1, 0, L.gatePadZ[0], g.x + 1, 0, L.gatePadZ[1], g.color + " Concrete");
    }
    // 装備強化エリア (西側手前)
    B.r(-15, 0, -8, -9, 0, -1, "Orange Baked Clay");
    B.r(-15, 1, -8, -15, 4, -8, "Barkless Pine Log");
    B.r(-15, 1, -1, -15, 4, -1, "Barkless Pine Log");
    B.r(-15, 5, -8, -12, 5, -1, "Orange Wool");
    B.r(-15, 1, -7, -15, 1, -6, "Furnace|meta|rot2");
    B.r(-15, 1, -5, -15, 1, -5, "Block of Iron");
    B.r(-15, 1, -4, -15, 1, -4, "Block of Gold");
    B.r(-15, 1, -3, -15, 1, -3, "Block of Diamond");
    B.r(-15, 1, -2, -15, 1, -2, "Workbench");
    // エンチャントエリア (西側奥)
    B.r(-15, 0, 3, -9, 0, 10, "Purple Concrete");
    B.r(-14, 0, 5, -10, 0, 8, "Obsidian");
    B.r(-15, 1, 3, -15, 3, 10, "Bookshelf");
    B.r(-14, 1, 3, -13, 2, 3, "Bookshelf");
    B.r(-14, 1, 10, -13, 2, 10, "Bookshelf");
    B.r(-13, 1, 6, -13, 1, 7, "Diamond Enchanting Table");
    B.r(-15, 4, 3, -15, 4, 3, "Glow Lamp");
    B.r(-15, 4, 10, -15, 4, 10, "Glow Lamp");
    // トップランカー展示台 (東側)
    B.r(9, 0, -5, 14, 0, 5, "Blue Concrete");
    B.r(14, 1, -5, 14, 5, 5, "Blue Concrete");
    B.r(14, 6, -5, 14, 6, 5, "Block of Gold");
    B.r(10, 1, -1, 12, 3, 1, "Block of Gold");
    B.r(10, 1, -4, 12, 2, -2, "Block of Iron");
    B.r(10, 1, 2, 12, 1, 4, "Orange Baked Clay");
    // 植え込み
    for (const x of [-14, 11]) {
      B.r(x, 1, 12, x + 2, 1, 14, "Grass Block");
      B.r(x, 4, 12, x + 2, 5, 14, "Cherry Leaves");
      B.r(x + 1, 2, 13, x + 1, 4, 13, "Cherry Log");
    }
  },

  ffa1: function (B) {
    B.shell("Grass Block", "Dirt", "Mossy Stone Bricks", 6);
    B.ring(0, 6, 6, "Stone Bricks");
    B.r(-2, 0, -21, 1, 0, 20, "Gravel");
    B.r(-21, 0, -2, 20, 0, 1, "Gravel");
    // 中央広場 (1段高い) と四隅の柱
    B.r(-8, 0, -8, 7, 0, 7, "Smooth Andesite");
    B.r(-7, 1, -7, 6, 1, 6, "Stone Bricks");
    B.r(-3, 1, -3, 2, 1, 2, "Block of Quartz");
    B.s4(-7, 2, -7, -6, 5, -6, "Mossy Stone Bricks");
    B.s4(-7, 6, -7, -6, 6, -6, "Glow Lamp");
    // 広場まわりの遮蔽物
    B.s4(-13, 1, -4, -12, 3, -3, "Andesite Bricks");
    B.s4(-4, 1, -13, -3, 3, -12, "Andesite Bricks");
    B.s4(-11, 1, -11, -10, 2, -10, "Hay Bale");
    // 四隅の高台 (2段) と踏み段
    B.s4(-20, 1, -20, -15, 2, -15, "Andesite Bricks");
    B.s4(-14, 1, -19, -14, 1, -16, "Smooth Andesite");
    B.s4(-20, 3, -20, -20, 3, -15, "Mossy Stone Bricks");
    B.s4(-15, 3, -15, -15, 4, -15, "Mossy Stone Bricks");
    // 外側の低い壁
    B.s4(-19, 1, -5, -17, 2, -5, "Mossy Messy Stone");
    B.s4(-5, 1, -19, -5, 2, -17, "Mossy Messy Stone");
  },

  ffa2: function (B) {
    B.shell("Smooth Darkstone", "Darkstone", "Darkstone Bricks", 7);
    B.ring(0, 7, 7, "Molten Darkstone Bricks");
    B.r(-3, 0, -25, 2, 0, 24, "Red Sandstone Bricks");
    B.r(-25, 0, -3, 24, 0, 2, "Red Sandstone Bricks");
    // 中央広場 (2体連れでも詰まらないよう柱の間隔を広く取る)
    B.r(-10, 0, -10, 9, 0, 9, "Sandstone Bricks");
    B.r(-9, 1, -9, 8, 1, 8, "Darkstone Bricks");
    B.r(-4, 1, -4, 3, 1, 3, "Red Sandstone Bricks");
    B.s4(-9, 2, -9, -8, 6, -8, "Darkstone Bricks");
    B.s4(-9, 7, -9, -8, 7, -8, "Glow Lamp");
    // 遮蔽物
    B.s4(-16, 1, -6, -15, 3, -4, "Red Sandstone Bricks");
    B.s4(-6, 1, -16, -4, 3, -15, "Red Sandstone Bricks");
    B.s4(-14, 1, -14, -13, 2, -13, "Cracked Darkstone Bricks");
    // 高台と踏み段
    B.s4(-24, 1, -24, -18, 2, -18, "Darkstone Bricks");
    B.s4(-17, 1, -23, -17, 1, -19, "Smooth Darkstone");
    B.s4(-23, 1, -17, -19, 1, -17, "Smooth Darkstone");
    B.s4(-24, 3, -24, -24, 4, -19, "Cracked Darkstone Bricks");
    B.s4(-24, 5, -24, -24, 5, -24, "Glow Lamp");
  },

  duel: function (B) {
    B.shell("Smooth Diorite", "Stone Bricks", "Diorite Bricks", 5);
    // 左右対称の色分け (赤 = 西 / 青 = 東)
    B.r(-13, 0, -13, -8, 0, 12, "Red Concrete");
    B.r(7, 0, -13, 12, 0, 12, "Blue Concrete");
    B.r(-1, 0, -13, 0, 0, 12, "Black Concrete");
    B.r(-3, 0, -3, 2, 0, 2, "Block of Quartz");
    B.r(-14, 1, -4, -14, 5, 3, "Red Concrete");
    B.r(13, 1, -4, 13, 5, 3, "Blue Concrete");
    B.r(-12, 0, -1, -11, 0, 0, "Block of Gold");
    B.r(10, 0, -1, 11, 0, 0, "Block of Gold");
    B.s4(-5, 1, -7, -4, 2, -6, "Diorite Bricks");          // 遮蔽物
    B.s4(-13, 1, -13, -13, 5, -13, "Stone Bricks");
    B.s4(-13, 6, -13, -13, 6, -13, "Glow Lamp");
    if (B.room > 1) return;
    // 待機デッキ (1部屋目だけ。北側の外から試合を見下ろす)
    B.r(-7, 4, -21, 6, 11, -15, "Air");
    B.r(-7, 4, -21, 6, 4, -15, "Diorite Bricks");
    B.r(-6, 4, -20, 5, 4, -16, "Light Blue Concrete");
    B.r(-7, 5, -21, 6, 10, -21, "Glass");
    B.r(-7, 5, -21, -7, 10, -15, "Glass");
    B.r(6, 5, -21, 6, 10, -15, "Glass");
    B.r(-6, 5, -15, 5, 10, -15, "Glass");
  },

  solo: function (B) {
    B.shell("Grass Block", "Dirt", "Stone Bricks", 6);
    B.ring(0, 1, 2, "Mossy Stone Bricks");
    B.r(-4, 0, -4, 3, 0, 3, "Sandstone Bricks");
    B.r(-1, 0, -1, 0, 0, 0, "Block of Gold");
    B.s4(-5, 1, -5, -5, 3, -5, "Sandstone Bricks");
    B.s4(-5, 4, -5, -5, 4, -5, "Glow Lamp");
    // 敵の出現地点の目印
    for (const s of CFG.areas.solo.mobSpawns) B.r(s[0] - 1, 0, s[2] - 1, s[0] + 1, 0, s[2] + 1, "Gravel");
    // 崩れた遺跡
    B.s4(-11, 1, -11, -8, 1, -11, "Mossy Stone Bricks");
    B.s4(-11, 1, -11, -11, 3, -9, "Cracked Stone Bricks");
    B.s4(-16, 1, -16, -15, 4, -15, "Maple Log");
    B.s4(-17, 5, -17, -14, 6, -14, "Maple Leaves");
  },
};

function startBuild(id, only) {
  if (BUILD) return tell(id, "建築中です。完了までお待ちください。", COL.info);
  // 種類の名前ならその全部屋、部屋のキーなら1部屋、new なら未建築の部屋だけ
  const all = Object.keys(CFG.areas);
  const keys = !only ? all : only === "new" ? all.filter(function (k) { return !getBuilt()[k]; })
    : ROOMS[only] || all.filter(function (k) { return k === only; });
  if (!keys.length) {
    return tell(id, only === "new" ? "未建築の部屋はありません。" : "エリア名: " + Object.keys(ROOMS).join(" / ") + " / new (未建築だけ) / duel-3 のような部屋名", COL.bad);
  }
  // 近い順に回り、読み込む地形を減らす
  const route = [];
  let at = [0, 0];
  while (route.length < keys.length) {
    const next = keys.filter(function (k) { return route.indexOf(k) < 0; }).reduce(function (a, b) {
      const d = function (k) { return Math.hypot(CFG.areas[k].origin[0] - at[0], CFG.areas[k].origin[2] - at[1]); };
      return d(b) < d(a) ? b : a;
    });
    route.push(next);
    at = [CFG.areas[next].origin[0], CFG.areas[next].origin[2]];
  }
  // 戦闘中の人をロビーへ戻してから建てる
  for (const other of Object.keys(PL)) if (PL[other].mode) safe("buildKick", function () { toLobby(other); });
  if (keys.indexOf("lobby") >= 0) removeGroup("fixture");
  FIX.ready = false;       // 看板などは建築後に作り直す
  closeMenu(id);
  BUILD = { by: id, keys: route, k: 0, view: null, wait: 0, rest: CFG.build.restTicks, plans: 0, ops: null, i: 0, stall: 0, retry: 0, failed: {}, nextReport: 0.25 };
  tell(id, "建築を開始します (" + keys.length + "エリア)。自動で各エリアの上空へ移動します。" + (keys.length > 1 ? "約" + Math.ceil(keys.length * (CFG.build.restTicks + 40) / 1200) + "分かかります。" : ""), COL.info);
}

// 未建築の部屋があれば、管理者が入ったときに自動で全部建てる。失敗が続くときは繰り返さない
let autoBuildOff = false;
function autoBuild(id) {
  if (!CFG.build.auto || autoBuildOff || BUILD || !PL[id] || !api.playerIsInGame(id)) return;
  if (Object.keys(CFG.areas).some(function (k) { return !getBuilt()[k]; })) startBuild(id, "new");
}

// 工程を一番長い辺で半分に割る。1ブロックなら null
function splitOp(op) {
  const len = [0, 1, 2].map(function (i) { return op.b[i] - op.a[i]; });
  const k = len.indexOf(Math.max.apply(null, len));
  if (len[k] < 1) return null;
  const mid = op.a[k] + Math.floor(len[k] / 2), b1 = op.b.slice(), a2 = op.a.slice();
  b1[k] = mid;
  a2[k] = mid + 1;
  return [{ area: op.area, block: op.block, a: op.a, b: b1 }, { area: op.area, block: op.block, a: a2, b: op.b }];
}

function buildTick() {
  const b = BUILD;
  if (!b) return;
  const online = PL[b.by] && api.playerIsInGame(b.by);
  const area = b.keys[b.k];
  // チャンクはプレイヤーの周囲だけ読み込まれるので、建築者を対象エリアの上空に留める
  // 待ち時間のあいだは今の場所に留まり、前の地形が片付くのを待つ
  const waiting = b.wait > 0;
  if (waiting) b.wait--;
  else if (b.k >= b.keys.length) return finishBuild(b, online);
  else b.view = toWorld(area, [0, CFG.build.viewHeight, 0]);
  if (online && b.view) {
    api.setPosition(b.by, b.view[0], b.view[1], b.view[2]);
    api.setVelocity(b.by, 0, 0, 0);
  }
  if (waiting) return;
  // 設計図は1tickに1エリアずつ作る。まとめて作ると処理時間の上限にかかることがある
  if (!b.ops) {
    if (++b.plans > 5) {
      b.failed[area] = true;
      return nextArea(b, online);
    }
    const B = planner(area);
    PLANS[CFG.areas[area].kind](B);
    b.ops = B.ops;
    b.i = 0;
    return;
  }
  const loaded = {};
  const isLoaded = function (x, y, z) {
    const k = Math.floor(x / 32) + "," + Math.floor(y / 32) + "," + Math.floor(z / 32);
    if (loaded[k] === undefined) loaded[k] = api.isBlockInLoadedChunk(x, y, z);
    return loaded[k];
  };
  for (let n = 0; n < CFG.build.opsPerTick && b.i < b.ops.length; n++) {
    const op = b.ops[b.i];
    if (api.isNearInterrupt()) break;
    let ready = true;
    // 1工程は最大16x8x16なので、8つの角を見れば触れる全チャンクを確認できる
    for (let c = 0; c < 8 && ready; c++) {
      ready = isLoaded(c & 1 ? op.a[0] : op.b[0], c & 2 ? op.a[1] : op.b[1], c & 4 ? op.a[2] : op.b[2]);
    }
    if (!ready) {
      if (++b.stall < CFG.build.stallTicks) return;     // 読み込み待ち
      // このエリアは諦めて次へ。建築者が抜けたあとは先へ進めないので、残り全部を未完了にする
      b.failed[area] = true;
      if (!online) while (b.k < b.keys.length - 1) b.failed[b.keys[++b.k]] = true;
      return nextArea(b, online);
    }
    b.stall = 0;
    try {
      api.setBlockRect(op.a, op.b, op.block);
      b.i++;
      b.retry = 0;
    } catch (e) {
      if (noteApiLimit(e)) return;       // 同じ工程からやり直す
      const half = /is the max/.test(String(e)) && splitOp(op);
      if (half) {                    // 上限が想定より小さいときは割って続ける
        b.ops.splice(b.i, 1, half[0], half[1]);
        b.retry = 0;
        break;
      }
      if (++b.retry >= 3) {
        b.failed[op.area] = true;
        api.log("[MPP] build " + op.area + " " + op.block + ": " + e);
        b.i++;
        b.retry = 0;
      }
      break;
    }
  }
  if (b.i >= b.ops.length) nextArea(b, online);
}

// 1エリアごとに保存するので、途中で抜けても次は続きから建てられる
function nextArea(b, online) {
  if (!b.failed[b.keys[b.k]]) {
    getBuilt()[b.keys[b.k]] = 1;
    safe("saveBuilt", function () { api.setLobbyDbValue(CFG.save.builtKey, JSON.stringify(getBuilt())); });
  }
  b.k++;
  b.ops = null;
  b.i = b.stall = b.retry = b.plans = 0;
  b.wait = b.rest;
  if (online && b.k < b.keys.length && b.k / b.keys.length >= b.nextReport) {
    tell(b.by, "建築 " + Math.floor(b.k / b.keys.length * 100) + "%", COL.dim);
    b.nextReport += 0.25;
  }
}

function finishBuild(b, online) {
  const built = getBuilt(), failed = Object.keys(b.failed);
  api.setLobbyDbValue(CFG.save.builtKey, JSON.stringify(built));
  if (online) {
    if (failed.length) autoBuildOff = true;
    if (built.lobby) toLobby(b.by);
    if (failed.length) tell(b.by, "未完了のエリア: " + failed.join(", ") + "。!buildworld new でやり直せます。", COL.bad);
    else tell(b.by, "建築が完了しました。", COL.ok);
  }
  BUILD = null;
}

// ============================================================
// 11. 移動とバトルモードの接続口
// ============================================================
// registerMode("ffa1", { ... }) で各モードの処理をつなぐ。省略した項目は何もしない
//   partySize(id, opt) -> 1 / 2    編成の数 (省略時は CFG.modes の party)
//   onEnter(id, opt)               ゲートやコマンドで出撃したとき。移動と startBattle() もここで行う
//   onLeave(id)                    ロビーへ戻る / 退出するとき
//   onTick(ms)                     毎tick
//   onRespawn(id) -> [x, y, z]     復活位置 (省略時はロビー)
//   onDeath(id, killer)            倒されたとき。killer は撃破したプレイヤーか null
//   onRevive(id)                   復活したとき
//   allowDamage(attacker, victim)  true で対人ダメージ許可 (それ以外の場所はすべて無効)
//   hud(id) -> [[文字, 色], ...]   右側HUDに足す行
const MODE_HANDLERS = {};
function registerMode(modeKey, handler) { MODE_HANDLERS[modeKey] = handler; }

function playerMode(id) { return PL[id] && PL[id].mode ? MODE_HANDLERS[PL[id].mode] : null; }

// quitting = true はゲームからの退出。本人の持ち物や設定には触らない
function leaveMode(id, quitting) {
  const p = PL[id], h = playerMode(id);
  if (!p || !p.mode) return;
  if (h && h.onLeave) safe("onLeave", function () { h.onLeave(id); });
  p.mode = null;
  p.room = null;
  endBattle(id, quitting);
  if (quitting) return;
  setAura(id);
  safe("gear", function () { givePlayerGear(id); });
}

function toLobby(id) {
  leaveMode(id);
  closeMenu(id);
  const L = CFG.areas.lobby;
  const s = toWorld("lobby", L.spawn);
  if (api.isAlive(id)) {
    api.setPosition(id, s[0], s[1], s[2]);
    healFull(id);
  } else {
    api.forceRespawn(id, s);
  }
  api.setCameraDirection(id, L.look);
}

function roomPlayers(room) {
  let n = 0;
  for (const q in PL) if (PL[q].room === room) n++;
  return n;
}
function builtRooms(kind) { return ROOMS[kind].filter(function (k) { return getBuilt()[k]; }); }

// 入る部屋を決める。number を省略したときは、乱闘は人がいる部屋、ソロ稼ぎは空き部屋。入れなければ null
function pickRoom(id, modeKey, number) {
  const kind = CFG.modes[modeKey].area, name = CFG.modes[modeKey].name, rooms = builtRooms(kind);
  if (!rooms.length) {
    tell(id, name + " はまだ建築されていません。", COL.bad);
    return null;
  }
  if (kind === "duel") {                    // 待機所は1部屋目だけにある。試合の部屋は対戦相手が決まってから選ぶ
    if (rooms[0] === kind) return kind;
    tell(id, "1vs1の待機所がまだ建築されていません。", COL.bad);
    return null;
  }
  const max = kind === "solo" ? 1 : CFG.ffa.roomMax;
  if (number) {
    const key = ROOMS[kind][number - 1];
    if (rooms.indexOf(key) >= 0 && roomPlayers(key) < max) return key;
    tell(id, "ルーム" + number + " は" + (rooms.indexOf(key) >= 0 ? "満員です。" : "ありません。"), COL.bad);
    return null;
  }
  const open = rooms.filter(function (k) { return roomPlayers(k) < max; });
  if (open.length) return open.reduce(function (a, b) { return roomPlayers(b) > roomPlayers(a) ? b : a; });
  tell(id, name + " は全" + rooms.length + "部屋が満員です。少し待ってから入ってください。", COL.bad);
  return null;
}

// number = 部屋の番号 (省略で自動)
function enterMode(id, modeKey, opt, number) {
  const p = PL[id], mode = CFG.modes[modeKey], h = MODE_HANDLERS[modeKey];
  if (BUILD) return tell(id, "建築中は出撃できません。", COL.bad);
  if (p.mode) return tell(id, "先に !lobby でロビーへ戻ってください。", COL.bad);
  if (!h || !api.isAlive(id)) return;
  const count = h.partySize ? h.partySize(id, opt) : mode.party;
  if (!getParty(id, count).length) {
    return tell(id, count + "体用のパーティに相棒がいません。!menu の「パーティ編成」で" + count + "体用に入れてください。", COL.bad);
  }
  const room = pickRoom(id, modeKey, number);
  if (!room) return;
  finishShow(id, true);
  closeMenu(id);
  endDemo(id);
  p.mode = modeKey;
  p.room = room;
  p.quitAt = 0;
  const ok = safe("onEnter", function () {
    h.onEnter(id, opt);
    return true;
  });
  if (!ok) toLobby(id);   // 途中で失敗したまま取り残さない
  updateHud(id);
}

function gateAt(x, y, z) {
  const L = CFG.areas.lobby, o = L.origin;
  if (Math.abs(y - o[1]) > 1 || z < o[2] + L.gatePadZ[0] || z > o[2] + L.gatePadZ[1]) return null;
  return L.gates.find(function (g) { return Math.abs(x - (o[0] + g.x)) <= 1; }) || null;
}

// 右クリックされたブロックが出撃ゲートの一部かどうか
function gateWallAt(x, y, z) {
  const L = CFG.areas.lobby, o = L.origin;
  if (typeof x !== "number" || y < o[1] || y > o[1] + 5 || z < o[2] - 15 || z > o[2] + L.gatePadZ[1]) return null;
  return L.gates.find(function (g) { return Math.abs(x - (o[0] + g.x)) <= 2; }) || null;
}

function useGate(id, modeKey) {
  const p = PL[id];
  if (api.now() < p.gateUntil) return;
  p.gateUntil = api.now() + 1500;
  enterMode(id, modeKey);
}

// ============================================================
// 12. 目の前に開く3D育成メニュー (本人だけに表示)
// ============================================================
// 操作は3通り: 3Dボタンを右クリック / チャットで番号 / !close
const STAT_COLORS = { hp: "#ff8f8f", atk: "#ffb566", spa: "#d9a6ff", def: "#7fd4ff", spd: "#a5f08a" };

function selectedMob(p) { return findMob(p.d, p.sel); }

function cycleMob(p, step) {
  const list = p.d.mobs;
  if (!list.length) return;
  const i = list.findIndex(function (m) { return m.uid === p.sel; });
  p.sel = list[(i + step + list.length) % list.length].uid;
}

function goPage(page) {
  return function (id, p) {
    p.menu.page = page;
    p.menu.preview = false;
    p.menu.announce = true;
  };
}
// 項目の look: ボタンの色。nav = 移動 (灰) / random = 抽選 (紫) / hot = 今できる強化 (橙) / info = 押せない表示
const MOB_PREV = { label: "前のモブ", look: "nav", run: function (id, p) { cycleMob(p, -1); } };
const MOB_NEXT = { label: "次のモブ", look: "nav", run: function (id, p) { cycleMob(p, 1); } };
const BUTTON_BLOCKS = {
  normal: "Blue Concrete", on: "Green Concrete", hot: "Orange Concrete", nav: "Gray Concrete",
  random: "Purple Concrete", info: "Black Concrete", back: "Red Concrete",
  // 図鑑: レア度の色
  common: "Gray Concrete", rare: "Blue Concrete", epic: "Purple Concrete", legendary: "Orange Concrete", mythic: "Yellow Concrete",
};
// 「戻る」で行くページ。ここにないページは最初の画面へ戻る
const PAGE_PARENT = { level: "grow", limit: "grow", stats: "grow", trait: "grow", skill: "grow", dexmob: "dex", moves: "grow", movepick: "moves", movelist: "movepick", movedetail: "movelist", roomffa1: "sortie", roomffa2: "sortie" };
const MOBLESS_PAGES = ["home", "mobs", "dex", "sortie", "roomffa1", "roomffa2", "record", "movegacha"];
const MOVE_TYPES = ["phys", "spec", "support", "hinder"];

function mobIcon(m) { return "Caught Mob " + CFG.mobs[m.typeId].type.replace(/ /g, "_") + " Default"; }
function canLimitBreak(m) { return shardNeed(m) > 0 && m.shards >= shardNeed(m); }
function mobCountText(d) { return d.mobs.length + " / " + Object.keys(CFG.mobs).length + "種"; }
// 図鑑の並び: レア度の高い順
function dexList(d) {
  const keys = Object.keys(CFG.mobs), rank = function (m) { return CFG.gacha.rarities[CFG.mobs[m.typeId].rarity].order * 100 - keys.indexOf(m.typeId); };
  return d.mobs.slice().sort(function (a, b) { return rank(b) - rank(a); });
}
function dexStep(p, step) {
  const list = dexList(p.d), i = list.findIndex(function (m) { return m.uid === p.sel; });
  p.sel = list[(i + step + list.length) % list.length].uid;
}
// 長い一覧を分けて、最後に「次のページ」を付ける
function pagedItems(p, list, make, back) {
  const n = CFG.menu.mobsPerPage, pages = Math.max(1, Math.ceil(list.length / n));
  p.menu.scroll = clamp(p.menu.scroll, 0, pages - 1);
  const items = list.slice(p.menu.scroll * n, (p.menu.scroll + 1) * n).map(make);
  if (pages > 1 && back) items.push({ label: "前ページ", look: "nav", run: function (id, q) { q.menu.scroll = (q.menu.scroll + pages - 1) % pages; } });
  if (pages > 1) {
    items.push({ label: "次ページ " + (p.menu.scroll + 1) + "/" + pages, look: "nav", run: function (id, q) { q.menu.scroll = (q.menu.scroll + 1) % pages; } });
  }
  return items;
}

function moveInfo(d, k) { return "技Lv" + (d.moves[k] || 1) + " " + (CFG.moves[k] ? moveText(k).join(" / ") : CFG.skills[k].desc); }

// 技の一覧に並べる順。持っている技だけか、その種類の全部
function moveShelf(p) {
  const t = p.menu.moveType || "phys";
  return p.menu.all ? MOVE_ORDER.filter(function (k) { return isMoveType(k, t); }) : ownedMoves(p.d, t);
}

function ffaRoomPage(mode) {
  const max = CFG.ffa.roomMax, built = getBuilt();
  return {
    title: mode === "ffa1" ? "乱闘ソロ" : "乱闘ダブル", note: "定員 " + max + "人 / おまかせは人がいる部屋へ入ります",
    items: [{ label: "おまかせ", run: function (id) { enterMode(id, mode, 0); } }].concat(ROOMS[mode].slice(0, 8).map(function (k, i) {
      const n = roomPlayers(k), ok = built[k] && n < max;
      return {
        label: "ルーム" + (i + 1) + " " + (built[k] ? n + "人" : "未建築"), look: ok ? null : "nav",
        run: function (id) { enterMode(id, mode, 0, i + 1); },
      };
    })),
  };
}

// 各ページは { title, note, items } を返す。items の並びがそのまま番号 1〜9 になる
const PAGES = {
  home: function (p, m) {
    return {
      title: "メニュー", note: m ? "ボタンをクリック、またはチャットで番号" : "まずガチャでモブを仲間にしよう",
      items: [
        { label: "育成する", needMob: true, look: m && (m.statPoints > 0 || canLimitBreak(m)) ? "hot" : null, run: goPage("grow") },
        { label: "モブを選ぶ", needMob: true, run: goPage("mobs") },
        { label: "キャラ図鑑", needMob: true, run: goPage("dex") },
        { label: "パーティ編成", needMob: true, run: goPage("party") },
        { label: "出撃する", needMob: true, run: goPage("sortie") },
        { label: "装備を強化", run: function (id) { openShopAt(id, "mpp_gear"); } },
        { label: "戦績", run: goPage("record") },
        { label: "技ガチャ", run: goPage("movegacha") },
      ],
    };
  },
  grow: function (p, m) {
    return {
      title: "育成する", note: "橙のボタンは今すぐ強化できます",
      items: [
        { label: "レベルアップ", look: m.lv < CFG.growth.maxLv && p.d.coins >= levelCost(m.lv) ? "hot" : null, run: goPage("level") },
        { label: "限界突破", look: canLimitBreak(m) ? "hot" : null, run: goPage("limit") },
        { label: "能力値を振る", look: m.statPoints > 0 ? "hot" : null, run: goPage("stats") },
        { label: "特性の変更", run: goPage("trait") },
        { label: "技の構成", run: goPage("moves") },
        { label: "必殺技の変更", run: goPage("skill") },
        MOB_PREV, MOB_NEXT,
      ],
    };
  },
  mobs: function (p) {
    const list = p.d.mobs.slice().sort(function (a, b) { return mobPower(b) - mobPower(a); });
    return {
      title: "モブを選ぶ", note: "強い順 / 選択中をもう一度押すと育成へ",
      items: pagedItems(p, list, function (m) {
        return {
          label: CFG.mobs[m.typeId].name, desc: "Lv" + m.lv + " 総合力 " + mobPower(m), icon: mobIcon(m), on: m.uid === p.sel,
          run: function (id, q) {
            if (q.sel === m.uid) return goPage("grow")(id, q);
            q.sel = m.uid;
            sound(id, "uiClick");
          },
        };
      }),
    };
  },
  dex: function (p) {
    return {
      title: "キャラ図鑑", note: "登録 " + mobCountText(p.d) + "\n色はレア度: 灰 青 紫 橙 黄 の順に珍しい",
      items: pagedItems(p, dexList(p.d), function (m) {
        const def = CFG.mobs[m.typeId];
        return {
          label: def.name, icon: mobIcon(m), look: def.rarity,
          run: function (id, q) {
            q.sel = m.uid;
            goPage("dexmob")(id, q);
          },
        };
      }),
    };
  },
  dexmob: function (p, m) {
    const def = CFG.mobs[m.typeId], no = Object.keys(CFG.mobs).indexOf(m.typeId) + 1, in1 = p.d.party1 === m.uid;
    return {
      title: "No." + no + " " + def.name, note: def.kind + " [" + CFG.gacha.rarities[def.rarity].name + "]\n" + def.desc,
      items: [
        { label: "育成する", run: goPage("grow") },
        { label: in1 ? "編成中 (1体用)" : "相棒にする", on: in1, run: function (id) { p.d.party1 = m.uid; markDirty(id); sound(id, "uiClick"); } },
        { label: "最大の強さ", on: p.menu.preview, desc: "Lv100 ★5 の強さを左に表示", run: function (id, q) { q.menu.preview = !q.menu.preview; } },
        { label: "前のページ", look: "nav", run: function (id, q) { dexStep(q, -1); } },
        { label: "次のページ", look: "nav", run: function (id, q) { dexStep(q, 1); } },
        { label: "出撃 " + m.sorties + "回", look: "info" },
        { label: "一緒に撃破 " + m.kills, look: "info" },
      ],
    };
  },
  party: function (p, m) {
    const d = p.d;
    const names = function (a) { return a.map(function (x) { return CFG.mobs[x.typeId].name; }).join(" と ") || "なし"; };
    const in1 = d.party1 === m.uid, in2 = d.party2.indexOf(m.uid) >= 0;
    const two = d.party2.map(function (u) { return findMob(d, u); }).filter(Boolean);
    return {
      title: "パーティ編成", note: "1体用: " + names([findMob(d, d.party1)].filter(Boolean)) + "\n2体用: " + names(two),
      items: [
        { label: in1 ? "1体用から外す" : "1体用に入れる", on: in1, run: function (id) { d.party1 = in1 ? null : m.uid; markDirty(id); sound(id, "uiClick"); } },
        {
          label: in2 ? "2体用から外す" : "2体用に入れる", on: in2, run: function (id) {
            if (in2) d.party2 = d.party2.filter(function (u) { return u !== m.uid; });
            else {
              if (d.party2.length >= 2) d.party2.shift();   // 満員なら先に入れた方と交代
              d.party2.push(m.uid);
            }
            markDirty(id);
            sound(id, "uiClick");
          },
        },
        MOB_PREV, MOB_NEXT,
        { label: "おすすめ編成", desc: "総合力の高い順に自動で組む", run: bestParty },
        {
          label: d.manual ? "動き: 指示を出す" : "動き: 自動", on: d.manual, desc: d.manual ? "押すと自動で戦う" : "押すと攻撃する相手や場所を自分で指示する",
          run: function (id) { setManual(id, !d.manual); },
        },
      ],
    };
  },
  sortie: function () {
    const go = function (mode, n) { return function (id) { enterMode(id, mode, n); }; };
    const free = function (kind, used) { return Math.max(0, builtRooms(kind).length - used) + "/" + ROOMS[kind].length; };
    const solo = ROOMS.solo.filter(function (k) { return roomPlayers(k) > 0; }).length;
    return {
      title: "出撃する", note: "空き部屋: ソロ稼ぎ " + free("solo", solo) + "  1vs1 " + free("duel", DUEL.matches.length) + "\n乱闘は次の画面で部屋を選べます",
      items: [
        { label: "乱闘ソロ", run: goPage("roomffa1") }, { label: "乱闘ダブル", run: goPage("roomffa2") },
        { label: "稼ぎ 1体", run: go("solo", 1) }, { label: "稼ぎ 2体", run: go("solo", 2) },
        { label: "1vs1 1体", run: go("duel", 1) }, { label: "1vs1 2体", run: go("duel", 2) },
      ],
    };
  },
  roomffa1: function () { return ffaRoomPage("ffa1"); },
  roomffa2: function () { return ffaRoomPage("ffa2"); },
  record: function (p) {
    const d = p.d, info = function (t) { return { label: t, look: "info" }; };
    return {
      title: "戦績", note: "コイン " + d.coins + " / ガチャ石 " + d.gems,
      items: [
        { label: "順位を見る", desc: "上位10名をチャットに表示", run: function (id) { COMMANDS.rank(id); } },
        info("レート " + d.rating), info("キル " + d.kills), info("デス " + d.deaths),
        info("1vs1 " + d.wins + "勝"), info("ソロ Wave " + d.bestWave), info("図鑑 " + mobCountText(d)),
      ],
    };
  },
  level: function (p, m) {
    const max = m.lv >= CFG.growth.maxLv, ok = !max && p.d.coins >= levelCost(m.lv);
    return {
      title: "レベルアップ", note: max ? "最大レベルです" : "次のLv " + levelCost(m.lv) + "コイン (所持 " + p.d.coins + ")\n試合後の経験値でも上がる " + m.xp + " / " + xpNeed(m.lv),
      items: [
        { label: "Lv +1", look: ok ? "hot" : null, desc: max ? null : "基礎値 " + growthText(baseStats(m), Object.assign({}, m, { lv: m.lv + 1 })) + " / ポイント+" + CFG.growth.pointsPerLv, run: function (id) { levelUp(id, m, 1); } },
        { label: "Lv +10", run: function (id) { levelUp(id, m, 10); } },
        { label: "上げるだけ上げる", run: function (id) { levelUp(id, m, CFG.growth.maxLv); } },
        MOB_PREV, MOB_NEXT,
      ],
    };
  },
  limit: function (p, m) {
    const need = shardNeed(m);
    return {
      title: "限界突破", note: need ? "★" + m.stars + " → ★" + (m.stars + 1) + "  欠片 " + m.shards + " / " + need + "\n欠片はガチャで同じモブを引くと増えます" : "★5 (最大)",
      items: [{ label: "限界突破する", look: canLimitBreak(m) ? "hot" : null, run: function (id) { limitBreak(id, m); } }, MOB_PREV, MOB_NEXT],
    };
  },
  trait: function (p, m) {
    const items = Object.keys(CFG.traits).map(function (k) {
      return { label: CFG.traits[k].name, desc: CFG.traits[k].desc, on: m.traitId === k, run: function (id) { setMobChoice(id, m, "traitId", k); } };
    });
    items.push({ label: "[ランダム決定]", look: "random", run: function (id) { setMobChoice(id, m, "traitId"); } });
    return { title: "特性の変更", note: "選択中: " + CFG.traits[m.traitId].name + "\n" + CFG.traits[m.traitId].desc, items: items };
  },
  stats: function (p, m) {
    // 振る量がマイナスのときは、振った分や基礎値を削ってポイントに戻す
    const step = p.menu.step, steps = { 1: 10, 10: 0, 0: -1, "-1": -10, "-10": 1 }, word = step > 0 ? "+" + step : step || "+全部", base = baseStats(m);
    const items = STAT_KEYS.map(function (k) {
      return {
        label: STAT_NAMES[k] + " " + word + " (" + m.stats[k] + ")", desc: "基礎値 " + base[k] + " → 今 " + getMobStats(m)[k],
        run: function (id) { addStat(id, m, k, step || m.statPoints); },
      };
    });
    items.push(
      { label: "振る量: " + word, look: "nav", desc: "マイナスにすると、ほかの能力から回せる", run: function (id, q) { q.menu.step = steps[step]; } },
      { label: "おすすめ振り", look: m.statPoints > 0 ? "hot" : null, desc: "付けている技に合わせる", run: function (id) { bestStats(id, m); } },
      { label: "[ランダム振り分け]", look: "random", run: function (id) { randomStats(id, m); } },
      { label: "リセット", look: "nav", run: function (id) { resetStats(id, m); } });
    return {
      title: "能力値を振る", note: "残り " + m.statPoints + "ポイント  ( )内は振った数\n基礎値 " + STAT_KEYS.map(function (k) { return STAT_NAMES[k] + base[k]; }).join(" "), items: items,
    };
  },
  skill: function (p, m) {
    const list = ownedMoves(p.d, "ult");
    const items = list.map(function (k) {
      return { label: CFG.skills[k].name, desc: moveInfo(p.d, k), look: CFG.skills[k].rarity, on: m.skillId === k, run: function (id) { setMobChoice(id, m, "skillId", k); } };
    });
    if (list.length > 1) items.push({ label: "[ランダム決定]", look: "random", run: function (id) { setMobChoice(id, m, "skillId"); } });
    return {
      title: "必殺技の変更 " + list.length + "/" + Object.keys(CFG.skills).length, note: "選択中: " + CFG.skills[m.skillId].name + " (ガチャで増える)\n" + CFG.skills[m.skillId].desc, items: items,
    };
  },
  moves: function (p, m) {
    const items = m.moves.map(function (k, i) {
      return {
        label: "技" + (i + 1) + " " + (k ? CFG.moves[k].name : "なし"), desc: k ? moveInfo(p.d, k) : "押して技を選ぶ", look: k ? CFG.moves[k].rarity : "nav",
        run: function (id, q) {
          goPage("movepick")(id, q);
          q.menu.slot = i;
          q.menu.scroll = 0;
        },
      };
    });
    const plan = function (label, desc, types) { return { label: label, desc: desc, run: function (id) { planMoves(id, m, types); } }; };
    return {
      title: "技の構成", note: "技は相棒が自動で使います\n必殺技: " + CFG.skills[m.skillId].name,
      items: items.concat([
        { label: "必殺技の変更", run: goPage("skill") },
        plan("攻撃でそろえる", "相棒が得意な攻撃技を3つ", ["attack", "attack", "attack"]),
        plan("サポートでそろえる", "サポート技を3つ", ["support", "support", "support"]),
        plan("バランス", "攻撃技2つとサポート技1つ", ["attack", "attack", "support"]),
        MOB_PREV, MOB_NEXT,
      ]),
    };
  },
  // 技を選ぶ: 種類 → 一覧 → 1つの技の詳細 (動きを見る / 付ける)
  movepick: function (p, m) {
    const slot = p.menu.slot || 0, now = m.moves[slot];
    const items = MOVE_TYPES.map(function (t) {
      const all = Object.keys(CFG.moves).filter(function (k) { return isMoveType(k, t); }).length;
      return {
        label: MOVE_TYPE_NAMES[t] + " " + ownedMoves(p.d, t).length + "/" + all,
        desc: { phys: "近づいて直接攻撃する。物攻で威力が上がる", spec: "ビームなど離れて撃つ。特攻で威力が上がる", support: "回復や能力上昇", hinder: "相手を遅くする、弱らせる、技を封じる" }[t],
        run: function (id, q) {
          goPage("movelist")(id, q);
          q.menu.moveType = t;
          q.menu.scroll = 0;
        },
      };
    });
    return {
      title: "技" + (slot + 1) + " を選ぶ", note: "今の技: " + (now ? CFG.moves[now].name + "\n" + moveText(now).join(" / ") : "なし"),
      items: items.concat([{ label: "外す", look: "nav", run: function (id, q) { setMove(id, m, slot, null); goPage("moves")(id, q); } }]),
    };
  },
  movelist: function (p, m) {
    const menu = p.menu, type = menu.moveType || "phys", list = moveShelf(p), have = ownedMoves(p.d, type).length;
    const items = pagedItems(p, list, function (k) {
      const own = !!p.d.moves[k];
      return {
        label: (own ? "" : "未 ") + CFG.moves[k].name, desc: own ? moveInfo(p.d, k) : moveText(k).join(" / "), look: own ? CFG.moves[k].rarity : "nav", on: k === m.moves[menu.slot || 0],
        run: function (id, q) { goPage("movedetail")(id, q); q.menu.move = k; },
      };
    }, true);
    items.push({ label: menu.all ? "表示: 全部" : "表示: 持っている技", look: "nav", run: function (id, q) { q.menu.all = !q.menu.all; q.menu.scroll = 0; } });
    return { title: MOVE_TYPE_NAMES[type], note: "持っている技 " + have + "種\n押すと効果と動きを見られます", items: items };
  },
  movedetail: function (p, m) {
    const menu = p.menu, k = menu.move || moveShelf(p)[0] || "push", mv = CFG.moves[k], own = !!p.d.moves[k], slot = menu.slot || 0, text = moveText(k);
    const go = function (step) {
      return function (id, q) {
        const list = moveShelf(q), i = list.indexOf(q.menu.move);
        q.menu.move = list[(i + step + list.length) % list.length];
        q.menu.scroll = Math.floor(list.indexOf(q.menu.move) / CFG.menu.mobsPerPage);
        q.menu.announce = true;
      };
    };
    const items = [{ label: "動きを見る", look: "hot", desc: "目の前で相棒が実演する。本人にだけ見える", run: function (id) { startDemo(id, k); } }];
    if (own) items.push({ label: "技" + (slot + 1) + " に付ける", on: m.moves[slot] === k, run: function (id, q) { setMove(id, m, slot, k); goPage("moves")(id, q); } });
    else items.push({ label: mv.only ? "技ガチャ限定" : "ガチャで入手", look: "info" });
    items.push({ label: "前の技", look: "nav", run: go(-1) }, { label: "次の技", look: "nav", run: go(1) });
    return { title: mv.name + (own ? " 技Lv" + p.d.moves[k] : " (未所持)"), note: text.join("\n"), items: items };
  },
  movegacha: function (p) {
    const cost = CFG.gacha.move.cost10, all = Object.keys(CFG.moves).concat(Object.keys(CFG.skills));
    const left = all.filter(function (k) { return !inNormalGacha(k) && !p.d.moves[k]; }).length;
    return {
      title: "技ガチャ", note: "技と必殺技 " + Object.keys(p.d.moves).length + " / " + all.length + "種  コイン " + p.d.coins + "\nここだけの技 あと" + left + "種 / 同じ技は技Lvが上がる",
      items: [{
        label: "10連 " + cost + "コイン", desc: "10回に1つはEpic以上", look: p.d.coins >= cost ? "random" : "nav",
        run: function (id, q) {
          if (q.d.coins >= cost) closeMenu(id);     // 演出が見えるようにする
          doGacha(id, "move", 10, "coins");
        },
      }],
    };
  },
};

function currentPage(p) {
  const m = selectedMob(p);
  if (!m && MOBLESS_PAGES.indexOf(p.menu.page) < 0) p.menu.page = "home";
  return PAGES[p.menu.page](p, m);
}

// パネルを置く向き。東西南北に合わせるとメッシュの回転が不要になり、必ず正面を向く
function chooseFacing(pos, dir) {
  const axes = [[0, 1], [1, 0], [0, -1], [-1, 0]].sort(function (a, b) {
    return (b[0] * dir[0] + b[1] * dir[2]) - (a[0] * dir[0] + a[1] * dir[2]);
  });
  const free = axes.find(function (f) {
    for (let d = 1; d <= 3; d++) {
      for (let s = -1; s <= 1; s++) {
        if (api.getBlockSolidity(Math.floor(pos[0] + f[0] * d + f[1] * s), Math.floor(pos[1] + 1.5), Math.floor(pos[2] + f[1] * d - f[0] * s))) return false;
      }
    }
    return true;
  });
  return free || axes[0];
}

// state = ページの途中から開き直すときの状態 (技の試し撃ちのあとなど)
function openMenu(id, page, state) {
  const p = PL[id];
  if (!p || (BUILD && BUILD.by === id)) return;
  if (p.b) return tell(id, "出撃中は育成メニューを開けません。!lobby で戻ってから使ってください。", COL.bad);
  closeMenu(id);
  endDemo(id);
  const pos = api.getPosition(id);
  const f = chooseFacing(pos, api.getPlayerFacingInfo(id).dir);
  p.menu = { page: page || "home", scroll: 0, step: 1, preview: false, jobs: [], ready: false, sig: {}, announce: true, anchor: pos, f: f, ui: null };
  Object.assign(p.menu, state);
  api.setCameraDirection(id, [f[0], 0, f[1]]);
  if (!queueMenuMeshes(id, p.menu)) menuCrowded(id);
  sound(id, "rpgBookOpen");
  renderMenu(id);
  updateHud(id);
  runMenuJobs(id);
}

function closeMenu(id) {
  const p = PL[id];
  if (p && p.menu) {
    if (p.menu.ui) showLabels(id, true);
    p.menu = null;
    if (api.playerIsInGame(id)) updateHud(id);
  }
  removeModel(id);
  removeGroup("menu:" + id);
}

// パネル上の位置 (右, 上, 手前) をワールド座標に直す
function panelPos(menu, r, u, near) {
  const f = menu.f, a = menu.anchor, C = CFG.menu;
  const dist = C.dist - near;
  return [a[0] + f[0] * dist + f[1] * r, a[1] + C.centerY + u, a[2] + f[1] * dist - f[0] * r];
}
function panelSize(menu, w, h, d) { return menu.f[0] !== 0 ? [d, h, w] : [w, h, d]; }

// パネル内の配置 (中心からの 右, 上)。左がモブの情報と本物のモブ、右が2列のボタン
const MENU_LINES = {
  // 名前: [右, 上, 使える幅, 最大の文字サイズpx]
  title: [0.81, 1.34, 2.9, 42], note0: [0.81, 1.08, 2.95, 28], note1: [0.81, 0.9, 2.95, 28],
  name: [-1.58, 1.34, 1.55, 34], rank: [-1.58, 1.13, 1.55, 28], power: [-1.58, 0.95, 1.55, 28], style: [-1.58, 0.77, 1.55, 26],
};
// 能力値は「数字」と「ゲージ」を別の列にして縦をそろえる
STAT_KEYS.forEach(function (k, i) {
  MENU_LINES[k] = [-1.98, 0.56 - i * 0.165, 0.78, 27];
  MENU_LINES[k + "Bar"] = [-1.2, 0.56 - i * 0.165, 0.8, 27];
});
const BTN = { w: 1.46, left: 0.04, colGap: 1.54, top: 0.74, area: 2.2, maxGap: 0.56, fill: 0.84 };
const MENU_MESHES = 1 + 20 + Object.keys(MENU_LINES).length;

// 項目が少ないページほどボタンを大きくする。左上から右へ 1 2 / 3 4 と並び、「戻る」(9) は最後の段の右
function buttonSpot(i, rows) {
  const gap = Math.min(BTN.maxGap, BTN.area / rows), col = i === 9 ? 1 : i % 2, row = i === 9 ? rows - 1 : Math.floor(i / 2);
  return { r: BTN.left + col * BTN.colGap, u: BTN.top - gap / 2 - row * gap, h: gap * BTN.fill };
}
function buttonRows(count) { return Math.ceil((count + 1) / 2); }

// 文字はボタンより手前にある分だけ外側へずれて見えるので、目の位置を基準に内側へ寄せる
// 文字の台は板の中に隠し、文字だけが手前に見えるようにする
const TEXT_NEAR = 0, ANCHOR = 0.02;
const ANCHOR_BLOCKS = ["Black Concrete", "Gray Concrete", "Blue Concrete", "Red Concrete", "Green Concrete"];   // 同じ種類は近い100個しか表示されないので散らす
function textPos(menu, r, u) {
  const C = CFG.menu, k = (C.dist - TEXT_NEAR) / (C.dist - 0.08), eyeU = 1.6 - C.centerY;
  return panelPos(menu, r * k, eyeU + (u - eyeU) * k - C.tagUp + ANCHOR / 2, TEXT_NEAR);
}

function menuCrowded(id) {
  const menu = PL[id].menu;
  menu.ui = null;
  menu.jobs = [];
  removeGroup("menu:" + id);
  tell(id, "今は3D表示が混み合っています。チャットの番号で操作してください。", COL.info);
}

// 1回の処理時間には上限があり、超えると途中で打ち切られる。作業を細かく分けて数tickで進める (毎tick最低1つは進む)
function runMenuJobs(id) {
  const menu = PL[id] && PL[id].menu;
  if (!menu) return;
  for (let n = 0; n < CFG.menu.jobsPerTick && menu.jobs.length && (n === 0 || !api.isNearInterrupt()); n++) {
    const job = menu.jobs.shift();       // 先に外す。失敗しても残りの表示は続ける
    safe("menuDraw", job);
    if (!PL[id] || PL[id].menu !== menu) return;
  }
}

// メッシュの空きがなければ false
function queueMenuMeshes(id, menu) {
  const C = CFG.menu, group = "menu:" + id;
  let open = 0;
  for (const q in PL) if (PL[q].menu && PL[q].menu.ui) open++;
  if ((open + 1) * MENU_MESHES > C.meshBudget) return false;
  const ui = menu.ui = { lines: {}, buttons: [], labels: [], looks: [] };
  let anchors = 0;
  const block = function (name, size, pos, keep) {
    menu.jobs.push(function () {
      const e = makeMesh(group, "BloxdBlock", { blockName: name, size: size }, pos);
      if (e === null) {
        menuCrowded(id);
        return renderMenu(id);
      }
      // 先に全員 (後から来る人も含む) へ非表示にしてから、本人だけ表示に戻す
      api.setTargetedPlayerSettingForEveryone(e, "canSee", false, true);
      api.setOtherEntitySettings(id, e, { canSee: true, canAttack: false });
      if (keep) keep(e);
    });
  };
  const text = function (r, u, keep) {
    block(ANCHOR_BLOCKS[anchors++ % ANCHOR_BLOCKS.length], [ANCHOR, ANCHOR, ANCHOR], textPos(menu, r, u), keep);
  };
  block("Black Concrete", panelSize(menu, C.width, C.height, 0.06), panelPos(menu, 0, 0, 0));       // 背面
  Object.keys(MENU_LINES).forEach(function (k) {
    text(MENU_LINES[k][0], MENU_LINES[k][1], function (e) { ui.lines[k] = e; });
  });
  for (let i = 0; i < 10; i++) {    // 0〜8 = 番号1〜9、9 = 番号0 (戻る)。大きさと色は renderMenu が決める
    const at = buttonSpot(i, 5);
    block("Blue Concrete", panelSize(menu, BTN.w, at.h, 0.08), panelPos(menu, at.r, at.u, 0.08), function (e) { ui.buttons[i] = e; });
    text(at.r, at.u, function (e) { ui.labels[i] = e; });
  }
  for (const e in LABELS) menu.jobs.push(function () { showLabel(id, e, false); });
  menu.jobs.push(function () {
    menu.ready = true;
    drawMenu(id);
  });
  return true;
}

// メニューの前に立つ本物のモブ。本人にだけ見え、戦わず、本人の方を見続ける
const MODELS = {};        // mobId -> 開いている playerId

// 立つ位置の床の高さ。床がなければメニューを開いた足元の高さ
function modelPos(menu) {
  const pos = panelPos(menu, CFG.menu.modelRight, 0, CFG.menu.modelNear), y = Math.floor(menu.anchor[1] + 0.1);
  for (let h = y; h > y - 4; h--) {
    if (api.getBlockSolidity(Math.floor(pos[0]), h - 1, Math.floor(pos[2]))) return [pos[0], h, pos[2]];
  }
  return [pos[0], menu.anchor[1], pos[2]];
}

// 開いた本人以外には、どの方法でも見えないようにする
function hideModel(e, owner) {
  api.setTargetedPlayerSettingForEveryone(e, "canSee", false, true);
  api.setTargetedPlayerSettingForEveryone(e, "opacity", 0, true);
  api.setTargetedPlayerSettingForEveryone(e, "canAttack", false, true);
  for (const q in PL) if (q !== owner && api.playerIsInGame(q)) api.setOtherEntitySettings(q, e, { canSee: false, opacity: 0, canAttack: false });
  api.setOtherEntitySettings(owner, e, { canSee: true, opacity: 1, canAttack: false });
}

function removeModel(id) {
  for (const e of Object.keys(MODELS)) {
    if (MODELS[e] !== id) continue;
    delete MODELS[e];
    removeUnit(e);
  }
}

// 毎秒と操作のたびに呼ばれる。消えていれば出し直し、押されてずれていれば戻す
function renderModel(id, menu, m) {
  const def = m ? CFG.mobs[m.typeId] : null;
  if (menu.model && (!def || menu.model.typeId !== m.typeId || !MODELS[menu.model.id])) {
    removeModel(id);
    menu.model = null;
  }
  if (!def) return;
  const pos = modelPos(menu);
  if (menu.model) {
    // 出した直後は相手側の読み込みが終わっておらず、設定が抜けることがあるので数回かけ直す
    if (menu.model.hides < 4) {
      menu.model.hides++;
      safe("menuMobHide", function () { hideModel(menu.model.id, id); });
    }
    const q = api.getPosition(menu.model.id);
    if (Math.hypot(q[0] - pos[0], q[1] - pos[1], q[2] - pos[2]) > 0.3) api.setPosition(menu.model.id, pos[0], pos[1], pos[2]);
    return;
  }
  spawning = true;
  const e = safe("menuMob", function () {
    return api.attemptSpawnMob(def.type, pos[0], pos[1], pos[2], { playSoundOnSpawn: false });
  });
  spawning = false;
  if (e === null || e === undefined) return;    // モブ数の上限など。次の毎秒処理で再試行
  MODELS[e] = id;
  menu.model = { id: e, typeId: m.typeId, hides: 0 };
  const hidden = safe("menuMobHide", function () {
    api.setMobSetting(e, "metaInfo", MOB_MARK);
    hideModel(e, id);
    return true;
  });
  if (!hidden) {      // ほかの人に見えてしまうくらいなら出さない
    removeModel(id);
    menu.model = null;
    return;
  }
  const set = { hostilityRadius: 0, territoryRadius: 0, runAwayRadius: 0, tameInfo: null, isRideable: false, onDeathItemDrops: [], onDeathAura: 0 };
  for (const k in set) safe("menuMobSet " + k, function () { api.setMobSetting(e, k, set[k]); });
  safe("menuMobPose", function () {
    api.setLifeformScale(e, def.view);
    api.setMobAiState(e, "watching", { targetId: id }, { hold: true });
  });
}

// 幅 width (ブロック) に収まる文字サイズで名札を作る。半角は全角の0.55倍で数える
function tagInfo(text, color, bg, width, maxPx, icon) {
  let len = icon ? 1.6 : 0;
  for (const ch of text) len += ch.charCodeAt(0) < 256 ? 0.55 : 1;
  const px = clamp(Math.floor(width / (Math.max(1, len) * CFG.menu.charW)), 10, maxPx);
  const content = [{ str: text, style: { color: color, fontSize: px + "px" } }];
  if (icon) content.unshift({ icon: icon, style: { fontSize: Math.round(px * 1.3) + "px" } });
  return { backgroundColor: bg || "rgba(0, 0, 0, 0)", content: content, healthbar: { display: "never" } };
}

function statGauge(value, max) {
  const n = clamp(Math.round(value / max * 8), 1, 8);
  return "■".repeat(n) + "□".repeat(8 - n);
}

// パネル左側の文字。preview = 最大まで育てたときの強さ
function mobLines(m, preview) {
  if (!m) return { name: ["モブ未所持", COL.white], rank: ["ガチャで仲間にしよう", COL.white] };
  const def = CFG.mobs[m.typeId], r = CFG.gacha.rarities[def.rarity];
  const v = preview ? Object.assign({}, m, { lv: CFG.growth.maxLv, stars: CFG.growth.maxStars }) : m, stats = getMobStats(v);
  const text = {
    name: [def.name, r.color],
    rank: ["Lv" + v.lv + " " + "★".repeat(v.stars) + "☆".repeat(CFG.growth.maxStars - v.stars), COL.gold],
    power: [(preview ? "最大の総合力 " : "総合力 ") + mobPower(v), preview ? COL.ok : COL.white],
    style: [CFG.traits[m.traitId].name + " / " + CFG.skills[m.skillId].name, COL.info],
  };
  for (const k of STAT_KEYS) {
    text[k] = [STAT_NAMES[k] + " " + stats[k], STAT_COLORS[k]];
    text[k + "Bar"] = [statGauge(stats[k], CFG.growth.barMax[k]), STAT_COLORS[k]];
  }
  return text;
}

function renderMenu(id) {
  const p = PL[id];
  if (!p || !p.menu) return;
  const menu = p.menu, page = currentPage(p), m = selectedMob(p);
  if (!menu.ui && menu.announce) {   // 3D表示が出せないときだけ、チャットに一覧を出す
    menu.announce = false;
    tell(id, "--- " + page.title + " ---\n" + page.items.map(function (it, i) { return (it.look === "info" ? "" : (i + 1) + ": ") + it.label + (it.desc ? " - " + it.desc : ""); }).join("\n") +
      "\n0: " + (menu.page === "home" ? "閉じる" : "戻る"), COL.info);
  }
  if (!menu.ui) {   // メッシュなし: チャットで現在の状態だけ伝える
    tell(id, (m ? mobTitle(m) + " / " : "") + page.note, COL.dim);
    return;
  }
  drawMenu(id);
}

// 今のページをパネルに描く。変わった所だけを更新する
function drawMenu(id) {
  const menu = PL[id].menu, ui = menu.ui;
  if (!ui || !menu.ready) return;      // 作成中。できあがったときにもう一度呼ばれる
  const p = PL[id], page = currentPage(p), m = selectedMob(p), note = page.note.split("\n");
  const text = Object.assign(mobLines(m, menu.preview), { title: [page.title, COL.gold], note0: [note[0], COL.white], note1: [note[1], COL.white] });
  const jobs = menu.jobs = [];
  const set = function (e, values) {   // 前と同じ内容なら何もしない
    const sig = JSON.stringify(values);
    if (menu.sig[e] === sig) return;
    jobs.push(function () {
      api.setOtherEntitySettings(id, e, values);
      menu.sig[e] = sig;
    });
  };
  for (const k in MENU_LINES) {
    const t = text[k];
    set(ui.lines[k], { nameTagInfo: t && t[0] ? tagInfo(t[0], t[1], null, MENU_LINES[k][2], MENU_LINES[k][3]) : null });
  }
  const rows = buttonRows(page.items.length);
  ui.buttons.forEach(function (e, i) {
    const item = i === 9 ? { label: menu.page === "home" ? "閉じる" : "戻る", look: "back" } : page.items[i];
    const look = item && (item.on ? "on" : item.look || "normal"), at = buttonSpot(i, rows), shape = look + rows;
    if (item && ui.looks[i] !== shape) {
      jobs.push(function () {
        reshapeMesh(e, "BloxdBlock", { blockName: BUTTON_BLOCKS[look], size: panelSize(menu, BTN.w, at.h, 0.08) });
        placeMesh(e, panelPos(menu, at.r, at.u, 0.08));
        placeMesh(ui.labels[i], textPos(menu, at.r, at.u));
        ui.looks[i] = shape;
      });
    }
    const press = !!item && look !== "info";
    set(e, { canSee: !!item, interactable: press, interactionPrompt: press ? item.label + (item.desc ? " - " + item.desc : "") : null });
    set(ui.labels[i], {
      nameTagInfo: item
        ? tagInfo((look === "info" ? "" : (i === 9 ? 0 : i + 1) + ". ") + item.label, look === "info" ? COL.info : COL.white,
          look === "info" ? null : "rgba(0, 0, 0, 0.35)", BTN.w - 0.14, 38, item.icon)
        : null,
    });
  });
  jobs.push(function () { renderModel(id, menu, m); });
  runMenuJobs(id);
}

function pressMenu(id, number) {
  const p = PL[id];
  if (!p || !p.menu) return;
  if (number === 0) {
    if (p.menu.page === "home") {
      sound(id, "rpgBookClose");
      return closeMenu(id);
    }
    goPage(PAGE_PARENT[p.menu.page] || "home")(id, p);
    return renderMenu(id);
  }
  const page = currentPage(p), item = page.items[number - 1];
  if (!item || !item.run) return tell(id, "その番号はありません", COL.bad);
  if (item.needMob && !selectedMob(p)) {
    return tell(id, "まずガチャでモブを仲間にしましょう (!gacha)", COL.info);
  }
  item.run(id, p);
  updateHud(id);
  renderMenu(id);
}

// ============================================================
// 13. HUD (右側の情報欄)
// ============================================================
function updateHud(id) {
  const p = PL[id];
  if (!p) return;
  const d = p.d;
  const names = function (count) {
    return getParty(id, count).map(mobTitle).join("\n      ") || "未編成";
  };
  const where = p.mode ? CFG.modes[p.mode].name + (p.mode === "duel" && !p.b ? "" : " ルーム" + CFG.areas[p.room].room) : p.area ? CFG.areas[p.area].name : "フィールド";
  const h = playerMode(id);
  const extra = (h && h.hud && safe("hudLines", function () { return h.hud(id); })) || [];
  const lines = p.menu && p.menu.ui ? [    // メニュー中は文字が重ならないよう最小限にする
    ["コイン " + d.coins + "  ガチャ石 " + d.gems, COL.white],
  ] : p.b ? [
    [where, COL.gold],
    ["コイン " + d.coins + "  ガチャ石 " + d.gems, COL.white],
    ["武器T" + d.weaponTier + "  防具T" + d.armorTier, "#ffb066"],
  ].concat(battleHudLines(p), extra) : [
    ["MOB PARTNER PVP", COL.gold],
    ["コイン " + d.coins + "  ガチャ石 " + d.gems, COL.white],
    ["武器 " + CFG.weapons[d.weaponTier].name + " (T" + d.weaponTier + ")", "#ffb066"],
    ["防具 " + CFG.armors[d.armorTier].name + " (T" + d.armorTier + ")", "#9fd8ff"],
    ["1体用 " + names(1), COL.ok],
    ["2体用 " + names(2), COL.ok],
  ].concat(extra, [["現在地 " + where, COL.dim]]);
  const sig = JSON.stringify(lines);
  if (sig === p.hudSig) return;
  safe("hud", function () {
    api.setClientOption(id, "RightInfoText", lines.map(function (l, i) {
      return { str: l[0] + (i < lines.length - 1 ? "\n" : ""), style: { color: l[1] } };
    }));
    p.hudSig = sig;
  });
}

// プレイヤー一覧 (リーダーボード)
const BOARD_COLUMNS = {
  name: { displayName: "名前", sortPriority: 0 },
  mode: { displayName: "モード", sortPriority: 1 },
  rating: { displayName: "レート", sortPriority: 2 },
  kills: { displayName: "キル", sortPriority: 3 },
  wins: { displayName: "勝利", sortPriority: 4 },
  coins: { displayName: "コイン", sortPriority: 5 },
};
const MODE_SHORT = { ffa1: "FFA 1体", ffa2: "FFA 2体", duel: "1vs1", solo: "ソロ" };
function updateBoard(id) {
  const p = PL[id], d = p.d;
  const v = { mode: MODE_SHORT[p.mode] || "ロビー", rating: d.rating, kills: d.kills, wins: d.wins, coins: d.coins };
  const sig = JSON.stringify(v);
  if (sig === p.boardSig) return;
  safe("board", function () {
    api.setTargetedPlayerSettingForEveryone(id, "lobbyLeaderboardValues", v, true);
    p.boardSig = sig;
  });
}

// ============================================================
// 14. チャットコマンド
// ============================================================
const COMMANDS = {
  help: function (id) {
    tell(id, "!play 1 / 2 / duel / solo 出撃 / !duel 1 または 2 / !solo 1 または 2 / !lobby 帰還 / !rank 順位", COL.info);
    tell(id, "!menu 育成メニュー / !dex キャラ図鑑 / !close 閉じる / !gacha 1回 / !gacha10 10連 / !event イベント (!event 10 で10連) / !move 技ガチャ10連 / !try 技名 技の動きを見る / !gear 装備強化 / !enchant エンチャント", COL.info);
    if (isAdmin(id)) tell(id, "管理者: !buildworld [エリア名 / new] / !addcoins 数 / !addgems 数 / !allmoves 全部の技", COL.dim);
  },
  menu: function (id) { openMenu(id); },
  dex: function (id) {
    if (!selectedMob(PL[id])) return tell(id, "まずガチャでモブを仲間にしましょう (!gacha)", COL.info);
    openMenu(id, "dex");
  },
  close: function (id) { closeMenu(id); },
  gacha: function (id) { doGacha(id, "normal", 1, "coins"); },
  gacha10: function (id) { doGacha(id, "normal", 10, "coins"); },
  event: function (id, arg) { doGacha(id, "event", arg === "10" ? 10 : 1, "coins"); },
  move: function (id) { doGacha(id, "move", 10, "coins"); },
  try: function (id, arg) {
    const k = Object.keys(CFG.moves).find(function (x) { return x === arg || CFG.moves[x].name === arg; }) || Object.keys(CFG.moves).find(function (x) { return arg && CFG.moves[x].name.indexOf(arg) >= 0; });
    if (!k) return tell(id, "!try 技名 (例: !try まっすぐレーザー)", COL.info);
    startDemo(id, k);
  },
  auto: function (id) { setManual(id, false); },
  order: function (id) { setManual(id, true); },
  gear: function (id) { openShopAt(id, "mpp_gear"); },
  enchant: function (id) { openShopAt(id, "mpp_enchant"); },
  lobby: function (id) {
    if (!getBuilt().lobby) return tell(id, "ロビーはまだ建築されていません。", COL.bad);
    toLobby(id);
  },
  play: function (id, arg, opt) {
    const key = { 1: "ffa1", 2: "ffa2", duel: "duel", solo: "solo" }[(arg || "").toLowerCase()];
    if (!key) return tell(id, "!play 1 (乱闘ソロ) / !play 2 (乱闘ダブル) / !play 1 3 (ルーム3) / !play duel / !play solo", COL.info);
    const ffa = key === "ffa1" || key === "ffa2";
    enterMode(id, key, ffa ? 0 : partyArg(opt), ffa ? int(Number(opt), 0, 0, 99) : 0);
  },
  duel: function (id, arg) {
    const n = partyArg(arg);
    if (PL[id].mode === "duel" && !PL[id].b) {
      if (n) joinQueue(id, n);
      else tell(id, "!duel 1 (1体戦) または !duel 2 (2体戦)", COL.info);
      return;
    }
    enterMode(id, "duel", n);
  },
  solo: function (id, arg) { enterMode(id, "solo", partyArg(arg)); },
  rank: function (id) {
    const list = (getRank() || []).slice(0, 10);
    tell(id, "--- ランキング (レート順、同点はキル数順) ---\n" + (list.map(function (e, i) {
      return (i + 1) + "位 " + e.n + "  レート " + e.r + " / キル " + e.k;
    }).join("\n") || "まだ記録がありません"), COL.gold);
  },
};
function partyArg(v) { return v === "1" ? 1 : v === "2" ? 2 : 0; }
const ADMIN_COMMANDS = {
  buildworld: function (id, arg) { startBuild(id, arg); },
  addcoins: function (id, arg) { grantTest(id, arg, addCoins, "コイン"); },
  allmoves: function (id) {
    for (const k of Object.keys(CFG.moves).concat(Object.keys(CFG.skills))) PL[id].d.moves[k] = PL[id].d.moves[k] || 1;
    markDirty(id);
    tell(id, "すべての技と必殺技を覚えました", COL.ok);
  },
  addgems: function (id, arg) { grantTest(id, arg, addGems, "ガチャ石"); },
};

function grantTest(id, arg, fn, unit) {
  const n = int(Number(arg), 0, 0, 1e7);
  if (!arg || !n) return tell(id, "数を指定してください", COL.bad);
  fn(id, n);
  tell(id, unit + " +" + n, COL.ok);
}

// 戻り値 true = このゲームの操作として処理した (チャットには流さない)
function handleChat(id, text) {
  const p = PL[id];
  if (!p) return false;
  const msg = text.trim();
  if (p.menu && /^\d$/.test(msg)) {
    pressMenu(id, Number(msg));
    return true;
  }
  if (msg[0] !== "!") return false;
  const parts = msg.slice(1).split(/\s+/);
  const name = parts[0].toLowerCase();
  if (Object.prototype.hasOwnProperty.call(COMMANDS, name)) {
    COMMANDS[name](id, parts[1], parts[2]);
    return true;
  }
  if (Object.prototype.hasOwnProperty.call(ADMIN_COMMANDS, name)) {
    if (isAdmin(id)) ADMIN_COMMANDS[name](id, parts[1]);
    else tell(id, "管理者専用のコマンドです。", COL.bad);
    return true;
  }
  return false;
}

// ============================================================
// 15. 召喚モブと戦闘状態
// ============================================================
// 相棒 (ally) と敵モブ (foe) を同じ表で管理する。移動は本家AIに任せ、
// 攻撃は strike() だけが行う。こうすると全種が同じ条件で戦え、主人や味方に当たることもない
const UNITS = {};         // mobId -> { id, kind, owner, name, atk, takenMul, reach, ... }
const mobTrash = [];
const MOB_MARK = "mpp";   // metaInfo に付ける目印。コード再読み込み後の残りモブを見分ける
let striking = false;     // strike() 実行中だけ true
let spawning = false;     // spawnUnit() 実行中だけ true
let aiCursor = 0;

function setFocus(id, target) {
  const b = PL[id] && PL[id].b;
  if (!b) return;
  b.focus = target;
  b.focusAt = api.now();
}

// 被弾の記録。by = 攻撃したプレイヤー (敵モブなら null)、source = 相棒が狙い返す相手
function noteHit(id, by, source) {
  const b = PL[id] && PL[id].b;
  if (!b) return;
  if (by) {
    b.hitBy = by;
    b.hitAt = api.now();
  }
  setFocus(id, source);
}

function removeUnit(id) {
  delete UNITS[id];
  try {
    api.despawnMob(id);
  } catch (e) {
    if (mobTrash.indexOf(id) < 0) mobTrash.push(id);
  }
}

function removeUnitsOf(owner, kind) {
  for (const id of Object.keys(UNITS)) {
    if (UNITS[id].owner === owner && (!kind || UNITS[id].kind === kind)) removeUnit(id);
  }
  const b = PL[owner] && PL[owner].b;
  if (b && kind !== "foe") for (const s of b.party) s.eid = null;
}

// 管理表にないのに目印が付いたモブ (再読み込み前の残りなど) を消す
function removeStrayMobs() {
  for (const id of mobTrash.splice(0)) removeUnit(id);
  for (const id of api.getMobIds()) {
    if (UNITS[id] || MODELS[id]) continue;
    if (safe("mobMark", function () { return api.getMobSetting(id, "metaInfo"); }) === MOB_MARK) removeUnit(id);
  }
}

// 倒された / 消えたときの処理。何度呼ばれても1回だけ働く
function unitLost(id) {
  const u = UNITS[id];
  if (!u) return;
  delete UNITS[id];
  const p = PL[u.owner];
  if (!p || !p.b) return;
  if (u.kind === "foe") return soloKill(u.owner, u);
  const slot = p.b.party.find(function (s) { return s.eid === id; });
  if (!slot) return;
  slot.eid = null;
  slot.downUntil = api.now() + CFG.battle.downMs;
  sound(u.owner, "horrorAccent1");
  tell(u.owner, u.name + " が倒れました。" + CFG.battle.downMs / 1000 + "秒後に復帰します。", COL.bad);
}

// settings は setMobSetting にそのまま渡す。生成できなければ null
function spawnUnit(type, pos, unit, settings, label, color) {
  spawning = true;
  const id = safe("spawnMob", function () {
    return api.attemptSpawnMob(type, pos[0], pos[1], pos[2], { name: label, playSoundOnSpawn: false });
  });
  spawning = false;
  if (id === null || id === undefined) return null;
  const B = CFG.battle, now = api.now();
  const u = Object.assign({
    id: id, pos: pos, reach: B.rangedReach[type] || B.reach, nextAtk: now + 600, ai: "", aiAt: 0,
    hurtAt: now, slowUntil: 0, stunUntil: 0, actUntil: 0, down: {}, speed: 1,
  }, unit);
  UNITS[id] = u;
  u.speedNow = u.speed;
  const all = Object.assign({
    metaInfo: MOB_MARK, maxHealth: u.hp, initialHealth: u.hp,
    baseRunningSpeed: B.runSpeed, runningSpeedMultiplier: u.speed,
    hostilityRadius: 0, territoryRadius: 0, runAwayRadius: 0, chaseRadius: 40,
    minFollowingRadius: 2.5, maxFollowingRadius: B.followDist,
    onDeathItemDrops: [], onDeathAura: 0, tameInfo: null, isRideable: false,
    isReceivingDamageCooldownGlobal: false, knockbackReceivedMultiplier: 0.6,
  }, settings);
  for (const k in all) safe("mobSetting " + k, function () { api.setMobSetting(id, k, all[k]); });
  safe("mobHealth", function () { api.setHealth(id, u.hp, undefined, true); });
  safe("mobTag", function () {
    const pvp = u.kind === "ally" && PL[u.owner].mode !== "solo";
    api.setTargetedPlayerSettingForEveryone(id, "canAttack", pvp, true);
    // 自分の相棒は照準をさえぎらない。ソロの敵は本人だけが攻撃できる
    api.setOtherEntitySetting(u.owner, id, "canAttack", u.kind === "foe");
    u.tag = { backgroundColor: "rgba(15, 18, 30, 0.7)", content: [{ str: label, style: { color: color, fontSize: "15px" } }], healthbar: { display: "always" } };
    api.setTargetedPlayerSettingForEveryone(id, "nameTagInfo", u.tag, true);
  });
  return u;
}

// 主人のそばの空いている場所。side = 1 / -1 で左右に振り分ける
function besidePos(pos, side) {
  const spots = [[1.6 * side, 0.6], [-1.6 * side, 0.6], [0, 1.8], [0, -1.8]];
  for (const s of spots) {
    const x = pos[0] + s[0], z = pos[2] + s[1];
    const free = [0, 1].every(function (h) { return !api.getBlockSolidity(Math.floor(x), Math.floor(pos[1] + 0.1) + h, Math.floor(z)); });
    if (free) return [x, pos[1] + 0.1, z];
  }
  return [pos[0], pos[1] + 0.1, pos[2]];
}

function summonAlly(id, i) {
  const p = PL[id], s = p.b.party[i], def = CFG.mobs[s.mob.typeId];
  const label = "[" + api.getEntityName(id) + "] " + def.name + " Lv." + s.mob.lv + " ★" + s.mob.stars;
  const pos = besidePos(p.b.pos, i ? -1 : 1);
  const u = spawnUnit(def.type, pos, {
    kind: "ally", owner: id, side: i ? -1 : 1, name: def.name,
    hp: s.stats.hp, atk: s.stats.atk, spa: s.stats.spa, takenMul: s.stats.damageTakenMul, lifesteal: s.stats.lifesteal, speed: s.stats.spd,
  }, null, label, CFG.gacha.rarities[def.rarity].color);
  if (!u) {
    s.downUntil = api.now() + 2000;    // モブ数の上限など。少し待って再試行
    return;
  }
  s.eid = u.id;
  burst([pos[0], pos[1] + 0.8, pos[2]], CFG.gacha.rarities[def.rarity].rgb, 24, 0.3);
}

function healFull(id) {
  safe("healFull", function () {
    api.setHealth(id, Math.max(api.getHealth(id), api.getClientOption(id, "maxHealth") || 100));
  });
}
function heal(lifeformId, amount) {
  safe("heal", function () { api.applyHealthChange(lifeformId, Math.max(1, Math.round(amount))); });
}

// 出撃開始。count = 1 (party1) / 2 (party2)。先に本人を戦闘場へ移動させてから呼ぶ
function startBattle(id, count) {
  const p = PL[id], now = api.now();
  closeMenu(id);
  const party = getParty(id, count).map(function (m) {
    const stats = getMobStats(m);
    stats.skillMul *= moveLvMul(p.d, m.skillId);
    const moves = m.moves.filter(Boolean).map(function (k, i) { return { key: k, mul: moveLvMul(p.d, k), cdUntil: now + 2500 + i * 1500 }; });
    return { mob: m, stats: stats, eid: null, downUntil: now + 300, cdUntil: 0, bar: 1, moves: moves, moveAt: 0, lastMove: "" };
  });
  for (const s of party) s.mob.sorties++;
  markDirty(id);
  const passive = { hp: 0, deal: 0, take: 0 };
  for (const s of party) for (const k in passive) passive[k] += s.stats.passive[k];
  p.b = {
    count: count, party: party, passive: passive, pos: api.getPosition(id),
    speedLevel: Math.max.apply(null, [0].concat(party.map(function (s) { return s.stats.ownerSpeed; }))),
    dead: false, deadAt: 0, safeUntil: now + CFG.battle.protectMs, streak: 0,
    hitBy: null, hitAt: 0, focus: null, focusAt: 0, swiftAt: 0, boostUntil: 0, regenAt: now + 3000,
    order: { kind: "follow" }, up: {}, down: {}, modSig: "", gain: newGain(),      // up / down = 技による強化と弱体, gain = 試合後に渡す経験値
  };
  safe("battleOptions", function () { api.setClientOptions(id, { maxHealth: 100 + passive.hp, initialHealth: 100 + passive.hp }); });
  safe("gear", function () { givePlayerGear(id); });
  safe("slot", function () { api.setSelectedInventorySlotI(id, CFG.slots.weapon); });
  healFull(id);
  updateHud(id);
}

// 図鑑の記録。いま連れている相棒全員に付ける
function countKill(id) {
  const b = PL[id] && PL[id].b;
  if (b) {
    for (const s of b.party) s.mob.kills++;
    b.gain.kills++;
  }
  markDirty(id);
}

const BATTLE_EFFECTS = ["Speed", "Jump Boost", "Damage", "Slowness", "Blindness"];
function endBattle(id, quitting) {
  const p = PL[id];
  if (!p || !p.b) return;
  removeUnitsOf(id);
  removeGroup("fx:" + id);
  safe("payXp", function () { payXp(id, quitting); });
  const shielded = p.b.shielded;
  p.b = null;
  if (quitting) return;
  if (shielded) safe("shieldEnd", function () { api.setShieldAmount(id, 0); });
  for (const e of BATTLE_EFFECTS) safe("removeEffect", function () { api.removeEffect(id, e); });
  safe("battleOptions", function () {
    api.setClientOptionToDefault(id, "maxHealth");
    api.setClientOptionToDefault(id, "initialHealth");
  });
}

// 撃破コールバックと isAlive の監視の両方から呼ばれる。先に来た方だけが働く
function playerDown(id, killer) {
  const p = PL[id];
  if (!p || !p.b || p.b.dead) return;
  const b = p.b, now = api.now();
  b.dead = true;
  b.deadAt = now;
  if ((!killer || killer === id) && now - b.hitAt < CFG.battle.creditMs) killer = b.hitBy;
  if (!killer || killer === id || !PL[killer] || !PL[killer].b || PL[killer].mode !== p.mode) killer = null;
  removeUnitsOf(id);
  removeGroup("fx:" + id);
  const h = playerMode(id);
  b.up = {};
  b.down = {};
  if (h && h.onDeath) safe("onDeath", function () { h.onDeath(id, killer); });
  safe("payXp", function () { payXp(id); });        // 倒れたら、そこまでの分をまとめて受け取る
}

function playerUp(id) {
  const p = PL[id], b = p.b, now = api.now();
  b.dead = false;
  b.pos = api.getPosition(id);
  b.hitBy = null;
  b.safeUntil = now + CFG.battle.protectMs;
  b.swiftAt = 0;
  b.order = { kind: "follow" };
  for (const s of b.party) s.downUntil = now + 300;
  setAura(id);               // 死亡で減った分を戻す
  safe("gear", function () { givePlayerGear(id); });
  healFull(id);
  const h = playerMode(id);
  if (h && h.onRevive) safe("onRevive", function () { h.onRevive(id); });
}

// 攻撃対象の一覧: { id, pos, isPlayer }
function hostilesOf(id) {
  const out = [], p = PL[id];
  if (!p || !p.b) return out;
  const okOwner = {};
  if (p.mode !== "solo") {
    for (const q in PL) {
      if (q === id || !PL[q].b || PL[q].b.dead || !mayHurt(id, q)) continue;
      okOwner[q] = true;
      out.push({ id: q, pos: PL[q].b.pos, isPlayer: true });
    }
  }
  for (const k in UNITS) {
    const u = UNITS[k];
    if (u.kind === "foe" ? u.owner === id : okOwner[u.owner]) out.push({ id: k, pos: u.pos, isPlayer: false });
  }
  return out;
}

// 一覧を作ったあとに、別の攻撃で倒れた相手を除く
function stillThere(t) {
  return t.isPlayer ? !!(PL[t.id] && PL[t.id].b && !PL[t.id].b.dead) : !!UNITS[t.id];
}

function pickTarget(list, from, center, range, focus) {
  let best = null, bestScore = Infinity;
  for (const t of list) {
    if (dist(t.pos, center) > range || !stillThere(t)) continue;
    const score = dist(t.pos, from) + (t.isPlayer ? 0 : 1.5) - (t.id === focus ? 8 : 0);
    if (score < bestScore) { best = t; bestScore = score; }
  }
  return best;
}

function setAi(u, state, targetId, now, pos) {
  const key = state + ":" + (pos ? pos.join() : targetId);
  if (u.ai === key && now - u.aiAt < 2500) return;
  safe("setMobAi", function () {
    api.setMobAiState(u.id, state, pos ? { pos: pos } : { targetId: targetId }, { hold: true });
    u.ai = key;
    u.aiAt = now;
  });
}

function clearLine(a, b) {
  const d = dist(a, b), n = Math.ceil(d / 0.7);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (api.getBlockSolidity(Math.floor(a[0] + (b[0] - a[0]) * t), Math.floor(a[1] + 1.2 + (b[1] - a[1]) * t), Math.floor(a[2] + (b[2] - a[2]) * t))) return false;
  }
  return true;
}

function pvpDamage(atk) { return CFG.battle.pvpCap * atk / (atk + CFG.battle.pvpHalf); }

// 召喚モブの一撃。戻り値はダメージが通ったかどうか
function strike(u, t, damage) {
  const d = dist(u.pos, t.pos) || 1;
  const dir = [0, 1, 2].map(function (i) { return (t.pos[i] - u.pos[i]) / d; });
  striking = true;
  const hit = safe("strike", function () {
    return api.applyMeleeHit(u.id, t.id, dir, null, {
      damage: Math.max(1, Math.round(damage)), horizontalKbMultiplier: 0.5, verticalKbMultiplier: 0.5,
    });
  });
  striking = false;
  if (hit && t.isPlayer) noteHit(t.id, u.kind === "ally" ? u.owner : null, u.id);
  return !!hit;
}

// 受けるダメージの倍率。技による強化と弱体も含む
function takenOf(u) {
  const b = u.kind === "ally" && PL[u.owner] ? PL[u.owner].b : null, now = api.now();
  return u.takenMul * (b ? upOf(b, "def", now) : 1) * (downOf(u, "soft", now) ? CFG.moveRule.softMul : 1);
}
// モブの攻撃倍率: 技による強化と弱体、特性「ピンチのいじ」。spec = 特殊技か
function attackMul(u, now, spec) {
  const weak = downOf(u, "weak", now) ? CFG.moveRule.weakMul : 1, b = u.kind === "ally" && PL[u.owner] ? PL[u.owner].b : null;
  if (!b) return weak;
  const s = b.party.find(function (x) { return x.eid === u.id; });
  const pinch = s && s.stats.pinchMul > 1 && api.getHealth(u.id) <= s.stats.hp / 3;
  return weak * upOf(b, spec ? "spa" : "atk", now) * (pinch ? s.stats.pinchMul : 1);
}

function tryAttack(u, t, now) {
  if (now < u.nextAtk || now < u.stunUntil) return;
  const flat = Math.hypot(t.pos[0] - u.pos[0], t.pos[2] - u.pos[2]);
  if (flat > u.reach || Math.abs(t.pos[1] - u.pos[1]) > 3) return;
  const ranged = u.reach > 4;
  if (ranged && !clearLine(u.pos, t.pos)) return;
  u.nextAtk = now + CFG.battle.attackMs;
  if (ranged) {
    for (let i = 1; i <= 4; i++) {
      const k = i / 5;
      burst([u.pos[0] + (t.pos[0] - u.pos[0]) * k, u.pos[1] + 1.3 + (t.pos[1] - u.pos[1]) * k, u.pos[2] + (t.pos[2] - u.pos[2]) * k], [230, 230, 230], 3, 0.2, "arrow");
    }
  }
  const ally = u.kind === "ally";
  const damage = (t.isPlayer ? (ally ? pvpDamage(u.atk) : u.atk) : u.atk * (ally ? CFG.battle.pveMul : 1)) * attackMul(u, now);
  if (strike(u, t, damage) && u.lifesteal) heal(u.owner, Math.min(6, damage * u.lifesteal));
}

function warpUnit(u, pos) {
  api.setPosition(u.id, pos[0], pos[1], pos[2]);
  u.pos = pos;
  u.ai = "";
}

function stepAlly(u, b, list, now) {
  if (now < u.actUntil) return;            // 技の動きの途中
  const B = CFG.battle, d = dist(u.pos, b.pos);
  if (PL[u.owner].d.manual) return stepOrdered(u, b, list, d, now);
  if (d > B.warpDist) warpUnit(u, besidePos(b.pos, u.side));
  const t = d > B.followDist ? null : pickTarget(list, u.pos, b.pos, B.seek, now - b.focusAt < B.focusMs ? b.focus : null);
  safe("move", function () { useMove(u, b, t, now); });
  if (now < u.actUntil) return;            // 技を始めたら、動きが終わるまで追いかける指示を出さない
  if (!t || !stillThere(t)) return setAi(u, "following", u.owner, now);
  setAi(u, "chasing", t.id, now);
  tryAttack(u, t, now);
}

// ---------- 指示モード ----------
// b.order = { kind: "follow" } / { kind: "attack", target } / { kind: "go", pos }
// 指示された相手だけを追いかける。それ以外の敵には、手が届くときだけ反撃する
function stepOrdered(u, b, list, d, now) {
  const B = CFG.battle;
  if (b.order.kind === "attack") {
    const target = list.find(function (x) { return x.id === b.order.target; });
    if (target && stillThere(target) && dist(target.pos, b.pos) <= B.orderRange + 4) {
      if (d > B.orderRange + 8) warpUnit(u, besidePos(b.pos, u.side));
      safe("move", function () { useMove(u, b, target, now); });
      if (now < u.actUntil) return;            // 技を始めたら、動きが終わるまで追いかける指示を出さない
      if (!stillThere(target)) return;
      setAi(u, "chasing", target.id, now);
      return tryAttack(u, target, now);
    }
    b.order = { kind: "follow" };         // 倒したか、離れすぎた
  }
  if (b.order.kind === "go" && d > B.orderRange + 8) b.order = { kind: "follow" };
  if (b.order.kind === "follow" && d > B.warpDist) warpUnit(u, besidePos(b.pos, u.side));
  const near = pickTarget(list, u.pos, u.pos, Math.max(u.reach, 3.6), now - b.focusAt < B.focusMs ? b.focus : null);
  safe("move", function () { useMove(u, b, near, now); });
  if (now < u.actUntil) return;            // 技を始めたら、動きが終わるまで追いかける指示を出さない
  if (b.order.kind === "follow") setAi(u, "following", u.owner, now);
  else if (Math.hypot(u.pos[0] - b.order.pos[0], u.pos[2] - b.order.pos[2]) > 1.8) setAi(u, "runningToPosition", null, now, b.order.pos);
  else setAi(u, "watching", near ? near.id : u.owner, now);
  if (near && stillThere(near)) tryAttack(u, near, now);
}

function giveOrder(id) {
  const b = PL[id].b;
  if (!b || b.dead) return;
  const say = function (text) {
    safe("orderText", function () { api.queueMiddleTextLower(id, text, 900); });
    sound(id, "uiClick");
    updateHud(id);
  };
  if (api.isPlayerCrouching(id)) {
    b.order = { kind: "follow" };
    return say("ついてきて");
  }
  b.pos = api.getPosition(id);
  const aim = aimPoint(id, CFG.battle.orderRange);
  if (aim.enemy) {
    b.order = { kind: "attack", target: aim.enemy.id };
    burst([aim.pos[0], aim.pos[1] + 1.2, aim.pos[2]], [255, 80, 60], 16, 0.35, "critical_hit");
    return say("あいつを攻撃");
  }
  b.order = { kind: "go", pos: aim.pos };
  burst([aim.pos[0], aim.pos[1] + 0.3, aim.pos[2]], [120, 220, 255], 20, 0.3, "glint", 0.4);
  say("そこで待って");
}

function setManual(id, on) {
  const p = PL[id];
  p.d.manual = on;
  markDirty(id);
  if (p.b) {
    p.b.order = { kind: "follow" };
    givePlayerGear(id);
  }
  sound(id, "uiClick");
  tell(id, on ? "相棒の動き: 指示を出す。出撃中は4番スロットの右クリックで、敵を見て攻撃、地面を見て移動、しゃがんで呼び戻します。" : "相棒の動き: 自動。近くの敵を自分で見つけて戦います。", COL.ok);
  updateHud(id);
}

function stepFoe(u, b, now) {
  // 落下や引っかかりでウェーブが終わらなくなるのを防ぐ
  if (areaAt(u.pos) !== PL[u.owner].room || u.pos[1] < CFG.areas[PL[u.owner].room].origin[1] - 2 || now - u.hurtAt > 25000) {
    warpUnit(u, soloSpawnPos(PL[u.owner].room, b.pos, now - u.hurtAt > 25000 ? 4 : 7));
    u.hurtAt = now;
  }
  const list = [{ id: u.owner, pos: b.pos, isPlayer: true }];
  for (const s of b.party) if (s.eid && UNITS[s.eid]) list.push({ id: s.eid, pos: UNITS[s.eid].pos, isPlayer: false });
  const t = pickTarget(list, u.pos, u.pos, 99, null);
  setAi(u, "chasing", t.id, now);
  if (u.boss && now > u.slamAt && dist(u.pos, b.pos) < CFG.solo.boss.slamRadius + 1) bossSlam(u, now);
  tryAttack(u, t, now);
}

function stepUnit(id, cache, now) {
  const u = UNITS[id];
  if (!u) return;
  const pos = safe("unitPos", function () { return api.isAlive(id) ? api.getPosition(id) : null; });
  if (!pos) return unitLost(id);
  u.pos = pos;
  const b = PL[u.owner] && PL[u.owner].b;
  if (!b || b.dead) return removeUnit(id);     // 主人がいない相棒は残さない
  applySpeed(u, now);
  if (u.kind === "foe") return stepFoe(u, b, now);
  if (!cache[u.owner]) cache[u.owner] = hostilesOf(u.owner);
  stepAlly(u, b, cache[u.owner], now);
}

// 出撃中の本人の処理: 再召喚、特性の常時効果、必殺技ゲージ
function stepPlayer(id, now) {
  const b = PL[id].b;
  b.party.forEach(function (s, i) {
    if (!s.eid && now >= s.downUntil) summonAlly(id, i);
    const total = s.stats.skillCdMs;
    const bar = s.cdUntil > now ? Math.floor((1 - (s.cdUntil - now) / total) * 4) / 4 : 1;
    if (bar !== s.bar) {
      s.bar = bar;
      giveSkillItem(id, i);
      if (bar === 1) sound(id, "beep");
    }
  });
  if (b.speedLevel && now >= b.swiftAt && now >= b.boostUntil) {   // 俊足: 切れる前に掛け直す
    b.swiftAt = now + 5000;
    safe("swift", function () { api.applyEffect(id, "Speed", 7000, { inbuiltLevel: b.speedLevel }); });
  }
  refreshMods(id);                                                 // 切れた強化と弱体を戻す
  if (now >= b.regenAt) {                                          // 再生: 3秒ごと
    b.regenAt = now + 3000;
    for (const s of b.party) {
      if (!s.stats.regenPerSec) continue;
      heal(id, 100 * s.stats.regenPerSec * 3);
      if (s.eid) heal(s.eid, s.stats.hp * s.stats.regenPerSec * 3);
    }
  }
}

function battleTick() {
  const now = api.now();
  for (const id of Object.keys(PL)) {
    if (!PL[id].b) continue;
    safe("stepPlayer", function () {
      const b = PL[id].b, alive = api.isAlive(id);
      if (!alive) return playerDown(id, null);
      if (b.dead) {
        if (now - b.deadAt > 500) playerUp(id);
        return;
      }
      b.pos = api.getPosition(id);
      stepPlayer(id, now);
    });
  }
  // 時間切れになりそうなら中断し、次回は続きのモブから始める
  const ids = Object.keys(UNITS), cache = {};
  for (let n = 0; n < ids.length; n++) {
    const i = (aiCursor + n) % ids.length;
    if (api.isNearInterrupt()) {
      aiCursor = i;
      return;
    }
    safe("stepUnit", function () { stepUnit(ids[i], cache, now); });
  }
  aiCursor = 0;
}

function battleHudLines(p) {
  const now = api.now(), lines = [];
  p.b.party.forEach(function (s, i) {
    const hp = s.eid ? "HP " + Math.max(0, Math.ceil(safe("hudHp", function () { return api.getHealth(s.eid); }) || 0)) + "/" + s.stats.hp
      : p.b.dead ? "待機" : "復帰まで " + Math.max(0, Math.ceil((s.downUntil - now) / 1000)) + "秒";
    lines.push([mobTitle(s.mob) + "  " + hp, s.eid ? COL.ok : COL.bad]);
    if (s.lastMove && now < s.moveAt) lines.push(["  " + s.lastMove, COL.info]);
    const left = Math.ceil((s.cdUntil - now) / 1000);
    lines.push(["  必殺技" + (i + 1) + " " + CFG.skills[s.mob.skillId].name + ": " + (left > 0 ? "あと" + left + "秒" : "使用可能"), left > 0 ? COL.dim : COL.gold]);
  });
  const up = Object.keys(UP_NAMES).filter(function (k) { return upOf(p.b, k, now) !== 1; }).map(function (k) { return UP_NAMES[k]; });
  const down = [downOf(p.b, "weak", now) ? "攻撃" : "", downOf(p.b, "soft", now) ? "防御" : ""].filter(Boolean);
  if (up.length) lines.push(["上昇中: " + up.join(" "), COL.ok]);
  if (down.length) lines.push(["低下中: " + down.join(" "), COL.bad]);
  if (p.b.gain.xp) lines.push(["試合後の経験値 +" + p.b.gain.xp, COL.info]);
  if (p.d.manual) lines.push(["指示: " + { follow: "ついてくる", attack: "攻撃", go: "待機" }[p.b.order.kind], COL.gold]);
  return lines;
}

// 報酬をまとめて渡す。r = { coins, gems, xp }。xp は試合が終わるまでためておく
function giveReward(id, r, label) {
  const p = PL[id];
  if (!p) return;
  if (r.coins) {
    addCoins(id, r.coins);
    p.d.aura = Math.min(CFG.table.maxAuraLevel * 100, p.d.aura + r.coins * CFG.table.auraPerCoin);
    setAura(id);
  }
  if (r.gems) addGems(id, r.gems);
  if (r.xp && p.b) p.b.gain.xp += r.xp;
  if (!label) return;
  sound(id, "coinsDrop");
  tell(id, label + ": +" + r.coins + "コイン" + (r.gems ? " / +" + r.gems + "ガチャ石" : ""), COL.gold);
}

function bigText(id, text, ms, color) {
  safe("bigText", function () { api.queueMiddleTextUpper(id, [{ str: text, style: { color: color || COL.gold } }], ms); });
}

// ============================================================
// 16. サポート必殺技
// ============================================================
function giveSkillItem(id, i) {
  const s = PL[id].b.party[i], sk = CFG.skills[s.mob.skillId];
  safe("skillItem", function () {
    api.setItemSlot(id, CFG.slots.skill[i], CFG.battleItems.skill[i], null, {
      customDisplayName: "必殺技" + (i + 1) + ": " + sk.name, customDescription: CFG.mobs[s.mob.typeId].name + " / " + sk.desc,
      customAttributes: { bar: { fraction: s.bar, colour: s.bar < 1 ? "#ff9d4a" : "#7cfc9a" } },
    });
  });
}

function skillDamage(stats, sk, isPlayer) {
  return Math.max(1, Math.round(rawDamage(stats, sk, isPlayer)));
}

function skillHit(id, t, s, sk) {
  if (!stillThere(t)) return false;
  const b = PL[id].b, now = api.now(), up = upOf(b, sk.spec ? "spa" : "atk", now) * (downOf(b, "weak", now) ? CFG.moveRule.weakMul : 1);
  return safe("skillHit", function () {
    return api.attemptApplyDamage({
      eId: id, hitEId: t.id, attemptedDmgAmt: Math.max(1, Math.round(skillDamage(s.stats, sk, t.isPlayer) * up)), withItem: CFG.battleItems.skill[0],
      horizontalKbMultiplier: 0, verticalKbMultiplier: 0, ignoreOtherEntitySettingCanAttack: true, damageCause: "Effect",
    });
  });
}

function hostilesNear(id, center, radius) {
  return hostilesOf(id).filter(function (t) { return dist(t.pos, center) <= radius; });
}

function slowDown(t, ms, level) {
  safe("slow", function () { api.applyEffect(t.id, "Slowness", ms, { inbuiltLevel: level }); });
  const u = UNITS[t.id];
  if (!u) return;
  const now = api.now();
  u.slowUntil = Math.max(u.slowUntil, now + ms);
  if (level >= 3) u.stunUntil = Math.max(u.stunUntil, now + ms);      // 強い効果では攻撃もできない
  applySpeed(u, now);
}

// only = その人にだけ聞かせる
function soundAt(pos, name, rate, only) {
  if (only) return sound(only, name, rate);
  safe("soundAt", function () { api.broadcastSound(name, 0.8, rate || 1, { playerIdOrPos: pos, maxHearDist: 24 }); });
}

// 視線の先: 照準に近い敵がいればその足元、いなければ最初のブロックか最大距離。戻り値 { enemy, pos }
function aimPoint(id, range) {
  const pos = api.getPosition(id), dir = api.getPlayerFacingInfo(id).dir;
  const eye = [pos[0], pos[1] + 1.5, pos[2]];
  let best = null, bestOff = 1.6;
  for (const t of hostilesNear(id, pos, range + 1)) {
    const v = [t.pos[0] - eye[0], t.pos[1] + 0.9 - eye[1], t.pos[2] - eye[2]];
    const along = v[0] * dir[0] + v[1] * dir[1] + v[2] * dir[2];
    if (along <= 0 || along > range) continue;
    const off = Math.hypot(v[0] - dir[0] * along, v[1] - dir[1] * along, v[2] - dir[2] * along);
    if (off < bestOff && clearLine(pos, t.pos)) { best = t; bestOff = off; }
  }
  if (best) return { enemy: best, pos: best.pos.slice() };
  let last = eye;
  for (let d = 0.5; d <= range; d += 0.5) {
    const q = [eye[0] + dir[0] * d, eye[1] + dir[1] * d, eye[2] + dir[2] * d];
    if (api.getBlockSolidity(Math.floor(q[0]), Math.floor(q[1]), Math.floor(q[2]))) break;
    last = q;
  }
  let y = Math.floor(last[1]);
  for (let i = 0; i < 8 && !api.getBlockSolidity(Math.floor(last[0]), y - 1, Math.floor(last[2])); i++) y--;
  return { enemy: null, pos: [last[0], y, last[2]] };
}

// 引数: id, 編成スロット s, 必殺技の設定 sk, 自分の位置 pos, 狙った場所 at (range がある技)
const SKILL_FX = {
  shockwave: function (id, s, sk, pos) {
    burst([pos[0], pos[1] + 0.5, pos[2]], [255, 230, 170], 70, 0.5, "generic_2", 2.5);
    soundAt(pos, "cannonFire1");
    for (const t of hostilesNear(id, pos, sk.radius)) {
      skillHit(id, t, s, sk);
      if (!stillThere(t)) continue;
      const d = Math.hypot(t.pos[0] - pos[0], t.pos[2] - pos[2]) || 1;
      safe("push", function () {
        api.applyImpulse(t.id, (t.pos[0] - pos[0]) / d * sk.push, sk.push * 0.55, (t.pos[2] - pos[2]) / d * sk.push);
      });
    }
  },
  freeze: function (id, s, sk, pos) {
    burst([pos[0], pos[1] + 0.6, pos[2]], [170, 225, 255], 80, 0.4, "snowflake", 4);
    soundAt(pos, "glass1", 0.8);
    for (const t of hostilesNear(id, pos, sk.radius)) {
      skillHit(id, t, s, sk);
      if (stillThere(t)) slowDown(t, sk.durationMs, sk.level);
    }
  },
  heal: function (id, s, sk, pos) {
    burst([pos[0], pos[1] + 1.4, pos[2]], [255, 110, 140], 24, 0.45, "heart", 0.8);
    soundAt(pos, "magicAccent1");
    const frac = sk.healFrac * s.stats.skillMul;
    heal(id, (100 + PL[id].b.passive.hp) * frac);
    for (const x of PL[id].b.party) {
      if (!x.eid) continue;
      heal(x.eid, x.stats.hp * frac);
      const q = UNITS[x.eid].pos;
      burst([q[0], q[1] + 1.2, q[2]], [255, 110, 140], 12, 0.4, "heart", 0.6);
    }
  },
  speed: function (id, s, sk, pos) {
    burst([pos[0], pos[1] + 0.3, pos[2]], [150, 255, 190], 36, 0.3, "drift", 0.7);
    soundAt(pos, "drumSwish1");
    PL[id].b.boostUntil = api.now() + sk.durationMs;
    api.applyEffect(id, "Speed", sk.durationMs, { inbuiltLevel: sk.level });
    api.applyEffect(id, "Jump Boost", sk.durationMs, { inbuiltLevel: sk.level });
  },
  thunder: function (id, s, sk, pos, at) {
    const group = "fx:" + id;
    // 稲妻の柱 (0.35秒で消える)
    if (meshCount("fx:") < 30) {
      [[0.15, 1.5], [-0.2, 4], [0.1, 6.5]].forEach(function (seg) {
        const e = makeMesh(group, "Box", { width: 0.28, height: 2.7, depth: 0.28, diffuseColor: [255, 245, 150], emissiveColor: [255, 245, 150] }, [at[0] + seg[0], at[1] + seg[1], at[2] - seg[0]]);
        later(350, function () { removeMesh(e); });
      });
    }
    burst([at[0], at[1] + 0.4, at[2]], [255, 240, 120], 50, 0.4, "glint", 0.8);
    soundAt(at, "zapAccent1");
    for (const t of hostilesNear(id, at, sk.radius)) skillHit(id, t, s, sk);
  },
  poison: function (id, s, sk, pos) {
    soundAt(pos, "extinguisherSpray", 0.7);
    const session = PL[id].b, victims = {};
    for (const t of hostilesNear(id, pos, sk.radius)) victims[t.id] = true;
    for (let ms = 0; ms < sk.durationMs; ms += 1000) {
      later(ms, function () {
        if (!PL[id] || PL[id].b !== session || session.dead) return;   // 帰還・死亡で効果も終わる
        burst([pos[0], pos[1] + 0.4, pos[2]], [110, 200, 80], 45, 0.8, "pixel_puff_6", 4);
        for (const t of hostilesOf(id)) {
          if (!victims[t.id]) continue;
          skillHit(id, t, s, sk);
          burst([t.pos[0], t.pos[1] + 1, t.pos[2]], [110, 200, 80], 8, 0.4, "pixel_puff_6");
        }
      });
    }
  },
  power: function (id, s, sk, pos) {
    burst([pos[0], pos[1] + 1, pos[2]], [255, 90, 60], 40, 0.35, "critical_hit", 0.7);
    soundAt(pos, "trumpetFlare");
    api.applyEffect(id, "Damage", sk.durationMs, { inbuiltLevel: sk.level });
  },
};

function useSkill(id, i) {
  const b = PL[id].b, s = b && b.party[i], now = api.now();
  if (!s || b.dead) return;
  const sk = CFG.skills[s.mob.skillId];
  const hint = function (text) { safe("hint", function () { api.queueMiddleTextLower(id, text, 900); }); };
  if (!s.eid) return hint(CFG.mobs[s.mob.typeId].name + " が復帰するまで使えません");
  if (now < s.cdUntil) return hint(sk.name + " あと" + Math.ceil((s.cdUntil - now) / 1000) + "秒");
  s.cdUntil = now + s.stats.skillCdMs;
  s.bar = 0;
  b.safeUntil = 0;
  b.pos = api.getPosition(id);
  const aim = sk.range ? aimPoint(id, sk.range).pos : b.pos;
  SKILL_FX[s.mob.skillId](id, s, sk, b.pos, aim);
  safe("ultScene", function () { ultScene(id, s, aim); });
  giveSkillItem(id, i);
  bigText(id, sk.name, 700, CFG.gacha.rarities[CFG.mobs[s.mob.typeId].rarity].color);
  updateHud(id);
}

// ============================================================
// 16-2. 技の演出エンジン
// ============================================================
// SCENE は動いている部品の一覧。{ at, ms, path } は時刻 at から ms の間、path(k) (k = 0〜1) の位置を動くブロック、
// { at, ms, run } は同じ間 run(k) を毎tick呼ぶだけのもの (モブの体の動き)。sceneTick が1つの場所でまとめて動かす。
// メッシュの空きが足りないときは、ブロックの代わりに粒子で同じ道筋を描く
const SCENE = [];
const TAU = Math.PI * 2;
const sin = Math.sin, cos = Math.cos;
function easeOut(k) { return 1 - (1 - k) * (1 - k); }
function easeIn(k) { return k * k; }
function mix(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
function off(p, x, y, z) { return [p[0] + x, p[1] + y, p[2] + z]; }
function times(n, fn) { for (let i = 0; i < n; i++) fn(i); }

// 見た目だけの処理用。本家側で使えなければ、記録を残さずその後は呼ばない
const MAYBE_OFF = {};
function maybe(label, fn) {
  if (MAYBE_OFF[label]) return;
  try {
    fn();
  } catch (e) {
    if (!noteApiLimit(e)) MAYBE_OFF[label] = true;
  }
}

// 動いている相手の今の位置。同じtickでは1回しか問い合わせない
const LIVE_POS = {};
function livePos(id, last) {
  const c = LIVE_POS[id];
  if (c && c.tick === tickCount) return c.pos;
  let pos = last;
  try { pos = api.getPosition(id) || last; } catch (e) { noteApiLimit(e); }
  LIVE_POS[id] = { tick: tickCount, pos: pos };
  return pos;
}

// 絵を見せる向きを決める。平らな絵が真横を向いて線にならないよう、見ている人 (主人) の位置に合わせる
//   af 技の向き, aF 技の向きに近くて絵が見える向き, aV 見ている人の正面。hF, hV はその向きの長さ1の矢印, v は視線の向き
function aimView(c, to) {
  const eye = c.O(), vx = (c.p0[0] + to[0]) / 2 - eye[0], vz = (c.p0[2] + to[2]) / 2 - eye[2], wide = 0.9;
  const av = Math.hypot(vx, vz) > 0.6 ? Math.atan2(vz, vx) : Math.atan2(c.fz, c.fx);
  c.af = Math.atan2(c.fz, c.fx);
  const d = Math.atan2(sin(c.af - av), cos(c.af - av)), s = d < 0 ? -1 : 1;
  c.aF = Math.abs(sin(d)) >= sin(wide) ? c.af : av + s * (Math.abs(d) < Math.PI / 2 ? wide : Math.PI - wide);
  c.aV = av + s * Math.PI / 2;
  c.hF = [cos(c.aF), sin(c.aF)];
  c.hV = [cos(c.aV), sin(c.aV)];
  c.v = [cos(av), sin(av)];
}

// 技1回分の情報。u = 相棒, t = 相手 (サポート技では null のこともある), demo = 「動きを見る」のとき true
function makeCast(id, u, s, t, mv, x, demo) {
  const p = PL[id], session = demo ? p.demo : p.b, el = ELEMENTS[mv.el], p0 = u.pos.slice();
  const c = { id: id, u: u, s: s, t: t, mv: mv, x: x, demo: !!demo, el: el, p0: p0, n: mv.n || 0, size: mv.s || 1, r: mv.r || 0, begin: api.now(), len: 0, dealt: {}, meshes: 0 };
  c.group = (demo ? "demo:" : "fx:") + id;
  c.live = function () { return !!PL[id] && (demo ? PL[id].demo === session : PL[id].b === session && !session.dead); };
  c.actorLive = function () { return demo ? !!MODELS[u.id] : UNITS[u.id] === u; };
  // 足元の位置: U 相棒, T 相手, O 主人。胸の高さ: A 相棒, B 相手
  c.U = function () { return u.pos; };
  c.O = function () { return livePos(id, session.pos || p0); };
  c.T = function () {
    if (!t) return c.O();
    if (t.id && stillThere(t)) t.pos = livePos(t.id, t.pos);
    return t.pos;
  };
  c.A = function () { return off(c.U(), 0, 0.9, 0); };
  c.B = function () { return off(c.T(), 0, 0.9, 0); };
  const to = c.T(), d = Math.hypot(to[0] - p0[0], to[2] - p0[2]);
  c.d = Math.max(d, 1);
  c.fx = d > 0.1 ? (to[0] - p0[0]) / d : 0;
  c.fz = d > 0.1 ? (to[2] - p0[2]) / d : 1;
  aimView(c, to);
  c.g = to.slice();                                              // 使った瞬間の相手の足元。範囲技はここに落ちるので、動けば避けられる
  c.C = function () { return mv.self ? c.U() : c.g; };           // 範囲技の中心
  c.K = function () { return mv.me && !demo ? c.O() : c.U(); };   // サポート技を出す足元。実演では、外から見えるようにモブの方へ出す
  c.w = function (a, f, r, y) { return [a[0] + c.fx * f - c.fz * r, a[1] + y, a[2] + c.fz * f + c.fx * r]; };   // 前, 右, 上へずらす
  c.wait = function (ms, fn) { later(ms, function () { if (c.live()) fn(); }); };
  return c;
}

// 部品を1つ足す。mat は属性の何番目のブロックか、ブロック名。size は関数でもよい (出す瞬間に決まる)。trail を付けると通ったあとに粒子が残る
function put(c, at, ms, size, mat, path, trail) {
  c.len = Math.max(c.len, at + ms);
  SCENE.push({ c: c, at: c.begin + at, ms: ms, size: size, mat: mat, path: path, trail: !!trail, mesh: null, ghost: false, tries: 0 });
}
function act(c, at, ms, run, end) {
  c.len = Math.max(c.len, at + ms);
  SCENE.push({ c: c, at: c.begin + at, ms: ms, run: run, end: end });
}

function sceneTick() {
  if (!SCENE.length) return;
  const F = CFG.fx, now = api.now(), list = SCENE.splice(0), mine = {}, late = [];
  let total = Object.keys(MESH).length, alive = 0, made = 0;
  for (const s of list) if (s.mesh) { alive++; mine[s.c.id] = (mine[s.c.id] || 0) + 1; }
  for (const s of list) {
    const keep = safe("scene", function () {
      if (!s.c.live()) return false;
      if (now < s.at) return true;
      const k = (now - s.at) / s.ms;
      if (s.run) {
        if (!s.c.actorLive()) return false;
        if (k < 1) s.run(k);
        else if (s.end) s.end();
        return k < 1;
      }
      if (k >= 1) return false;
      if (api.isNearInterrupt()) return "late";       // 時間が足りないtickは動かさず、次のtickで先に動かす
      const pos = s.path(k);
      if (s.mesh) placePart(s, pos);
      else if (!s.ghost && made < F.madePerTick) {
        if (alive < F.maxMeshes && total < F.maxTotal && (mine[s.c.id] || 0) < F.perPlayer) {
          const blocks = s.c.el.blocks, size = typeof s.size === "function" ? s.size() : s.size;
          s.mesh = s.text ? wordMesh(s, pos) : makeMesh(s.c.group, "BloxdBlock", { blockName: typeof s.mat === "string" ? s.mat : blocks[s.mat % blocks.length], size: squareSize(size, pos) }, pos);
          if (s.mesh && !s.text) placePart(s, pos);
        }
        if (s.mesh) {
          alive++; total++; made++;
          mine[s.c.id] = (mine[s.c.id] || 0) + 1;
          if (s.c.demo) onlyFor(s.mesh, s.c.id);
        } else if (++s.tries > 3) s.ghost = true;      // 空きがないときは少し待ってから粒子に切り替える
      }
      if (s.trail || (s.ghost && !s.text)) {
        if (!s.puffAt || now >= s.puffAt) {
          s.puffAt = now + (s.trail ? 120 : 240);
          puff(pos, s.c.el, s.trail ? 7 : 3, s.trail ? 0.34 : 0.24, s.trail ? 0.2 : 0.1);
        }
      }
      return true;
    });
    if (keep === "late") late.push(s);
    else if (keep || (keep === undefined && s.end && (s.fails = (s.fails || 0) + 1) < 60)) SCENE.push(s);    // 体の動きは、元の姿に戻すところまでやり直す
    else if (s.mesh) removeMesh(s.mesh);
  }
  SCENE.unshift.apply(SCENE, late);
}

function onlyFor(e, id) {
  api.setTargetedPlayerSettingForEveryone(e, "canSee", false, true);
  api.setOtherEntitySetting(id, e, "canSee", true);
}
function puff(pos, el, count, size, spread) { burst(pos, el.rgb, count, size, el.tex, spread); }
function aura(pos, preset) {
  maybe("aura", function () {
    api.playParticleEffect({ presetId: preset, pos1: off(pos, -0.5, 0, -0.5), pos2: off(pos, 0.5, 1.8, 0.5) });
  });
}

// ---------- モブの体の動き (16種) ----------
// 本家AIには「相手を見て立つ」を指示しておき、位置、大きさ、向きをここで動かす。戻り値は演出を始めるまでの時間
function step(c, pos) {
  const x = Math.floor(pos[0]), z = Math.floor(pos[2]), y = Math.floor(pos[1] + 0.05);
  if (api.getBlockSolidity(x, y, z) || api.getBlockSolidity(x, y + 1, z)) return;     // 壁や床には入らない
  api.setPosition(c.u.id, pos[0], pos[1], pos[2]);
  c.u.pos = pos;
}
function swell(c, n) { maybe("swell", function () { api.setLifeformScale(c.u.id, n); }); }
function turn(c, angle) {
  maybe("turn", function () {
    if (!c.u.whole) {
      c.u.whole = true;
      api.setTargetedPlayerSettingForEveryone(c.u.id, "lockHeadToBody", true, true);
    }
    api.setEntityRotation(c.u.id, 0, angle, 0);
  });
}
// 人型のモブの腕と頭。部位がないモブでは何も起きない
const POSES = {
  swing: { ArmRightMesh: [[0, 0], [0.35, -2.6], [0.6, 0.6], [1, 0]] },
  raise: { ArmRightMesh: [[0, 0], [0.3, -2.8], [0.7, -2.8], [1, 0]], ArmLeftMesh: [[0, 0], [0.3, -2.8], [0.7, -2.8], [1, 0]] },
  nod: { HeadMesh: [[0, 0], [0.3, -0.6], [0.55, 0.5], [1, 0]] },
};
function pose(c, name, ms) {
  const nodes = {};
  for (const k in POSES[name]) nodes[k] = { timeline: POSES[name][k].map(function (f) { return { timeFraction: f[0], rotation: [f[1], 0, 0] }; }) };
  maybe("pose", function () { api.animateEntity(c.u.id, { animationDurationMs: ms, loop: false, nodeAnimations: nodes }, 0, 1); });
}
// 相手の手前 gap ブロックの足元。相手がいなければ少し前
function beside(c, gap) {
  const t = c.T(), d = Math.hypot(t[0] - c.p0[0], t[2] - c.p0[2]);
  if (!c.t || d <= gap) return c.w(c.p0, c.t ? 0.01 : 0.5, 0, 0);
  const k = (d - gap) / d;
  return mix(c.p0, t, k);
}
const arc = function (k, h) { return sin(Math.PI * clamp(k, 0, 1)) * h; };

const ACTS = {
  lunge: function (c) {      // 引いてから飛びかかり、戻る
    pose(c, "swing", 600);
    act(c, 0, 640, function (k) {
      const to = beside(c, 1.1);
      if (k < 0.3) return step(c, c.w(c.p0, -0.7 * easeOut(k / 0.3), 0, 0));
      if (k < 0.55) return step(c, off(mix(c.p0, to, easeIn((k - 0.3) / 0.25)), 0, 0.1, 0));
      if (k > 0.7) step(c, off(mix(to, c.p0, (k - 0.7) / 0.3), 0, arc((k - 0.7) / 0.3, 0.5), 0));
    }, function () { step(c, c.p0); });
    return 340;
  },
  leap: function (c) {       // 高く跳んで、相手の上に落ちる
    act(c, 0, 560, function (k) {
      const to = beside(c, 0.9);
      swell(c, k < 0.15 ? 0.8 : 1);
      step(c, off(mix(c.p0, to, k), 0, arc(k, 3.4) + 0.05, 0));
    }, function () { step(c, off(beside(c, 0.9), 0, 0.05, 0)); });
    return 540;
  },
  charge: function (c) {     // 相手を突き抜ける
    pose(c, "nod", 600);
    act(c, 0, 220, function (k) { step(c, c.w(c.p0, -0.9 * easeOut(k), 0, 0)); });
    act(c, 220, 380, function (k) { step(c, c.w(c.p0, -0.9 + (Math.min(c.d, 8) + 2.4) * k, 0, 0.05)); });
    return 380;
  },
  blink: function (c) {      // 縮んで消え、相手の後ろに現れる
    act(c, 0, 160, function (k) { swell(c, 1 - 0.9 * k); });
    act(c, 160, 420, function (k) {
      if (k < 0.2) {
        const t = c.T();
        puff(c.A(), c.el, 10, 0.3, 0.3);
        step(c, c.w(t, 1.3, 0, 0.05));
      }
      swell(c, clamp(k * 4, 0.1, 1));
    }, function () { swell(c, 1); });
    return 260;
  },
  dive: function (c) {       // 小さくなって地面をはい、相手の下から飛び出す
    act(c, 0, 520, function (k) {
      swell(c, 0.25);
      step(c, off(mix(c.p0, beside(c, 0.6), k), 0, 0.02, 0));
      burst(off(c.u.pos, 0, 0.2, 0), [150, 110, 70], 4, 0.3);
    });
    act(c, 520, 420, function (k) {
      swell(c, 0.25 + 0.75 * Math.min(1, k * 3));
      step(c, off(beside(c, 0.6), 0, arc(k, 2.2) + 0.05, 0));
    }, function () { swell(c, 1); step(c, off(beside(c, 0.6), 0, 0.02, 0)); });
    return 560;
  },
  hop: function (c) {        // 小さく2回はねる
    act(c, 0, 520, function (k) { step(c, c.w(c.p0, arc(k, 0.6), 0, Math.abs(sin(k * TAU)) * 0.8 + 0.02)); }, function () { step(c, c.p0); });
    return 300;
  },
  spin: function (c) {       // その場でこま回り
    act(c, 0, 900, function (k) {
      turn(c, k * TAU * 4);
      step(c, off(c.p0, 0, arc(k, 0.4) + 0.02, 0));
    }, function () { step(c, c.p0); });
    return 220;
  },
  twirl: function (c) {      // らせんを描いて昇り、回りながら下りる
    act(c, 0, 1000, function (k) {
      turn(c, k * TAU * 3);
      step(c, off(c.p0, sin(k * TAU * 2) * 0.6, arc(k, 1.9) + 0.02, (cos(k * TAU * 2) - 1) * 0.6));
    }, function () { step(c, c.p0); });
    return 420;
  },
  float: function (c) {      // ふわりと浮いて力をためる
    pose(c, "raise", 1300);
    act(c, 0, 1300, function (k) {
      const h = k < 0.35 ? easeOut(k / 0.35) : k < 0.8 ? 1 + sin(k * 30) * 0.05 : 1 - (k - 0.8) * 5;
      step(c, off(c.p0, 0, 1.8 * h + 0.02, 0));
    }, function () { step(c, c.p0); });
    return 480;
  },
  roar: function (c) {       // 大きくふくらんで、ほえる
    pose(c, "raise", 700);
    c.cry = true;
    act(c, 0, 700, function (k) {
      swell(c, 1 + arc(k, 0.45));
      if (k > 0.25 && k < 0.7) step(c, c.w(c.p0, 0, sin(k * 90) * 0.12, 0.02));
    }, function () { swell(c, 1); step(c, c.p0); });
    return 380;
  },
  squash: function (c) {     // ぺちゃんこに縮み、はじける
    act(c, 0, 620, function (k) {
      swell(c, k < 0.5 ? 1 - 0.45 * easeOut(k * 2) : 0.55 + 0.75 * easeOut((k - 0.5) * 2) - Math.max(0, k - 0.8) * 1.5);
      if (k > 0.5) step(c, off(c.p0, 0, arc((k - 0.5) * 2, 0.7) + 0.02, 0));
    }, function () { swell(c, 1); step(c, c.p0); });
    return 360;
  },
  shake: function (c) {      // ぶるぶる震える
    act(c, 0, 620, function (k) { step(c, c.w(c.p0, 0, sin(k * 60) * 0.28, 0.02)); }, function () { step(c, c.p0); });
    return 340;
  },
  back: function (c) {       // 後ろへ跳びのき、反動をつけて撃つ
    pose(c, "swing", 700);
    act(c, 0, 760, function (k) {
      const f = k < 0.4 ? -1.6 * easeOut(k / 0.4) : k < 0.55 ? -1.6 + 2.2 * (k - 0.4) / 0.15 : 0.6 * (1 - (k - 0.55) / 0.45);
      step(c, c.w(c.p0, f, 0, k < 0.4 ? arc(k / 0.4, 0.9) + 0.02 : 0.02));
    }, function () { step(c, c.p0); });
    return 380;
  },
  dance: function (c) {      // 輪を描いて踊る
    act(c, 0, 1100, function (k) {
      turn(c, k * TAU * 2);
      step(c, off(c.p0, sin(k * TAU) * 1.1, Math.abs(sin(k * TAU * 2)) * 0.6 + 0.02, (cos(k * TAU) - 1) * 1.1));
    }, function () { step(c, c.p0); });
    return 420;
  },
  stomp: function (c) {      // 2回踏み鳴らす
    pose(c, "nod", 700);
    act(c, 0, 560, function (k) {
      const h = arc((k * 2) % 1, k < 0.5 ? 0.7 : 1.4);
      step(c, off(c.p0, 0, h + 0.02, 0));
      swell(c, h < 0.15 ? 0.9 : 1.08);
    }, function () {
      swell(c, 1);
      step(c, c.p0);
      burst(off(c.p0, 0, 0.2, 0), [190, 170, 130], 20, 0.35, "generic_2", 0.9);
    });
    return 520;
  },
  stand: function (c) {      // 腰を落としてねらい、撃った反動でのけぞる
    pose(c, "swing", 620);
    act(c, 0, 620, function (k) {
      swell(c, k < 0.4 ? 1 - k * 0.3 : 1);
      if (k > 0.42) step(c, c.w(c.p0, -0.8 * arc((k - 0.42) / 0.58, 1), 0, 0.02));
    }, function () { swell(c, 1); step(c, c.p0); });
    return 260;
  },
};

// ---------- 物の絵 ----------
// 技名に出てくる物を、文字のドット絵で書いたもの。1文字目の行が名前、そのあとが上から見た目どおりの絵 (右向き)。
// "+" から下は、手前に重ねる模様。同じ色の四角はまとめて1つの部品にするので、部品の数は見た目より少ない。
// e と E は技の属性の色になる。絵を足したら、MOVE_TABLE の「動き*名前」で使える
const ART_COLORS = {
  w: "White Concrete", W: "White Neon", k: "Black Concrete", K: "Obsidian", s: "Light Gray Concrete", S: "Gray Concrete", I: "Block of Iron",
  r: "Red Concrete", R: "Red Neon", o: "Orange Concrete", O: "Orange Neon", y: "Yellow Concrete", Y: "Yellow Neon", d: "Block of Gold", a: "Magma",
  g: "Green Concrete", G: "Lime Concrete", L: "Lime Neon", l: "Maple Leaves", b: "Blue Concrete", B: "Light Blue Concrete", C: "Light Blue Neon", c: "Cyan Neon",
  p: "Purple Concrete", P: "Purple Neon", m: "Pink Concrete", M: "Pink Neon", n: "Brown Concrete", t: "Smooth Sandstone", u: "Dirt",
};
const ART_TEXT = `
fist
...eeeee.
eeeeeeeee
eeeeeeeee
eeeeeeeee
eeeeeeeee
eeeeeeeee
...eeeee.
+
.........
.....kkkk
.........
.....kkkk
.........
.....kkkk
.........

knuckle
..eee..
..eee..
.eeeee.
eeeeeee
eeeeeee
eeeeeee
eeeeeee
+
..www..
.......
.......
.......
.k.k.k.
.k.k.k.
.k.k.k.

palm
e.e.e.e...
e.e.e.e...
e.e.e.e...
e.e.e.e...
eeeeeee.ee
eeeeeee.ee
eeeeeeeeee
eeeeeeeee.
.eeeeee...
..wwww....

hand
.....ttttttt
wwwtttttttt.
wwwttttttttt
wwwtttttttt.
.....tt.....
.....tt.....

dhand
W.W.W
E.E.E
E.E.E
E.E.E
EEEEE
EEEEE
.eee.
.eee.
.eee.

boot
wwww.....
rrrr.....
rrrr.....
rrrr.....
rrrrrrr..
rrrrrrrrr
rrrrrrrrr
kkkkkkkkk

shoe
rrrr....
rrrrww..
rrrrrrrr
wwwwwwww

foot
...ttttt......
...ttttt......
...ttttt......
...tttttt.....
..ttttttttt...
.tttttttttttt.
tttttttttttttt
tttttttttttttt
+
..............
..............
..............
..............
..............
...........kww
.........k.kww
..............

tail
.......nnnww.
nnnnnnnnnnwww
nnnnnnnnnnwww
.......nnnww.

ftail
.........O...
........OOO..
oooooooOOYYO.
oooooooOOYYOO
........OOO..

bird
..rrr.....
..www.....
.wwwww....
.wwwwwyyyy
.wwwwwyyyy
.wwwww....
.wwwww....
+
..........
..........
...kk.....
...kk.....
..........
..........
..........

rear
....ww....
..nnnnnn..
.nnnnnnnn.
nnnnnnnnnn
nnnnnnnnnn
.nnnnnnnn.
.ttt..ttt.
+
..........
....ww....
....ww....
..........
..........
..........
..........

boulder
..eeeee..
.eeeeeee.
eeeeeeeee
eeeeeeeee
eeeeeeeee
eeeeeeeee
eeeeeeeee
.eeeeeee.
..eeeee..
+
.........
...EE....
.........
.......E.
.EE......
.EE...E..
.........
....EE...
.........

jaw
.eeeeeeeee.
eeeeeeeeeee
eeeeeeeeeee
rrrrrrrrrrr
ww.w.w.w.ww
ww.......ww
.w.......w.

fangs
...eeeee...
.eeeeeeeee.
eeeeeeeeeee
eeeeeeeeeee
.ww.....ww.
.ww.....ww.
.w.......w.
.w.......w.
+
...........
...........
..L.....L..
...........
...........
...........
...........
...........

doomjaw
K.........K
KK..KKK..KK
KKKKKKKKKKK
KKKKKKKKKKK
rrrrrrrrrrr
ww.w.w.w.ww
ww.......ww
.w.......w.
+
...........
...........
.RR.....RR.
..R.....R..
...........
...........
...........
...........

dragonU
dd.dd.........
.dddd.........
.eeeeeee......
eeeeeeeeeeee..
eeeeeeeeeeeeee
eeeeeeeeeeeeee
....w..w..w..w
+
..............
..............
..............
.....YY.....k.
.....YY.......
..............
..............

dragonL
...w..w..w..w.
eeeeeeeeeeeee.
eeeeeeeeeeeee.
.eeeeeeee.....

dhead
dd.dd.......
.dddd.......
.eeeeeeee...
eeeeeeeeeeee
eeeeeeeeeeee
eeeeew.w.w.w
eeeeeeeeeee.
.eeeeeee....
+
............
............
............
.....YY.....
.....YY.....
............
............
............

shead
..EEEEE....
.EEEEEEEEE.
EEEEEEEEEEE
EEEEEEEEEEE
.EEEEEEEE..
+
...........
.....kk....
.....kk....
...........
...........

clod
..nnn..
.nnnnn.
nnnnnnn
nnnnnnn
nnnnnnn
.nnnnn.
..nnn..
+
.......
..u....
.......
....uu.
.u..uu.
.......
.......

snowball
..www..
.wwwww.
wwwwwww
wwwwwww
wwwwwww
.wwwww.
..www..
+
.......
..B....
.......
.......
....BB.
.......
.......

lavaball
..aaa..
.aaaaa.
aaaaaaa
aaaaaaa
aaaaaaa
.aaaaa.
..aaa..
+
.......
..YY...
.......
.O..YY.
.O.....
...OO..
.......

shadow
..KKK..
.KKKKK.
KKKKKKK
KKKKKKK
KKKKKKK
.KKKKK.
+
.......
.......
.WW.WW.
.WW.WW.
.......
.......

branch
.....GG.......
.....GGn..GG..
.......n..GG..
nnnnnnnnnnnnnn
nnnnnnnnnnnn..
...n..........
..GGG.........

talon
nnnnnnn....
nnnnnnnnIII
nnnnnnn....
nnnnnnnnIII
nnnnnnn....
nnnnnnnnIII
nnnnnnn....

belly
..ttttt..
.ttttttt.
ttttttttt
ttttttttt
ttttttttt
ttttttttt
ttttttttt
.ttttttt.
..ttttt..
+
.........
.........
..wwwww..
..wwwww..
..wwwww..
..wwwww..
..wwwww..
.........
.........
+
.........
.........
.........
.........
....k....
.........
.........
.........
.........

mole
...nnnnn...
..nnnnnnn..
..nnnnnnn..
..nnnnnnn..
..nnnnnnn..
.nnnnnnnnn.
mmnnnnnnnmm
mmnnnnnnnmm
.nnnnnnnnn.
+
...........
...........
...k...k...
....mmm....
....mmm....
....www....
...........
...........
...........

needle
PP..........
PPPPPPPP....
PPPPPPPPMMMM
PPPPPPPP....
PP..........

lance
.....EE.......
nnnnnEEEEE....
nnnnnEEEEEEEWW
nnnnnEEEEE....
.....EE.......

ingot
SSSSSSS
SSSSSSS
SSSSSSS
SSSSSSS
SSSSSSS
SSSSSSS
SSSSSSS
+
.......
.IIIII.
.IIIII.
.IIIII.
.IIIII.
.IIIII.
.......
+
.......
.k...k.
.......
.......
.......
.k...k.
.......

shear
rrr..........
r.r..........
rrrrr........
...rrIIIIIII.
.....IIIIIIII

wheel
...nnnnn...
..nnnnnnn..
.nnnnnnnnn.
nnnnnnnnnnn
nnnnnnnnnnn
nnnnnnnnnnn
nnnnnnnnnnn
nnnnnnnnnnn
.nnnnnnnnn.
..nnnnnnn..
...nnnnn...
+
...........
...........
...ttttt...
..ttttttt..
..ttttttt..
..ttttttt..
..ttttttt..
..ttttttt..
...ttttt...
...........
...........
+
...........
...........
.....n.....
.....n.....
.....n.....
..nnnnnnn..
.....n.....
.....n.....
.....n.....
...........
...........

horn
...W...
...W...
..ddW..
..WWW..
..WWd..
.WddW..
.WWWWW.
.ddWWW.
.WWWWdd
WWWWWWW

ironball
.........I....
........kkkk..
SSSSSSSkkkkkk.
.......kkkkkkI
.......kkkkkk.
........kkkk..
.........I....
+
..............
..............
I.I.I.I.......
..............
..............
..............
..............

paw
..ee...ee..
..ee...ee..
ee.......ee
ee..eee..ee
..eeeeeee..
.eeeeeeeee.
.eeeeeeeee.
..eee.eee..

leaf
...GGG....
.GGGGGGG..
nnggggggGG
.GGGGGGG..
...GGG....

petal
mm.mm
mmmmm
mmmmm
.mmm.
..m..

snowman
....kkk....
....kkk....
..kkkkkkk..
...wwwww...
...wwwww...
...wwwww...
..rrrrrrr..
.wwwwwwwww.
wwwwwwwwwww
wwwwwwwwwww
wwwwwwwwwww
.wwwwwwwww.
+
...........
...........
...........
....k.k....
.....oo....
...........
...........
.....k.....
...........
.....k.....
...........
...........

moon
...yyyyy...
..yyyyyyy..
.yyyyyyyyy.
yyyyyyyyyyy
yyyyyyyyyyy
yyyyyyyyyyy
yyyyyyyyyyy
yyyyyyyyyyy
.yyyyyyyyy.
..yyyyyyy..
...yyyyy...
+
...........
...........
...dd......
...dd......
.......d...
...........
.dd........
......ddd..
......ddd..
...........
...........

swallow
..WW......
...WWW....
W...WWW...
WWWddddddY
W...WWW...
...WWW....
..WW......

sickle
....GGGGG..
..GGGGGGGGG
.GGG.....GG
.GGG......G
GGG........
GGG........
gg.........
gg.........

hammer
........EEEEE
........eeeee
........eeeee
nnnnnnnneeeee
nnnnnnnneeeee
........eeeee
........eeeee
........EEEEE

moonmallet
.........yyy.
........yyyyy
........yyyyy
nnnnnnnnyyyyy
nnnnnnnnyyyyy
........yyyyy
........yyyyy
.........yyy.
+
.............
.............
.........dd..
.............
.............
..........dd.
.............
.............

ninja
..kkk..
..RkR..
.PPPPP.
kkkkkkk
..kkk..
.kk.kk.
.k...k.

tough
.rrrrrrrrr.
.rrrrrrrrrr
.ttttttttt.
.ttttttttt.
.ttttttttt.
.ttttttttt.
..ttttttt..
+
.....w.....
...........
..kk...kk..
...k...k...
...........
....www....
...........

phoenix
.....OO........
....OOOO.......
....YOOOO......
.....YOOOO..R..
YY...OOOORRRRR.
.YYY.OORRRRRkRd
...YRRRRRRRRR..
.YYY.RRRRRR....
YY.....dd......

sword
....dd.........
....ddWWWWWWWW.
nnnnddWWWWWWWWW
....ddWWWWWWWW.
....dd.........
+
...............
...............
......BBBBBBB..
...............
...............

anchor
..........SSS..
............SSS
.......SS....SS
.......SS....SS
nnnnnnnSSSSSSSS
.......SS....SS
.......SS....SS
............SSS
..........SSS..

volcano
.....aaa.....
....aaaaa....
....nnnnn....
...nnnnnnn...
..nnnnnnnnn..
..nnnnnnnnn..
.nnnnnnnnnnn.
nnnnnnnnnnnnn
nnnnnnnnnnnnn
+
.............
.............
.....O.......
.....O..O....
....OO..O....
........O....
...O....O....
...O.........
.............

shower
....sss....
....sss....
...sssss...
.sssssssss.
sssssssssss
SSSSSSSSSSS

flame
...R...
..RR...
..RRR..
.RRRRR.
RRRRRRR
RRRRRRR
.RRRRR.
+
.......
.......
...O...
..OOO..
..OYO..
..YYY..
.......

torch
......kkkY
kkkkkkkkkY
kkkkkkkkkY
......kkkY

note
..eeeeee
..eeeeee
..e....e
..e....e
eee..eee
eee..eee

star
....E....
...EEE...
...EEE...
EEEEEEEEE
.EEEEEEE.
..EEEEE..
..EEEEE..
.EEE.EEE.
.EE...EE.

ystar
....Y....
...YYY...
...YYY...
YYYYYYYYY
.YYYYYYY.
..YYYYY..
..YYYYY..
.YYY.YYY.
.YY...YY.

gear
...ss.ss...
.sssssssss.
.sssssssss.
sssssssssss
.sssssssss.
sssssssssss
.sssssssss.
.sssssssss.
...ss.ss...
+
...........
...........
...........
....kkk....
....kkk....
....kkk....
...........
...........
...........

spike
...E...
...e...
..eee..
..eee..
.eeeee.
.eeeee.
eeeeeee
eeeeeee

acorn
...n...
.nnnnn.
nnnnnnn
nnnnnnn
.ooooo.
.ooooo.
..ooo..
...o...

spiral
eeeeeeeee
e.......e
e.eeeee.e
e.e...e.e
e.e.e.e.e
e.e.eee.e
e.e.....e
e.eeeeeee
e........

cloud
...wwww....
.wwwwwwww..
wwwwwwwwwww
wwwwwwwwwww
.wwwwwwwww.

ecloud
...eeee....
.eeeeeeee..
eeeeeeeeeee
eeeeeeeeeee
.eeeeeeeee.

megaphone
.........ww
.......rrww
.....rrrrww
ssrrrrrrrww
ssrrrrrrrww
.....rrrrww
...n...rrww
...n.....ww

gun
kkkkkkkkkS
kkkkkkkkkS
nnn.k.....
nnnkk.....
nnn.......

coin
..ddd..
.ddddd.
ddddddd
ddddddd
ddddddd
.ddddd.
..ddd..
+
.......
...Y...
..YYY..
..YYY..
..YYY..
...Y...
.......

board
...........rr.
yyyyyyyyyyyyyy
.rrrrrrrrrrr..

bwing
.....EEE
...EEEEE
.EEEEEEE
EEEEEEE.
EEEEEE..
.EEEE...
..EEE...
...EE...
....E...
+
........
.....Y..
....YY..
........
........
..YY....
........
........
........

wing
......www
...wwwwww
.wwwwwwww
wwwwwwww.
wwwwwww..
wwwww....
.www.....

arrow
r.........O..
rnnnnnnnnOYO.
r.........O..

planet
...eeeee...
..eeeeeee..
..eeeeeee..
..eeeeeee..
..eeeeeee..
...eeeee...
+
...........
...........
YYYYYYYYYYY
...........
...........
...........

cannon
...sssssssk
..ssssssssk
..ssssssssk
..ssssssssk
...sssssssk
..nnn......
.nnnnn.....
.nnnnn.....
..nnn......
+
...........
....d...d..
....d...d..
....d...d..
...........
...........
...k.......
...........
...........

mic
.sss.
sssss
sssss
.sss.
.kkk.
..k..
..k..
..k..

pompom
..MMM..
.MMMMM.
MMMMMMM
MMMMMMM
MMMMMMM
.MMMMM.
..MMM..
+
.......
..w....
....w..
.w.....
...w.w.
.......
.......

shell
...ggggg...
..ggggggg..
.ggggggggg.
.ggggggggg.
nnnnnnnnnnn
tttttttttt.
.tt....tt..
+
...........
.....G.....
...G...G...
..G..G..G..
...........
...........
...........

cup
......rr.
.....r...
wwwwwwwww
wBBBBBBBw
wBBBBBBBw
.wBBBBBw.
.wBBBBBw.
.wwwwwww.

brave
RR.......RR
RRRR...RRRR
..RRR.RRR..
.wwww.wwww.
.wwww.wwww.
.wwww.wwww.
+
...........
...........
...........
...kk.kk...
...kk.kk...
...kk.kk...

rabbit
....w.w...
....w.w...
....w.w...
...wwwww..
...wwwwww.
.wwwwwww..
wwwwwwww..
wwwwwwww..
.ww...ww..
+
..........
..........
..........
......r...
........m.
..........
..........
..........
..........

donut
..ttttt..
.ttttttt.
ttttttttt
ttttttttt
ttttttttt
.ttttttt.
..ttttt..
+
.........
..mmmmm..
.mmmmmmm.
.mmmmmmm.
.mmmmmmm.
..mmmmm..
.........
+
.........
...Y.....
......B..
..L.kk...
....kk.Y.
...B.....
.........

gym1
t..nn..t
b..tt..b
bb.tt.bb
.bbbbbb.
..bbbb..
..bbbb..
..kkkk..
..k..k..
..k..k..

gym2
...nn...
...tt...
...tt...
tbbbbbbt
..bbbb..
..bbbb..
..kkkk..
.kk..kk.
kk....kk

herb
..GG.GG..
.GGGgGGG.
GG.GgG.GG
...GgG...
....g....
.ooooooo.
.ooooooo.
..ooooo..
..ooooo..

wand
.........Y...
........YYY..
nnnnnnnYYYYYY
........YYY..
.........Y...

buckler
ddddddddd
deeeeeeed
deeeeeeed
deeeeeeed
deeeeeeed
.deeeeed.
..deeed..
...ddd...
+
.........
....W....
....W....
..WWWWW..
....W....
....W....
.........
.........

fuelcan
.kkkkk.yy
.k...k.y.
.rrrrrrr.
rrrrrrrrr
rrrrrrrrr
rrrrrrrrr
rrrrrrrrr
+
.........
.........
.........
..Y......
.YYY.....
.YYY.....
.........

pitcher
wwwwwww...
.wwwww.ww.
.wwwww..w.
.wwwww..w.
.wwwwwww..
..www.....
+
..........
.BBBBB....
.BBBBB....
.BBBBB....
..........
..........

alarm
.dd.....dd.
dddd.s.dddd
...rrrrr...
..rrrrrrr..
.rrrrrrrrr.
.rrrrrrrrr.
.rrrrrrrrr.
..rrrrrrr..
...rrrrr...
..rr...rr..
+
...........
...........
...........
....www....
...wwwww...
...wwwww...
...wwwww...
....www....
...........
...........
+
...........
...........
...........
.....k.....
.....k.....
.....kk....
...........
...........
...........
...........

heart
.ee...ee.
eeee.eeee
eeeeeeeee
eeeeeeeee
.eeeeeee.
..eeeee..
...eee...
....e....
+
.........
.WW......
.W.......
.........
.........
.........
.........
.........

bow
rr.......rr
rrrr...rrrr
rrrrrMrrrrr
rrrrrMrrrrr
rrrr...rrrr
rr..r.r..rr
...rr.rr...
..rr...rr..

clover
.ggg.ggg.
gggg.gggg
gggggGggg
.ggg.ggg.
gggg.gggg
gggg.gggg
.ggg.ggg.
....g....
....gg...

soul
..C......
...CC....
...CCCC..
..CCCCCC.
.CCCCCCCC
.CCCCCCCC
.CCCCCCCC
..CCCCCC.
+
.........
.........
.........
....WWW..
...WWWWW.
...WkWkW.
....WWW..
.........

bell
....nn....
....nn....
...dddd...
..dddddd..
..dddddd..
..dddddd..
.dddddddd.
dddddddddd
....kk....
+
..........
..........
..........
...WW.....
...W......
..........
..........
..........
..........

glove
...rrrrrr.
..rrrrrrrr
wwrrrrrrrr
wwrrrrrrrr
wwrrrrrrr.
...rrrrr..
+
..........
..........
..........
....RRR...
....RRR...
..........

tree
....lllll....
..lllllllll..
.lllllllllll.
lllllllllllll
lllllllllllll
.lllllllllll.
...llnnnll...
.....nnn.....
.....nnn.....
.....nnn.....
....nnnnn....
..nnnnnnnnn..
+
.............
....GG.......
..GG....GG...
.......d.....
...d......d..
.GG...GG.....
.............
.............
.............
.............
.............
.............

crown
d...d...d
d...d...d
dd.ddd.dd
ddddddddd
ddddddddd
ddddddddd
+
.........
.........
.........
.........
.R..C..R.
.........

castle
.r....r....r.
.rr...rr...rr
.k....k....k.
I.I.I.I.I.I.I
III.IIIII.III
IIIIIIIIIIIII
IIIIIIIIIIIII
IIIIIIIIIIIII
IIIIIIIIIIIII
+
.............
.............
.............
.............
.............
.k....k....k.
.............
.....nnn.....
.....nnn.....

prayer
....tt....
....tt....
...tttt...
...tttt...
...tttt...
..tttttt..
..tttttt..
..wwwwww..
.wwwwwwww.
wwwwwwwwww
+
..........
..........
....k.....
....k.....
....k.....
....k.....
..........
..........
..........
..........

angel
.ddddd.
.......
..yyy..
..ttt..
..ttt..
.wwwww.
twwwwwt
..www..
.wwwww.
.wwwww.
wwwwwww
wwwwwww
+
.......
.......
.......
..k.k..
.......
.......
.......
..ddd..
.......
.......
.......
.......

lion
..oooooooo..
.oooooooooo.
oooooooooooo
oooooooooooo
oooooooooooo
oooooooooooo
oooooooooooo
oooooooooooo
.oooooooooo.
..oooooooo..
+
............
............
..yyyyyyyy..
..yyyyyyyy..
..yyyyyyyy..
..yyyyyyyy..
..yrrrrrry..
..yrrrrrry..
..yyyyyyyy..
............
+
............
............
............
...kk..kk...
............
.....kk.....
...w....w...
............
............
............

feather
..wwwwwwww.
nnwwwwwwwww
..wwwwwwww.

eyes
kkkkk.kkkkk
wwwww.wwwww
wwwww.wwwww
.www...www.
+
...........
..rr...rr..
..rr...rr..
...........

nosign
..rrrrr..
.rrrrrrr.
rrrrrrrrr
rrrrrrrrr
rrrrrrrrr
.rrrrrrr.
..rrrrr..
....s....
....s....
....s....
+
.........
.........
.........
.wwwwwww.
.........
.........
.........
.........
.........
.........

weight
.....kk.....
....k..k....
...kkkkkk...
..kkkkkkkk..
..kkkkkkkk..
.kkkkkkkkkk.
.kkkkkkkkkk.
kkkkkkkkkkkk
kkkkkkkkkkkk
+
............
............
............
............
...wwwwww...
......w.....
...wwwwww...
......w.....
............

magnet
.rrrrrrrww
rrrrrrrrww
rrr.......
rrr.......
bbb.......
bbb.......
bbbbbbbbww
.bbbbbbbww

ghost
...wwwww...
..wwwwwww..
.wwwwwwwww.
wwwwwwwwwww
wwwwwwwwwww
.wwwwwwwww.
.wwwwwwwww.
.ww.www.ww.
.w...w...w.
+
...........
...........
...kk.kk...
...kk.kk...
...........
....rrr....
....rrr....
...........
...........

cuffs
.WWWW...WWWW.
W....W.W....W
W....WdW....W
W....W.W....W
.WWWW...WWWW.

thief
.....kkkkk.
....kkkkkkk
....ttttttt
....ttttttt
gg...ttttt.
gggg.kkkkk.
ggggkkkkkkk
gggg.kkkkk.
.gg..k...k.
+
...........
...........
....kkkkkkk
.....W...W.
...........
...........
...........
...........
...........

evileye
...PPPPPPP...
.PPPPPPPPPPP.
PPPPPPPPPPPPP
.PPPPPPPPPPP.
...PPPPPPP...
+
.............
...wwwwwww...
..wwwwwwwww..
...wwwwwww...
.............
+
.............
.....RRR.....
.....RRR.....
.....RRR.....
.............
+
.............
......k......
......k......
......k......
.............

skull
..wwwww..
.wwwwwww.
.wwwwwww.
.wwwwwww.
.wwwwwww.
..wwwww..
..w.w.w..
+
.........
.........
..kk.kk..
..kk.kk..
....k....
.........
.........

antlion
n.......n
nn.....nn
nn.....nn
.nn...nn.
..nnnnn..
.nnnnnnn.
.nnnnnnn.
+
.........
.........
.........
.........
..R...R..
.........
.........

majin
kk........kk
.kk.pppp.kk.
..kpppppppk.
...pppppp...
...pppppp...
...pppppp...
.pppppppppp.
pppppppppppp
pp.pppppp.pp
...pppppp...
....pppp....
.....pp.....
+
............
............
............
...YY..YY...
............
....wwww....
............
............
............
...dddddd...
............
............
`;
// 傾いた棒で作る絵。[中心x, 中心y, 長さ, 太さ, 色, 傾き(度)]
const ART_RODS = {
  flake: [[0, 0, 9, 0.9, "W", 0], [0, 0, 9, 0.9, "W", 60], [0, 0, 9, 0.9, "W", 120], [0, 0, 3.4, 3.4, "C", 45]],
  sun: [[0, 0, 11, 1.2, "O", 0], [0, 0, 11, 1.2, "O", 45], [0, 0, 11, 1.2, "O", 90], [0, 0, 11, 1.2, "O", 135], [0, 0, 5, 5, "Y", 0], [0, 0, 5, 5, "Y", 45]],
  zed: [[0, 3, 6, 1.4, "C", 0], [0, -3, 6, 1.4, "C", 0], [0, 0, 7.4, 1.4, "C", 45]],
  spider: [[0, 0.6, 9, 0.6, "k", 25], [0, 0.6, 9, 0.6, "k", -25], [0, 0, 9, 0.6, "k", 60], [0, 0, 9, 0.6, "k", -60], [0, 0, 3.6, 3.6, "k", 0], [0, -2, 2.4, 2.4, "k", 0], [0, -2.4, 1.4, 0.7, "R", 0]],
  sparkle: [[0, 0, 8, 0.8, "W", 0], [0, 0, 8, 0.8, "W", 90], [0, 0, 4, 0.8, "E", 45], [0, 0, 4, 0.8, "E", 135]],
};
const ART = {};
for (const block of ART_TEXT.trim().split("\n\n")) {
  const lines = block.split("\n");
  ART[lines[0]] = lines.slice(1).join("\n").split("\n+\n").map(function (layer) { return layer.split("\n"); });
}

// 絵を四角の部品に分ける。結果は覚えておき、2回目からは計算しない。long = 1つの部品の最大の長さ (マス)
const ART_PARTS = {};
function artParts(name) {
  if (ART_PARTS[name]) return ART_PARTS[name];
  const out = { w: 9, h: 9, parts: [] }, long = CFG.fx.tilt ? 99 : 3;
  if (ART_RODS[name]) {
    ART_RODS[name].forEach(function (q, i) { out.parts.push({ x: q[0], y: q[1], w: q[2], h: q[3], ch: q[4], rot: q[5] * Math.PI / 180, z: i * 0.12 }); });
    return ART_PARTS[name] = out;
  }
  const layers = ART[name];
  out.h = layers[0].length;
  out.w = layers[0][0].length;
  layers.forEach(function (rows, z) {
    const done = {};
    for (;;) {      // まだ覆っていないマスを一番多く覆う、同じ色の四角を選ぶ
      let best = null;
      for (let y = 0; y < rows.length; y++) for (let x = 0; x < out.w; x++) {
        const ch = rows[y][x];
        if (ch === ".") continue;
        let wide = Math.min(long, out.w - x), fresh = 0;
        for (let h = 1; h <= long && y + h <= rows.length && wide; h++) {
          let run = 0;
          while (run < wide && rows[y + h - 1][x + run] === ch) run++;
          if (!run) break;
          wide = run;
          fresh = 0;
          for (let j = 0; j < h; j++) for (let i = 0; i < wide; i++) if (!done[(y + j) * 99 + x + i]) fresh++;
          if (!best || fresh > best.fresh) best = { fresh: fresh, x: x, y: y, w: wide, h: h, ch: ch };
        }
      }
      if (!best || !best.fresh) break;
      for (let j = 0; j < best.h; j++) for (let i = 0; i < best.w; i++) done[(best.y + j) * 99 + best.x + i] = true;
      out.parts.push({ x: best.x + best.w / 2 - out.w / 2, y: out.h / 2 - best.y - best.h / 2, w: best.w, h: best.h, ch: best.ch, rot: 0, z: z + out.parts.length * 0.03 });
    }
  });
  return ART_PARTS[name] = out;
}

// ---------- 演出の部品 ----------
// 部品の位置は [x, y, z] か [x, y, z, 横の向き, 傾き]。向きと傾きを使うと、長い棒1本で光線や斬撃を描ける
const TILT = { on: CFG.fx.tilt };
function spin3(p, yaw, roll) { return [p[0], p[1], p[2], yaw, roll || 0]; }
function placePart(s, q) {
  if (s.last && s.last.length === q.length && q.every(function (v, i) { return Math.abs(v - s.last[i]) < 0.004; })) return;      // 止まっている間は動かさない
  if (q.length < 5 || !TILT.on) placeMesh(s.mesh, q);
  else {
    // メッシュは下端の中央が基準なので、傾けたときも中心が q に来るようにずらす
    const h = MESH_HALF[s.mesh], out = h * sin(q[4]);
    api.setPosition(s.mesh, q[0] + out * cos(q[3]), q[1] - h * cos(q[4]), q[2] - out * sin(q[3]));
    if (!s.last || Math.abs(s.last[3] - q[3]) + Math.abs(s.last[4] - q[4]) > 0.01) {
      try {
        api.setEntityRotation(s.mesh, 0, q[3], q[4]);
      } catch (e) {
        if (!noteApiLimit(e)) TILT.on = false;
      }
    }
  }
  s.last = q;
}
// 傾けられないとき用: 一番近い90度の向きに合わせた大きさにする
function squareSize(size, q) {
  if (TILT.on || q.length < 5 || !Array.isArray(size)) return size;
  const a = Math.abs(sin(q[4])) > 0.71 ? [size[1], size[0], size[2]] : size;
  return Math.abs(sin(q[3])) > 0.71 ? [a[2], a[1], a[0]] : a;
}

// 絵を1つ出す。len = 一番長い辺の長さ (ブロック)。o.path(k) は { p 位置, r 傾き, y 横の回転, x ばらけ具合 } を返す
//   o.ax, o.ay 位置の基準 (0〜1、左下が0), o.view 見ている人の正面に向ける (ないときは技の向き), o.flip 左右反転, o.vflip 上下反転
//   o.front 見ている人のほうへ寄せる量。相手の体に絵が隠れないようにする
function prop(c, at, ms, name, len, o) {
  const a = artParts(name), cell = len / Math.max(a.w, a.h), base = -(o.view ? c.aV : c.aF);
  const ax = ((o.ax === undefined ? 0.5 : o.ax) - 0.5) * a.w, ay = ((o.ay === undefined ? 0.5 : o.ay) - 0.5) * a.h, mx = o.flip ? -1 : 1, my = o.vflip ? -1 : 1, near = o.front === undefined ? 0.75 : o.front;
  let seen = -1, m = null;
  const now = function (k) {
    if (k === seen) return m;
    const q = o.path(k), yaw = base + (q.y || 0), r = q.r || 0;
    seen = k;
    return m = { p: off(q.p, -c.v[0] * near, 0, -c.v[1] * near), r: r, yaw: yaw, e: 1 + (q.x || 0), cr: cos(r), sr: sin(r), cy: cos(yaw), sy: sin(yaw) };
  };
  a.parts.forEach(function (part) {
    const x0 = (part.x - ax) * mx * cell, y0 = (part.y - ay) * my * cell, tall = TILT.on && part.h > part.w;
    const w = part.w * cell, h = part.h * cell, d = (o.deep || 2.2) * cell * (1 + part.z * 0.22), rot = part.rot * mx * my + (tall ? Math.PI / 2 : 0);
    const mat = part.ch === "e" ? 0 : part.ch === "E" ? 1 : ART_COLORS[part.ch];
    put(c, at, ms, tall ? [h, w, d] : [w, h, d], mat, function (k) {
      const q = now(k), x = (x0 * q.cr - y0 * q.sr) * q.e, y = (x0 * q.sr + y0 * q.cr) * q.e;
      return [q.p[0] + x * q.cy, q.p[1] + y, q.p[2] - x * q.sy, q.yaw, q.r + rot];
    });
  });
}
// 出るときは集まって形になり、消えるときははじける
function form(k, inEnd, outStart) { return k < inEnd ? 1.6 * Math.pow(1 - k / inEnd, 2) : k > outStart ? (k - outStart) / (1 - outStart) * 1.5 : 0; }

// a から b まで1本の棒。長さは len か、出す瞬間の距離
function rod(c, at, ms, a, b, thick, mat, len) {
  const ends = function (k) { return [typeof a === "function" ? a(k) : a, typeof b === "function" ? b(k) : b]; };
  put(c, at, ms, function () { const q = ends(0); return [len || Math.max(0.1, dist(q[0], q[1])), thick, thick]; }, mat, function (k) {
    const q = ends(k), dx = q[1][0] - q[0][0], dz = q[1][2] - q[0][2];
    return spin3(mix(q[0], q[1], 0.5), -Math.atan2(dz, dx), Math.atan2(q[1][1] - q[0][1], Math.hypot(dx, dz)));
  });
}
// ギザギザの稲妻。n 本の棒でつなぐ
function jag(c, at, ms, a, b, thick, n, amp, seed) {
  let pts = null;
  const point = function (i) {
    if (!pts) {
      const p = typeof a === "function" ? a(0) : a, q = typeof b === "function" ? b(0) : b;
      pts = [];
      for (let j = 0; j <= n; j++) {
        const w = j === 0 || j === n ? 0 : amp, s = j * 2.6 + (seed || 0) * 1.7;
        pts.push(off(mix(p, q, j / n), sin(s) * w, cos(s * 1.3) * w * 0.7, cos(s) * w));
      }
    }
    return pts[i];
  };
  times(n, function (i) { rod(c, at + i * 12, ms, function () { return point(i); }, function () { return point(i + 1); }, thick, i % 2 ? "White Neon" : 0); });
}
// 地面と平行な輪。すき間のない板でつなぐ
function hoop(c, at, ms, n, wide, thick, mat, center, radius, height, turns) {
  times(n, function (i) {
    put(c, at, ms, [TAU * wide / n * 1.06, thick, thick], mat === null ? i : mat, function (k) {
      const a = i * TAU / n + k * TAU * (turns || 0), r = radius(k);
      return spin3(off(center(k), cos(a) * r, height(k, i), sin(a) * r), -a - Math.PI / 2, 0);
    });
  });
}
// 相手へ向けて立てた輪。音や風の輪に使う
function tube(c, at, ms, n, wide, thick, mat, center, radius) {
  times(n, function (i) {
    const a = i * TAU / n;
    put(c, at, ms, [TAU * wide / n * 1.06, thick, thick], mat, function (k) {
      const r = radius(k);
      return spin3(c.w(center(k), 0, cos(a) * r, sin(a) * r), -c.af - Math.PI / 2, a + Math.PI / 2);
    });
  });
}
// 見ている人の正面に描く弧。斬った跡に使う
function arcCut(c, at, ms, center, R, a0, a1, n, thick, mats, delay) {
  const L = Math.abs(a1 - a0) * R / n * 1.15;
  times(n, function (i) {
    const a = a0 + (a1 - a0) * (i + 0.5) / n, fat = thick * (0.45 + sin((i + 0.5) / n * Math.PI) * 0.75);
    put(c, at + i * delay, ms, [L, fat, 0.16], mats[i % mats.length], function (k) {
      const p = center(k), r = R * (1 + k * 0.12);
      return spin3([p[0] + c.hV[0] * cos(a) * r, p[1] + sin(a) * r, p[2] + c.hV[1] * cos(a) * r], -c.aV, a + Math.PI / 2);
    });
  });
}
// 当たった瞬間の星形の閃光
function flare(c, at, ms, center, R, mats) {
  times(mats.length, function (i) {
    const a = i * Math.PI / mats.length + 0.3;
    put(c, at, ms, [R * (i % 2 ? 1.3 : 2), 0.2 + R * 0.07, 0.2], mats[i], function () { return spin3(center(), -c.aV, a); });
  });
}
// 技の向き (F) か、見ている人から見て横 (V) に m、上に y ずらす
function atF(c, p, m, y) { return [p[0] + c.hF[0] * m, p[1] + y, p[2] + c.hF[1] * m]; }
function atV(c, p, m, y) { return [p[0] + c.hV[0] * m, p[1] + y, p[2] + c.hV[1] * m]; }

// 大きな文字。{ 文字, 色, 大きさ (1文字の幅、ブロック) }
function word(c, at, ms, text, color, size, path) {
  if (!CFG.fx.words) return;
  c.len = Math.max(c.len, at + ms);
  SCENE.push({ c: c, at: c.begin + at, ms: ms, path: path, size: 0.02, text: { str: text, color: color, size: size }, mesh: null, ghost: false });
}
function wordMesh(s, pos) {
  const e = makeMesh(s.c.group, "Box", { width: 0.02, height: 0.02, depth: 0.02, diffuseColor: s.c.el.rgb }, pos);
  if (!e) return null;
  const info = tagInfo(s.text.str, s.text.color, "rgba(0, 0, 0, 0)", s.text.size * s.text.str.length, 260);
  if (s.c.demo) api.setOtherEntitySetting(s.c.id, e, "nameTagInfo", info);
  else api.setTargetedPlayerSettingForEveryone(e, "nameTagInfo", info, true);
  return e;
}

// 当たった相手を、少しの間だけ属性の色に染める
const TINTS = {};
function stain(id, rgb, ms) {
  const until = api.now() + ms;
  if (!id || (TINTS[id] || 0) > until) return;
  TINTS[id] = until;
  maybe("stain", function () { api.setTargetedPlayerSettingForEveryone(id, "overlayColour", "rgba(" + rgb.join(", ") + ", 0.55)", true); });
  later(ms, function () {
    if (TINTS[id] !== until) return;
    delete TINTS[id];
    if (PL[id] || UNITS[id]) maybe("stain", function () { api.setTargetedPlayerSettingForEveryone(id, "overlayColour", null, true); });
  });
}
function shake(id, power, ms) { if (PL[id] && CFG.fx.shake > 0) maybe("shake", function () { api.shakePlayerCamera(id, Math.min(1, power * CFG.fx.shake), ms); }); }

const RARE_NO = { common: 0, rare: 1, epic: 2, legendary: 3, mythic: 4 };
// 撃つ前のため。レア度が高いほど派手になる
function powerUp(c, start) {
  const n = RARE_NO[c.mv.rarity] || 0;
  if (n < 2) return;
  const at = function () { return c.u.pos; };
  hoop(c, 0, start + 120, 8, 1.5, 0.12, 1, at, function (k) { return 2.4 - 1.5 * easeOut(k); }, function (k) { return 0.1 + k * 0.5; }, 0.5);
  if (n > 2) times(4, function (i) {
    const a = i * TAU / 4;
    put(c, i * 30, start + 100, [0.14, 2.6 + n * 0.3, 0.14], i, function (k) { const r = 1.5 - k; return off(at(), cos(a + k * 5) * r, 1.4, sin(a + k * 5) * r); });
  });
}
// 当たった所の閃光と衝撃波。レア度が高いほど大きい
function impact(c, t, center) {
  const n = RARE_NO[c.mv.rarity] || 0, R = (0.85 + n * 0.22) * Math.min(1.4, c.size), ground = function () { const p = center(); return [p[0], c.g[1], p[2]]; };
  flare(c, t, 190 + n * 20, center, R, n > 1 ? ["White Neon", 1, "White Neon", 1] : ["White Neon", 1, "White Neon"]);
  if (n > 0) hoop(c, t, 380 + n * 40, 8, 1 + n * 0.55, 0.14 + n * 0.03, 1, ground, function (k) { return 0.4 + (1 + n * 0.7) * easeOut(k); }, function (k) { return 0.15 + arc(k, 0.3); });
  if (n > 2) splash(c, t, center, 7, 2 + n * 0.3);
  if (n > 3) hoop(c, t + 130, 480, 8, 3, 0.24, 0, ground, function (k) { return 0.4 + 4 * easeOut(k); }, function (k) { return 0.2 + arc(k, 0.9); });
}

// ---------- 動きと形 ----------
// (c, t, a) = 技の情報、始める時刻、出す物の絵。当たる時刻の一覧を返す。MOVE_TABLE では「動き*絵」と書き、+ でつなぐ
const ALL = null;      // hoop の mat に渡すと、属性のブロックを交互に使う
function splash(c, t, at, n, r) {      // かけらが飛び散る
  times(n, function (i) {
    const a = i * TAU / n + 0.3;
    put(c, t, 420, 0.28 * c.size, i, function (k) { return off(at(), cos(a) * r * easeOut(k), k * (1 - k) * 4.5 - k * 0.5, sin(a) * r * easeOut(k)); });
  });
}
function spot(i, n, r) { return [cos(i * 2.4) * r * Math.sqrt((i + 0.5) / n), sin(i * 2.4) * r * Math.sqrt((i + 0.5) / n)]; }      // 円の中のばらけた場所
function along(c, m) { return c.w(c.U(), m, 0, 0.9); }      // 相棒から相手へ向かう線の上の点
function dustRing(c, t, at, r) { hoop(c, t, 420, 9, r, 0.3, ALL, at, function (k) { return 0.5 + r * easeOut(k); }, function (k) { return 0.15 + arc(k, 0.5); }); }
function skyBolt(c, t, p, seed) {      // 空から落ちる稲妻
  jag(c, t, 230, off(p, 0.6, 7, 0.3), p, 0.24, 4, 0.7, seed);
  flare(c, t + 40, 170, function () { return off(p, 0, 0.3, 0); }, 0.8, ["White Neon", 1]);
}
// 敵への技なら相手、味方への技なら相棒 (主人に出す技は主人)
function host(c) { return c.mv.type === "support" ? c.K() : c.T(); }

function mud(c, i) { return c.mv.el === "earth" ? ["Dirt", "Brown Concrete"][i % 2] : i; }

const SHAPES = {
  // --- 物で直接攻撃 ---
  swing: function (c, t, a) {      // 振りかぶって、上からたたきつける
    const n = 1, L = 3.3 * c.size, hits = [];
    times(n, function (j) {
      const at = Math.max(0, t - 260) + j * 460;
      prop(c, at, 760, a, L, { ax: 0.03, path: function (k) {
        const q = k < 0.45 ? 2 + 0.55 * easeOut(k / 0.45) : 2.55 - 2.62 * easeIn(Math.min(1, (k - 0.45) / 0.17));
        return { p: atF(c, c.T(), -L * 0.84, 0.75), r: q + (k > 0.62 ? arc((k - 0.62) / 0.2, 0.14) : 0), x: form(k, 0.16, 0.86) };
      } });
      hits.push(at + 470);
    });
    return hits;
  },
  swat: function (c, t, a) {      // 左右から交互にひっぱたく
    const n = c.n || 2, L = 1.9 * c.size, hits = [];
    times(n, function (j) {
      const s = j % 2 ? 1 : -1;
      prop(c, t + j * 210, 330, a, L, { view: true, flip: s > 0, path: function (k) { const q = easeIn(Math.min(1, k * 1.5)); return { p: atV(c, c.T(), s * (2.7 - 3.1 * q), 1.15 + arc(k, 0.4)), r: s * (0.7 - 1.2 * q), x: form(k, 0.12, 0.85) }; } });
      flare(c, t + j * 210 + 170, 120, c.B, 0.9 * c.size, ["White Neon", 1]);
      hits.push(t + j * 210 + 170);
    });
    return hits;
  },
  thrust: function (c, t, a) {      // まっすぐ突き出す。n 回なら同じ物で連打する
    const n = c.n || 1, L = (/lance|needle/.test(a) ? 3 : 2.1) * c.size, ms = 330 + n * 210, back = /drill/.test(c.mv.shape) ? -1.5 : 0, hits = [];
    prop(c, t - 160, ms, a, L, { path: function (k) {
      const at = k * ms - 160, j = clamp(Math.floor(at / 210), 0, n - 1), q = at < 0 ? -0.25 * (1 + at / 160) : 1 - 0.6 * Math.abs(1 - clamp((at - j * 210) / 90, 0, n > 1 ? 1.9 : 1));
      return { p: off(atF(c, mix(c.A(), atF(c, c.B(), -L * 0.42, 0), q), back, 0), 0, n > 1 ? sin(j * 2.5) * 0.35 : 0, 0), r: n > 1 ? sin(j * 4) * 0.15 : 0, x: form(k, 0.12, 0.88) };
    } });
    times(n, function (j) {
      if (n > 1) flare(c, t + j * 210 + 90, 110, function () { return off(c.B(), 0, sin(j * 2.5) * 0.35, 0); }, 0.7, ["White Neon", 1]);
      hits.push(t + j * 210 + 90);
    });
    times(3, function (i) { rod(c, t - 40, 200, function (k) { return c.w(c.A(), 0.2 + k * c.d * 0.6, (i - 1) * 0.7, (i % 2) * 0.6 - 0.2); }, function (k) { return c.w(c.A(), 1.5 + k * c.d * 0.6, (i - 1) * 0.7, (i % 2) * 0.6 - 0.2); }, 0.07, "White Neon"); });
    return hits;
  },
  pound: function (c, t, a) {      // 頭の上から何度も打ちおろす
    const n = c.n || 1, L = 2.4 * c.size, ms = 420 + n * 300, base = function () { return c.r ? c.g : c.T(); }, hits = [];
    prop(c, Math.max(0, t - 260), ms, a, L, { view: true, ay: 0, path: function (k) {
      const at = k * ms - 260, j = clamp(Math.floor(at / 300), 0, n - 1), q = at < 0 ? 1 : at - j * 300 < 110 ? 1 - easeIn((at - j * 300) / 110) : j < n - 1 ? easeOut((at - j * 300 - 110) / 190) : 0;
      return { p: off(base(), 0, 0.1 + 3 * q, 0), r: q * 0.12, x: form(k, 0.14, 0.86) };
    } });
    times(n, function (j) {
      const at = Math.max(0, t - 260) + 260 + j * 300 + 110;
      dustRing(c, at, base, c.r || 1.6);
      hits.push(at);
    });
    return hits;
  },
  smash: function (c, t, a) {      // 空から降ってきて、つぶす
    const blade = /sword/.test(a), L = (blade ? 4.6 : 2.8) * c.size, at = Math.max(0, t - 200);      // 剣なら刃を下にして突き刺す
    prop(c, at, 1000, a, L, { view: true, ax: blade ? 1 : 0.5, ay: blade ? 0.5 : 0, path: function (k) { const q = easeIn(Math.min(1, k * 2.9)); return { p: off(c.g, 0, 0.05 + 8 * (1 - q) + (k > 0.345 ? arc((k - 0.345) / 0.14, 0.35) : 0), 0), r: blade ? -Math.PI / 2 : (1 - q) * 0.35, x: form(k, 0, 0.84) }; } });
    dustRing(c, at + 345, function () { return c.g; }, c.r || 2.2);
    return [at + 345];
  },
  plunge: function (c, t, a) {      // 尾を引いて、ななめに落ちてくる
    const n = c.n || 1, L = (n > 2 ? 1.7 : n > 1 ? 2.1 : 2.6) * c.size, spins = /star/.test(a), hits = [];
    times(n, function (j) {
      const p = n > 1 ? spot(j, n, c.r * 0.6) : [0, 0], from = t + j * 240, g = off(c.g, p[0], 0, p[1]), left = !(n > 1 && j % 2), s = left ? -1 : 1;
      const fall = function (lag) { return function (k) { return mix(atV(c, g, s * 4.6, 5.6), off(g, 0, L * 0.42, 0), clamp(Math.pow(Math.min(1, k * 1.7), 1.6) - lag, 0, 1)); }; };
      prop(c, from, 900, a, L, { front: spins ? 0.3 : 0.75, view: true, flip: !left, path: function (k) { return { p: fall(0)(k), r: spins ? Math.min(k, 0.6) * 9 : -s * -0.9, x: form(k, 0, 0.84) }; } });
      times(n > 2 ? 3 : 5, function (i) { put(c, from, 560, (0.66 - i * 0.09) * c.size, i, fall(0.09 + i * 0.07), i === 1); });
      dustRing(c, from + 530, function () { return g; }, n > 1 ? 1.5 : c.r || 2);
      hits.push(from + 530);
    });
    return hits;
  },
  kick: function (c, t, a) {      // 足を振り上げてける
    const n = c.n || 1, L = 2.2 * c.size, hits = [];
    times(n, function (j) {
      const at = Math.max(0, t - 120) + j * 330;
      prop(c, at, 420, a, L, { ax: 0.2, ay: 1, path: function (k) { return { p: atF(c, c.T(), -1.25 * c.size, 2.1 * c.size), r: k < 0.35 ? -1.25 * easeOut(k / 0.35) : -1.25 + 2.5 * easeOut(Math.min(1, (k - 0.35) / 0.3)), x: form(k, 0.1, 0.86) }; } });
      arcCut(c, at + 190, 170, function () { return atF(c, c.T(), -0.7, 1.7); }, 1.7 * c.size, -1.9, -0.1, 4, 0.2, ["White Neon", 1], 12);
      hits.push(at + 230);
    });
    return hits;
  },
  whirl: function (c, t, a) {      // 相棒を中心に、水平に振り回す
    const n = /sword/.test(a) ? c.n || 1 : 1, L = Math.max(2.8, c.r || 2.8), hits = [];
    times(n, function (i) { prop(c, t - 60, 980, a, L, { front: 0, ax: -0.08, deep: 3, path: function (k) { return { p: off(c.U(), 0, 0.95 + arc(k, 0.25), 0), y: i * TAU / n + easeOut(k) * TAU * 1.9, x: form(k, 0.12, 0.88) }; } }); });
    hoop(c, t + 80, 620, 9, L, 0.09, "White Neon", c.U, function () { return L; }, function () { return 1; }, 0.8);
    times(c.n || 1, function (j) { hits.push(t + 170 + j * 180); });
    return hits;
  },
  rollby: function (c, t, a) {      // 地面を転がって、ひいていく
    const L = (c.r ? 2.4 : 1.9) * c.size, D = c.d + 3.5;
    prop(c, t, 760, a, L, { front: 0.4, deep: 4, path: function (k) { return { p: c.w(c.p0, 0.6 + k * D, 0, L / 2 + Math.abs(sin(k * 9)) * 0.12), r: -k * D / (L / 2), x: form(k, 0.1, 0.9) }; } });
    times(6, function (i) { put(c, t + i * 90, 380, 0.3, "Dirt", function (k) { return c.w(c.p0, (i + 0.5) * D / 7, (i % 2 ? 0.7 : -0.7) * (0.6 + k), 0.15 + arc(k, 0.7)); }); });
    return [t + Math.round(760 * (c.d - 0.4) / D)];
  },
  bite: function (c, t, a) {      // 上下のあごでかみつく
    const n = c.n || 1, L = 2.5 * Math.min(1.35, c.size), A = artParts(a), H = L * A.h / Math.max(A.w, A.h), y = Math.max(1.1, H + 0.12), ms = 260 + n * 300, hits = [], gap = function (k) { const q = (k * ms - 60) / 300, m = q - Math.floor(q); return q < 0 || q >= n ? 0.95 : m < 0.45 ? 0.95 * (1 - easeIn(m / 0.45)) - 0.12 : m < 0.6 ? -0.12 : (m - 0.6) * 2.4 - 0.12; };
    times(2, function (i) { prop(c, t - 100, ms, a, L, { view: true, ay: 0, vflip: !!i, deep: 3, path: function (k) { return { p: off(c.T(), 0, y + (i ? -0.1 : 1.5 / Math.max(1, y / 1.2)) * (gap(k) + 0.02), 0), r: (i ? 1 : -1) * gap(k) * 0.12, x: form(k, 0.12, 0.88) }; } }); });
    times(n, function (j) { hits.push(t + 100 + j * 300); });
    return hits;
  },
  chomp: function (c, t) {      // 竜の頭が伸びてきて、かむ
    const n = c.n || 1, L = 2.9 * c.size, ms = 420 + n * 320, hits = [], open = function (k) { const at = k * ms - 200, q = at / 320 - Math.floor(at / 320); return at < 0 ? 0.55 * (k * ms / 200) : at > n * 320 ? 0.1 : q < 0.4 ? 0.55 * (1 - q / 0.4) : 0.55 * (q - 0.4) / 0.6; };
    const p = function (k) { return mix(atF(c, c.A(), -0.6, 0.6), atF(c, c.B(), -L * 0.62, 0.1), easeOut(Math.min(1, k * ms / 260))); };
    prop(c, t - 120, ms, "dragonU", L, { ax: 0.08, ay: 0, deep: 3.4, path: function (k) { return { p: p(k), r: open(k), x: form(k, 0.12, 0.88) }; } });
    prop(c, t - 120, ms, "dragonL", L * 0.98, { ax: 0.08, ay: 1, deep: 3, path: function (k) { return { p: p(k), r: -open(k) * 0.8, x: form(k, 0.12, 0.88) }; } });
    times(n, function (j) { hits.push(t + 210 + j * 320); });
    return hits;
  },
  sting: function (c, t) {      // しっぽが頭の上から弧を描いて刺さる
    const tip = function (k) { return k < 0.45 ? mix(c.w(c.U(), -0.8, 0, 0.5), c.w(c.U(), -0.6, 0, 3.4), easeOut(k / 0.45)) : mix(c.w(c.U(), -0.6, 0, 3.4), c.B(), easeIn(Math.min(1, (k - 0.45) / 0.16))); };
    const at = function (k, m) { const root = c.w(c.U(), -0.5, 0, 0.5), top = off(mix(root, tip(k), 0.45), 0, 2.4, 0); return mix(mix(root, top, m), mix(top, tip(k), m), m); };
    times(8, function (i) { rod(c, t - 120, 900, function (k) { return at(k, i / 8); }, function (k) { return at(k, (i + 1.3) / 8); }, 0.52 - i * 0.03, i % 2 ? "Black Concrete" : "Purple Concrete", 0.66); });
    rod(c, t - 120, 900, function (k) { return at(k, 0.94); }, function (k) { const p = tip(k), q = at(k, 0.9); return mix(q, p, 1.6); }, 0.24, "Magenta Neon", 0.7);
    return [t + 430];
  },
  snip: function (c, t, a) {      // 2枚の刃ではさみ切る
    const L = 3.2 * c.size;
    times(2, function (i) { prop(c, t - 140, 760, a, L, { ax: 0.33, ay: 0.3, vflip: !!i, path: function (k) { return { p: atF(c, c.B(), -L * 0.4, 0), r: (i ? -1 : 1) * (k < 0.45 ? 0.35 + 0.4 * easeOut(k / 0.45) : 0.75 * (1 - easeIn(Math.min(1, (k - 0.45) / 0.14)))), x: form(k, 0.12, 0.86) }; } }); });
    return [t + 300];
  },
  stitch: function (c, t) {      // 針が影をぬうように、相手の足元を縫いとめる
    const p = function (k) { return off(atF(c, c.T(), -2.2 + 4.4 * k, 0.62 + sin(k * TAU * 2.5) * 0.5), -c.v[0] * 0.8, 0, -c.v[1] * 0.8); };
    rod(c, t - 60, 760, function (k) { return p(k); }, function (k) { const q = p(k); return mix(q, p(k + 0.05), 1.3 / Math.max(0.2, dist(q, p(k + 0.05)))); }, 0.17, "Block of Iron", 1.3);
    times(12, function (i) { rod(c, t - 60 + i * 60, 1000 - i * 60, function () { return p(i / 12); }, function () { return p((i + 1) / 12); }, 0.12, "Red Neon"); });
    put(c, t - 60, 1050, [2.6, 0.06, 2.6], "Black Concrete", function () { return off(c.T(), 0, 0.05, 0); });
    return [t + 240, t + 560];
  },
  drill: function (c, t) {      // 回る円すいで、えぐる
    const n = c.n || 1, S = c.size * 1.25, hits = [], tip = function (k) { return mix(c.A(), c.w(c.B(), 0.35, 0, 0), easeOut(Math.min(1, k * 2.4))); };
    times(5, function (i) {
      times(2, function (j) { put(c, t - 120, 700, [(0.2 + i * 0.25) * S, (0.2 + i * 0.25) * S, 0.36 * S], i % 2 ? "Gray Concrete" : "Block of Iron", function (k) { const p = off(c.w(tip(k), -i * 0.34 * S, 0, 0), -c.v[0] * 0.4, 0, -c.v[1] * 0.4); return spin3(p, -c.af - Math.PI / 2, k * 26 + j * Math.PI / 4 + i * 0.4); }); });
    });
    times(6, function (i) { put(c, t + i * 60, 260, 0.2, 1, function (k) { const q = i * 2.4; return c.w(c.B(), -0.3 - k * 1.4, cos(q) * k * 1.3, sin(q) * k * 1.3); }); });
    times(n, function (j) { hits.push(t + 160 + j * 90); });
    return hits;
  },
  slash: function (c, t) {      // 大きな弧で切りさく
    const n = c.n || 1, gap = n > 4 ? 90 : 140, hits = [];
    times(n, function (j) {
      const s = j % 2 ? -1 : 1, tilt = (j % 3) * 0.55, R = 1.7 * c.size;
      arcCut(c, t + j * gap, 210, function () { return atV(c, c.B(), 0, -0.1); }, R, s > 0 ? 2.2 + tilt : -0.6 - tilt, s > 0 ? -0.4 + tilt : 2 - tilt, 6, 0.36 * c.size, ["White Neon", 0, 1], 16);
      hits.push(t + j * gap + 80);
    });
    return hits;
  },
  claw: function (c, t) {      // 3本のつめあと
    const n = c.n || 1, gap = n > 4 ? 100 : 170, S = c.size * 1.2, hits = [];
    times(n, function (j) {
      const s = j % 2 ? -1 : 1;
      times(3, function (m) {
        times(2, function (i) {
          const y = function (q) { return 1.15 - q * 2.2; }, x = function (q) { return s * (0.8 - q * 1.5) + (m - 1) * 0.55; };
          rod(c, t + j * gap + i * 40, 260 - i * 30, function () { return atV(c, c.B(), x(i / 2) * S, y(i / 2) * S); }, function () { return atV(c, c.B(), x((i + 1) / 2) * S, y((i + 1) / 2) * S); }, (i ? 0.13 : 0.2) * S, m === 1 ? "White Neon" : 1);
        });
      });
      hits.push(t + j * gap + 70);
    });
    return hits;
  },
  flurry: function (c, t) {      // 数えきれない斬撃
    const n = c.n || 6, m = 18, hits = [];
    times(m, function (i) {
      const a = i * 2.13, y = sin(i * 1.7) * 0.7, x = cos(i * 2.9) * 0.6, L = (1.3 + (i % 3) * 0.45) * c.size;
      put(c, t + i * 42, 170, [L * 2, 0.12 + (i % 3) * 0.05, 0.12], i % 3 ? 1 : "White Neon", function () { return spin3(atV(c, c.B(), x, y), -c.aV, a); });
    });
    times(n, function (j) { hits.push(t + 40 + Math.round(j * m * 42 / n)); });
    return hits;
  },
  crescent: function (c, t) {      // 三日月の形の斬撃が飛ぶ
    const n = c.n || 1, S = 1.5 * c.size, ms = 300 + c.d * 40, hits = [];
    times(n, function (j) {
      times(7, function (i) {
        const a = -1.35 + i * 0.45, tilt = j % 2 ? 0.7 : -0.5, fat = 0.14 + sin((i + 0.5) / 7 * Math.PI) * 0.34;
        put(c, t + j * 200, ms, [0.76 * S, fat * S, 0.16], i % 2 ? 1 : "White Neon", function (k) { const p = mix(c.A(), c.w(c.B(), 1.6, 0, 0), k), q = a + tilt; return spin3(atF(c, p, (cos(q) - 0.6) * S, sin(q) * S), -c.aF, q + Math.PI / 2); });
      });
      hits.push(t + j * 200 + Math.round(ms * c.d / (c.d + 1.6)));
    });
    return hits;
  },
  blades: function (c, t) {      // 風の刃をまとって回る
    const n = 3, r = Math.max(1.7, c.r * 0.8), hits = [];
    times(n, function (i) { times(4, function (m) {
      put(c, t, 860, [0.75, 0.3 - m * 0.05, 0.1], m % 2 ? 1 : "White Neon", function (k) { const a = i * TAU / n - m * 0.36 + k * TAU * 2.6, q = r * (0.7 + arc(k, 0.35)); return spin3(off(c.U(), cos(a) * q, 0.6 + i * 0.35, sin(a) * q), -a - Math.PI / 2, 0); });
    }); });
    times(c.n || 1, function (j) { hits.push(t + 180 + j * 200); });
    return hits;
  },
  image: function (c, t) {      // 残像を残して突き抜ける
    const to = c.w(c.g, 1.8, 0, 0);
    times(6, function (i) { put(c, i * 45, 560 - i * 30, [0.55, 1.4 - i * 0.05, 0.3], i % 2 ? 1 : "White Neon", function (k) { return spin3(off(mix(c.p0, to, i / 5.5), 0, 0.75 + k * 0.3, 0), -c.aF, -0.18); }); });
    return [t];
  },
  bolttrail: function (c, t) {      // 通ったあとに稲妻が走る
    times(3, function (j) { jag(c, t - 60 + j * 110, 150, c.p0.map(function (v, i) { return i === 1 ? v + 0.6 + j * 0.4 : v; }), c.w(c.g, 1.8, 0, 0.6 + j * 0.4), 0.2, 6, 0.5, j); });
    return [t];
  },
  clones: function (c, t, a) {      // 分身が四方から次々に斬りかかる
    const n = c.n || 6, hits = [];
    times(n, function (j) {
      const s = j % 2 ? 1 : -1, q = j * 1.1;
      prop(c, t + j * 130, 330, a, 1.7, { view: true, flip: s > 0, path: function (k) { return { p: atV(c, off(c.T(), sin(q) * 0.6, 0, cos(q) * 0.6), s * (3 - 5.4 * k), 0.95 + arc(k, 0.9)), r: s * 0.25, x: form(k, 0.15, 0.8) }; } });
      hits.push(t + j * 130 + 170);
    });
    return hits;
  },
  rise: function (c, t, a) {      // 地面から突き上げる
    const L = (/volcano/.test(a) ? 4.2 : 2.7) * c.size;
    prop(c, t, 860, a, L, { view: true, ay: 0, vflip: /knuckle/.test(a), path: function (k) { const v = /knuckle/.test(a) ? L : 0, q = k < 0.18 ? easeOut(k / 0.18) * 1.12 : 1.12 - Math.min(0.12, (k - 0.18)); return { p: off(c.r ? c.g : c.T(), 0, 0.05 + v - L * (1 - q), 0), x: form(k, 0, 0.82) }; } });
    dustRing(c, t + 40, function () { return c.r ? c.g : c.T(); }, c.r || 1.5);
    times(6, function (i) { const q = i * TAU / 6; put(c, t + 40, 520, 0.34, "Dirt", function (k) { return off(c.g, cos(q) * (0.5 + k * 1.7), arc(k, 2), sin(q) * (0.5 + k * 1.7)); }); });
    return [t + 130];
  },
  row: function (c, t, a) {      // 地面からトゲが順番に生えてくる
    const n = 5, D = Math.max(3, c.d + 0.6);
    times(n, function (i) {
      const L = (1.1 + i * 0.38) * c.size, p = c.w(c.p0, (i + 1) * D / n, (i % 2 ? 0.35 : -0.35) * (i < n - 1 ? 1 : 0), 0);
      prop(c, t + i * 80, 760 - i * 40, a, L, { front: 0, view: true, ay: 0, deep: 3, path: function (k) { return { p: off(p, 0, -L * (1 - easeOut(Math.min(1, k * 6))) - Math.max(0, k - 0.85) * 8, 0), r: (i % 2 ? 0.14 : -0.14) }; } });
    });
    return [t + 80 * (n - 1) + 90];
  },
  fissure: function (c, t) {      // 地割れが走り、両わきの地面がめくれる
    const m = 7, D = Math.max(4, c.d + 2.2), p = function (i) { return c.w(c.p0, i * D / m, (i % 2 ? 0.4 : -0.4) * (i && i < m ? 1 : 0), 0.08); };
    times(m, function (i) {
      put(c, t + i * 45, 1000 - i * 45, function () { return [dist(p(i), p(i + 1)) + 0.2, 0.08, 0.5]; }, i % 2 ? "Black Concrete" : "Magma", function () { const q = p(i), r = p(i + 1); return spin3(mix(q, r, 0.5), -Math.atan2(r[2] - q[2], r[0] - q[0]), 0); });
      times(2, function (s) { put(c, t + i * 45, 940 - i * 45, [0.9, 0.35, 0.75], s ? 0 : 1, function (k) { const e = easeOut(Math.min(1, k * 5)), q = c.w(c.p0, (i + 0.5) * D / m, (s ? 1 : -1) * 0.85, 0.05 + 0.4 * e); return spin3(q, -c.af - Math.PI / 2, (s ? -1 : 1) * 0.75 * e); }); });
    });
    return [t + Math.round(45 * m * c.d / D) + 60];
  },
  quake: function (c, t) {      // 地面の波が広がる
    const n = c.n || 2, hits = [];
    times(n, function (j) {
      const r = (c.r || 3) * (j + 1) / n;
      hoop(c, t + j * 170, 460, 10, r * 0.86, 0.6, ALL, c.C, function () { return r; }, function (k) { return arc(k, 1.05) - 0.3; });
      hits.push(t + j * 170 + 120);
    });
    return c.n ? hits : hits.slice(0, 1);
  },
  whip: function (c, t) {      // ムチがしなって、打つ
    const n = c.n || 1, m = 9, hits = [];
    times(n, function (j) {
      const s = j % 2 ? -1 : 1, at = function (k, q) { const go = Math.min(1, k * 2.3) * q; return atF(c, mix(c.A(), c.B(), go), 0, sin(q * 5 - k * 11) * 0.8 * (1 - k * 0.7) * s + arc(go, 0.8 * s)); };
      times(m, function (i) { rod(c, t + j * 340, 420, function (k) { return at(Math.max(k, 0.05), i / m); }, function (k) { return at(Math.max(k, 0.12), (i + 1.1) / m); }, 0.32 - i * 0.02, i % 2 ? 0 : 1, (c.d + 1.4) / m); });
      times(3, function (i) { put(c, t + j * 340, 420, [0.42, 0.12, 0.3], "Lime Concrete", function (k) { const p = at(k, 0.25 + i * 0.25); return spin3(off(p, 0, 0.22, 0), -c.aF, 0.6); }); });
      hits.push(t + j * 340 + 190);
    });
    return hits;
  },

  // --- 飛ばす ---
  toss: function (c, t, a) {      // 物を投げる。n 個なら少しずつばらける
    const n = c.n || 1, L = (n > 1 ? 0.95 : 1.35) * c.size, ms = 300 + c.d * 45, soft = /petal|leaf|note|shadow/.test(a), hits = [];
    times(n, function (j) {
      const x = n > 1 ? (j - (n - 1) / 2) * 1.5 / n * 1.6 : 0, h = soft ? 0.7 : 1.5;
      prop(c, t + j * 95, ms, a, L, { deep: 3, path: function (k) { return { p: off(c.w(mix(c.A(), c.B(), k), 0, x * arc(k, 1.2), 0), 0, arc(k, h) + (soft ? sin(k * 12 + j) * 0.2 : 0), 0), r: soft ? sin(k * 10 + j) * 0.5 : -k * 11, x: form(k, 0.1, 0.96) }; } });
      if (n < 3) times(3, function (i) { put(c, t + j * 95, ms, 0.3 - i * 0.06, i, function (k) { const q = Math.max(0, k - 0.07 - i * 0.05); return off(mix(c.A(), c.B(), q), 0, arc(q, h), 0); }); });
      splash(c, t + j * 95 + ms - 20, c.B, n > 1 ? 2 : 7, n > 1 ? 0.9 : 1.5);
      hits.push(t + j * 95 + ms - 20);
    });
    return hits;
  },
  splat: function (c, t) {      // 当たった足元に、べちゃっと広がる
    times(6, function (i) { const p = spot(i, 6, 1.2); put(c, t, 900, [0.9 - (i % 3) * 0.15, 0.1, 0.8], mud(c, i), function (k) { const e = easeOut(Math.min(1, k * 5)); return off(c.T(), p[0] * e, 0.07 + i * 0.01, p[1] * e); }); });
    return [t];
  },
  wheel: function (c, t, a) {      // 回りながら飛んでいき、戻ってくる
    const n = c.n || 1, L = 2 * c.size, hits = [];
    times(n, function (j) {
      times(2, function (s) { prop(c, t + j * 240, 900, a, L * 0.8, { view: true, ax: 0, ay: 0.35, path: function (k) { const q = k < 0.5 ? easeOut(k * 2) : easeOut(2 - k * 2); return { p: off(c.w(mix(c.A(), c.w(c.B(), 0.5, 0, 0), q), 0, sin(k * TAU) * (j % 2 ? -1.4 : 1.4), 0), 0, 0.1, 0), r: s * Math.PI - k * 24, x: form(k, 0.1, 0.92) }; } }); });
      hits.push(t + j * 240 + 380, t + j * 240 + 520);
    });
    return hits;
  },
  fly: function (c, t, a) {      // 鳥などが羽ばたいて突き抜ける
    const n = c.n || 1, L = (n > 1 ? 2.3 : 4) * c.size, D = c.d + 4.5, hits = [];
    times(n, function (j) {
      const s = n > 1 ? (j - (n - 1) / 2) : 0;
      prop(c, t - 100 + j * 170, 720, a, L, { deep: 1.6, path: function (k) { return { p: c.w(c.p0, -1 + k * D, s * 0.9 * (1 - k), 1.2 + sin(k * 5 + j * 2) * 0.45), r: cos(k * 5 + j * 2) * 0.25, y: sin(k * 26) * 0.45, x: form(k, 0.12, 0.9) }; } });
      times(4, function (i) { put(c, t - 40 + j * 170 + i * 50, 420, [0.5 - i * 0.08, 0.14, 0.14], 1, function (k) { return spin3(c.w(c.p0, -0.6 + (i + k * 0.4) * D / 5, s * 0.9, 1.2 - k * 0.3), -c.af, 0); }); });
      hits.push(t - 100 + j * 170 + Math.round(720 * (c.d + 1) / D));
    });
    return hits;
  },
  flutter: function (c, t, a) {      // 大きなチョウがひらひら舞い、りんぷんを落とす
    const L = 1.9 * c.size, at = function (k) { const q = Math.min(1, k * 1.5); return off(c.w(mix(c.A(), off(c.B(), 0, 1.2, 0), q), 0, sin(k * 9) * 0.8 * (1 - q), 0), 0, arc(q, 0.8) + sin(k * 14) * 0.15, 0); };
    times(2, function (i) { prop(c, t, 1250, a, L, { front: 0.3, view: true, ax: 0, ay: 0.4, flip: !!i, deep: 1, path: function (k) { return { p: at(k), y: (i ? -1 : 1) * Math.abs(sin(k * 20)) * 1.05, x: form(k, 0.08, 0.9) }; } }); });
    put(c, t, 1250, [0.24, 1.3 * c.size, 0.24], "Black Concrete", at);
    times(9, function (i) { const p = spot(i, 9, 1.2); put(c, t + 560 + i * 45, 420, 0.18, 1, function (k) { return off(at(0.75), p[0], -0.3 - k * 1.8, p[1]); }); });
    return [t + 860];
  },
  orb: function (c, t) {      // 光る球
    const ms = 260 + c.d * 45, S = 0.95 * c.size, at = function (k) { return off(mix(c.A(), c.B(), k), 0, arc(k, 0.5), 0); };
    times(3, function (i) { put(c, t, ms, S * 0.8, i ? 1 : "White Neon", function (k) { return spin3(at(k), k * 9 + i, i * 0.8 + k * 7); }); });
    times(4, function (i) { put(c, t, ms, [0.75, 0.09, 0.09], i % 2 ? 0 : 1, function (k) { const q = i * TAU / 4 + k * 20; return spin3(off(at(k), cos(q) * 0.55, sin(q) * 0.55, 0), -c.aV, q); }); });
    splash(c, t + ms, c.B, 7, 1.5);
    return [t + ms];
  },
  sparks: function (c, t) {      // 相手のまわりで火花が散る
    times(3, function (j) { times(3, function (i) { const q = i * TAU / 3 + j; jag(c, t + j * 130, 130, function () { return c.B(); }, function () { return off(c.B(), cos(q) * 1.3, 0.5 * sin(q * 2) + 0.2, sin(q) * 1.3); }, 0.1, 2, 0.25, i + j); }); });
    return [t];
  },
  bullet: function (c, t) {      // まっすぐ速い弾
    times(2, function (j) { rod(c, t + j * 130, 170, function (k) { return along(c, 0.8 + k * c.d); }, function (k) { return along(c, 1.9 + k * c.d); }, 0.24, j ? 1 : "White Neon"); });
    flare(c, t, 120, function () { return along(c, 1.7); }, 0.7, ["White Neon", 1]);
    return [t + 150];
  },

  // --- 光線、息、波 ---
  beam: function (c, t) {      // 1本の太い光線
    const n = c.n || 1, thick = (n > 1 ? 0.26 : 0.34) * c.size, hits = [];
    times(n, function (j) {
      const y = n > 1 ? (j - (n - 1) / 2) * 0.62 : 0, a = c.w(c.A(), 0.8, 0, 0.05 + y), at = t + j * 150;
      times(3, function (i) { rod(c, at + i * 35, 520 - i * 35, function () { return mix(a, c.w(c.B(), 0, 0, y), i / 3); }, function () { return mix(a, c.w(c.B(), 0, 0, y), (i + 1) / 3); }, thick, "White Neon"); });
      times(2, function (i) { rod(c, at + 50, 430, function (k) { const q = k * 30 + i * Math.PI; return off(a, 0, cos(q) * thick * 0.62, 0); }, function (k) { const q = k * 30 + i * Math.PI; return off(c.w(c.B(), 0, 0, y), 0, cos(q) * thick * 0.62, 0); }, thick * 0.55, i && c.mv.el !== "light" ? 0 : 1); });
      times(3, function (i) { put(c, at + 60 + i * 90, 240, thick * 1.9, 1, function (k) { return spin3(mix(a, c.w(c.B(), 0, 0, y), k), -c.af, k * 9); }); });
      hits.push(at + 180);
    });
    return hits;
  },
  rainbeam: function (c, t) {      // 7色の光線がよじれて飛ぶ
    const n = c.n || 5, a = function () { return c.w(c.A(), 1.2, 0, 0); }, m = c.el.blocks.length, hits = [];
    times(m, function (i) { rod(c, t + i * 40, 1000 - i * 40, function (k) { const q = i * TAU / m + k * 9; return c.w(a(), 0, cos(q) * 0.3, sin(q) * 0.3); }, function (k) { const q = i * TAU / m + k * 9; return c.w(c.B(), 0.4, cos(q) * 0.75, sin(q) * 0.75); }, 0.34 * c.size, i); });
    rod(c, t, 1000, a, c.B, 0.5 * c.size, "White Neon");
    times(n, function (j) { hits.push(t + 160 + j * 150); });
    return hits;
  },
  scan: function (c, t) {      // 長い光線を横になぎ払う
    const at = function (k, m, y) { const a = -1 + easeOut(k) * 2; return c.w(c.U(), cos(a) * m, sin(a) * m, y); }, D = c.d + 1.8;
    rod(c, t, 760, function (k) { return at(k, 0.7, 0.95); }, function (k) { return at(k, D, 0.75); }, 0.34, "White Neon");
    rod(c, t, 760, function (k) { return at(Math.max(0, k - 0.05), 0.7, 0.95); }, function (k) { return at(Math.max(0, k - 0.05), D, 0.75); }, 0.22, 1);
    times(8, function (i) { put(c, t + 60 + i * 75, 420, 0.3, i, function (k) { const p = at(i / 8, D * 0.92, 0.2); return off(p, 0, arc(k, 1.3), 0); }); });
    return [t + 330];
  },
  zig: function (c, t) {      // 折れ曲がった稲妻
    const n = 6;
    times(3, function (j) {
      const p = function (i) { return off(mix(c.w(c.A(), 0.6, 0, 0), c.B(), i / n), 0, i === 0 || i === n ? 0 : (i + j) % 2 ? 0.7 : -0.55, 0); };
      times(n, function (i) { rod(c, t + j * 170 + i * 14, 165, function () { return p(i); }, function () { return p(i + 1); }, 0.3, i % 2 ? "White Neon" : 0); });
    });
    return [t + 100];
  },
  thunder: function (c, t) {      // 空から雷が落ちる
    const n = c.n || 2, hits = [];
    times(n, function (j) {
      const p = c.r > 3 || n > 3 ? spot(j, n, c.r * 0.8) : [sin(j * 2) * 0.4, cos(j * 2) * 0.4];
      skyBolt(c, t + j * 120, off(c.g, p[0], 0.05, p[1]), j);
      hits.push(t + j * 120 + 50);
    });
    return hits.slice(0, 4);
  },
  breath: function (c, t) {      // 口からはく息。先へ行くほど広がる
    const n = c.n || 2, hits = [];
    times(20, function (i) {
      const a = i * 2.4, q = Math.sqrt((i % 5 + 0.5) / 5);
      put(c, t + i * 32, 430, 0.26 + (i % 3) * 0.13, i, function (k) { const m = 0.6 + easeOut(k) * (c.d + 0.5); return spin3(c.w(along(c, m), 0, cos(a) * q * m * 0.3, sin(a) * q * m * 0.24), a + k * 3, k * 4); }, i % 5 === 0);
    });
    times(n, function (j) { hits.push(t + 260 + j * 190); });
    return hits;
  },
  rings: function (c, t) {      // 輪になって広がる音や波
    const n = c.n || 1, m = c.mv.el === "wind" ? 1 : 3, hits = [];
    times(m, function (j) { tube(c, t + j * 160, 620, 9, m > 1 ? 1 : 1.2, m > 1 ? 0.18 : 0.42, j % 2 ? 0 : 1, function (k) { return mix(c.w(c.A(), 0.5, 0, 0), c.w(c.B(), 0.6, 0, 0), k); }, function (k) { return m > 1 ? 0.3 + k * (0.9 + c.r * 0.2) : 0.55 + k * 0.65; }); });
    times(n, function (j) { hits.push(t + 520 + j * 150); });
    return hits;
  },
  wave: function (c, t) {      // 大波。青い壁の上に白い波がしらが巻く
    const S = c.size, D = c.d + 2.4, m = 7;
    times(m, function (i) {
      const r = (i - 3) * 0.72 * S, bow = -Math.abs(i - 3) * 0.24, y = function (k) { return arc(0.15 + k * 0.75, 1.15) * S; };
      put(c, t + 8 * i, 800, [0.74 * S, 1.5 * S, 0.7 * S], i % 2 ? 1 : 0, function (k) { return spin3(c.w(c.p0, 0.4 + k * D + bow, r, y(k) - 0.1), -c.af - Math.PI / 2, 0); });
      put(c, t + 8 * i, 800, [0.74 * S, 0.34 * S, 0.8 * S], "White Concrete", function (k) { return spin3(c.w(c.p0, 0.85 + k * D + bow, r, y(k) + 0.78 * S + sin(k * 20 + i) * 0.1), -c.af - Math.PI / 2, 0); });
    });
    return [t + Math.round(800 * c.d / D) - 60];
  },
  ride: function (c, t, a) {      // 足元の板に乗る
    prop(c, 0, t + 420, a, 2.3, { front: 0, deep: 5, path: function (k) { return { p: off(c.u.pos, 0, 0.05, 0), r: 0.1 + sin(k * 12) * 0.08, x: form(k, 0.1, 0.92) }; } });
    return [t];
  },
  serpent: function (c, t, a) {      // 頭のある長い体が、うねって巻きつく
    const n = c.n || 1, m = 12, S = c.size, hits = [], at = function (q) {
      if (q <= 0) return c.A();
      if (q < 1) return c.w(mix(c.A(), c.B(), q), 0, sin(q * 8) * 0.9 * (1 - q * 0.4), sin(q * 9) * 0.6 + 0.3);
      const w = (q - 1) * TAU * 1.4;
      return off(c.B(), cos(w) * 1.3, (q - 1) * 2.4 - 0.3, sin(w) * 1.3);
    }, step = 0.48 / (c.d + 1.5), go = function (k, i) { return k * 1.75 - i * step; };
    times(m, function (i) { rod(c, t + 60 + i * 8, 1200 - i * 8, function (k) { return at(go(k, i + 1)); }, function (k) { return at(go(k, i) + 0.02); }, (0.66 - i * 0.035) * S, (i % 3 === 2) === (a === "shead") ? 0 : 1, 0.72 * S); });
    prop(c, t + 40, 1230, a, 1.7 * S, { front: 0, ax: 0.25, deep: 4, path: function (k) { const q = go(k, -0.6), v = at(q), w = at(q + 0.04), s = (w[0] - v[0]) * c.hF[0] + (w[2] - v[2]) * c.hF[1]; return { p: v, r: q < 1 ? clamp(Math.atan2(w[1] - v[1], Math.abs(s) + 0.05), -0.8, 0.8) : 0.2, y: q < 1 ? 0 : -(q - 1) * TAU * 1.4, x: form(k, 0.05, 0.94) }; } });
    times(n, function (j) { hits.push(t + 730 + j * 150); });
    return hits;
  },
  tornado: function (c, t) {      // 上へ広がる竜巻
    const S = Math.max(1, c.r * 0.33), hits = [];
    times(6, function (i) { times(4, function (j) {
      const r = (0.35 + i * 0.22) * S;
      put(c, t + i * 25, 1080, [r * 1.5, 0.26 + i * 0.03, 0.14], j % 2 ? 1 : i === 5 ? "White Neon" : 0, function (k) { const a = j * TAU / 4 + i * 0.5 + k * TAU * 3.4, p = mix(c.U(), c.g, Math.min(1, k * 3)); return spin3(off(p, cos(a) * r + sin(k * 9 + i * 0.5) * 0.15 * i, 0.25 + i * 0.52, sin(a) * r), -a - Math.PI / 2, 0.14); });
    }); });
    times(3, function (j) { hits.push(t + 360 + j * 220); });
    return hits;
  },
  swirl: function (c, t, a) {      // 小さな物が、らせんを描いて舞い上がる
    const n = 7;
    times(n, function (i) { prop(c, t + i * 70, 1000, a, 0.72, { front: 0, view: true, deep: 2, path: function (k) { const q = i * 1.7 + k * 7, r = 1.5 - k * 0.5; return { p: off(host(c), cos(q) * r, 0.2 + k * 2.6, sin(q) * r), r: k * 6 + i, x: form(k, 0.1, 0.85) }; } }); });
    return [t + 300, t + 620];
  },
  blaze: function (c, t) {      // 炎が燃え上がる
    times(3, function (i) { const q = i * TAU / 3 + 0.5; prop(c, t + i * 60, 820 - i * 60, "flame", (i ? 1.3 : 1.7) * c.size, { view: true, ay: 0, path: function (k) { return { p: off(atV(c, host(c), [0, -0.8, 0.8][i], 0), 0, 0.05 + Math.abs(sin(k * 16 + q)) * 0.18, 0), r: sin(k * 13 + i * 2) * 0.12, x: form(k, 0.12, 0.8) }; } }); });
    return [t];
  },
  pillar: function (c, t) {      // 地面から太い柱が噴き上がる
    times(7, function (i) { put(c, t + i * 30, 900 - i * 30, [1.5 - i * 0.12, 0.85, 1.5 - i * 0.12], i % 3 === 2 ? "Yellow Neon" : i, function (k) { return spin3(off(c.g, 0, -0.4 + (0.8 + i * 0.75) * easeOut(Math.min(1, k * 4)) - Math.max(0, k - 0.85) * 14, 0), k * 5 + i * 0.5, 0); }); });
    hoop(c, t + 60, 760, 8, 1.6, 0.24, ALL, function () { return c.g; }, function () { return Math.max(1.5, c.r * 0.6); }, function (k) { return 0.2 + k * 4; }, 1);
    return [t + 160];
  },
  freeze: function (c, t) {      // 氷のかたまりに閉じこめて、割れる
    put(c, t, 900, [1.5, 2.3, 1.5], "Ice", function () { return off(c.T(), 0, 1.15, 0); });
    times(5, function (i) { const q = i * TAU / 5; rod(c, t + i * 25, 880 - i * 25, function () { return off(c.T(), cos(q) * 0.6, 0, sin(q) * 0.6); }, function () { return off(c.T(), cos(q) * 1.35, 1.1 + (i % 2) * 0.5, sin(q) * 1.35); }, 0.32, i % 2 ? "Ice" : "Light Blue Neon"); });
    splash(c, t + 900, c.B, 8, 1.9);
    return [t];
  },
  prison: function (c, t) {      // 氷が集まって固まり、大爆発する
    times(12, function (i) {
      const y = 1 - (i + 0.5) / 6, a = i * 2.4, q = Math.sqrt(1 - y * y);
      put(c, t + i * 10, 1050, [0.7, 0.5, 0.5], i, function (k) { const r = k < 0.42 ? 3 - 2.1 * easeOut(k / 0.42) : k < 0.7 ? 0.9 + sin(k * 120) * 0.06 : 0.9 + (k - 0.7) * 12; return spin3(off(c.B(), cos(a) * q * r, y * r, sin(a) * q * r), a, y + (k > 0.7 ? k * 9 : 0)); });
    });
    put(c, t + 420, 330, [1.3, 1.7, 1.3], "Ice", c.B);
    flare(c, t + 740, 220, c.B, 2, ["White Neon", 1, "White Neon", 1]);
    return [t + 740];
  },
  bubbles: function (c, t) {
    const n = c.n || 3, hits = [];
    times(n * 2, function (i) {
      const S = 0.42 + (i % 3) * 0.2, x = sin(i * 2) * 1.2;
      put(c, t + i * 60, 820, S, i % 2 ? "Light Blue Glass" : "White Glass", function (k) { return spin3(c.w(mix(c.A(), c.B(), k), 0, x * arc(k, 1) + sin(k * 14 + i) * 0.12, arc(k, 1.3) + cos(k * 12 + i) * 0.15), k * 2, 0); });
      if (i % 2) { splash(c, t + i * 60 + 810, c.B, 3, 0.9); hits.push(t + i * 60 + 810); }
    });
    return hits;
  },
  vortex: function (c, t) {      // 地面にできる大きな渦
    const R = Math.max(1.8, c.r || 1.8);
    put(c, t, 1300, [1.1, 0.08, 1.1], "Black Concrete", function (k) { return spin3(off(c.g, 0, 0.07, 0), k * 9, 0); });
    times(3, function (j) { hoop(c, t + j * 60, 1240 - j * 60, 6, R * (0.42 + j * 0.27), 0.3, ALL, function () { return c.g; }, function (k) { return R * (0.42 + j * 0.27) * (1 - k * 0.25); }, function (k, i) { return 0.12 + j * 0.16 + sin(k * 14 + i) * 0.06; }, 1.8 - j * 0.35); });
    times(5, function (i) { put(c, t + i * 160, 520, 0.26, i, function (k) { const q = i * 2.4 + k * 8, r = R * (1 - k); return off(c.g, cos(q) * r, 0.5 - k * 0.4, sin(q) * r); }); });
    return [t + 300, t + 800].slice(0, c.mv.type === "hinder" ? 1 : 2);
  },
  hole: function (c, t) {      // 何もかも吸いこむ黒い球
    const mid = function () { return off(c.g, 0, 1.4, 0); };
    times(3, function (i) { put(c, t, 1250, 1.25 * c.size, i === 2 ? "Obsidian" : "Black Concrete", function (k) { return spin3(mid(), k * 5 + i, i * 0.8 + k * 3); }); });
    hoop(c, t, 1250, 9, 1.7, 0.14, "Purple Neon", mid, function (k) { return 1.75 + sin(k * 20) * 0.1; }, function () { return 0; }, 2);
    times(12, function (i) { put(c, t + i * 25, 1150, [0.6, 0.12, 0.12], i % 2 ? 1 : "White Neon", function (k) { const q = 1 - (k * 2 + i / 12) % 1, a = i * 2.4 + k * 9; return spin3(off(mid(), cos(a) * q * 3, (i % 5 - 2) * 0.4 * q, sin(a) * q * 3), -a, 0); }); });
    flare(c, t + 1200, 260, mid, 2.3, ["White Neon", 1, "White Neon", 1]);
    return [t + 500, t + 1200];
  },
  rain: function (c, t) {      // 小さな粒が降りそそぐ
    const n = 11, hits = [];
    times(n, function (i) {
      const p = spot(i, n, c.r || 1.5);
      put(c, t + i * 60, 460, [0.36, 0.42, 0.36], i, function (k) { return spin3(off(c.g, p[0], 0.2 + 5.5 * (1 - easeIn(k)), p[1]), k * 5, k * 3); });
      put(c, t + i * 60 + 450, 260, 0.24, 1, function (k) { return off(c.g, p[0] * 1.15, 0.2 + arc(k, 0.8), p[1] * 1.15); });
    });
    times(3, function (j) { hits.push(t + 450 + j * 200); });
    return hits;
  },
  drop: function (c, t, a) {      // 剣や矢や星が、次々に降って地面に刺さる
    const n = c.n || 5, S = c.size, hits = [], long = /sword|arrow/.test(a);
    times(n, function (i) {
      const p = spot(i, n, (c.r || 1.6) * 0.85), L = (long ? 2.3 : 1.15) * S, at = t + i * 85;
      prop(c, at, 760, a, L, { front: 0, view: true, ax: long ? 1 : 0.5, ay: long ? 0.5 : 0, path: function (k) { const q = easeIn(Math.min(1, k * 2.4)); return { p: off(c.g, p[0], 0.02 + 7 * (1 - q), p[1]), r: long ? -Math.PI / 2 + (k > 0.42 ? sin(k * 60) * 0.05 * (1 - k) : 0) : (1 - q) * 6, x: form(k, 0, 0.84) }; } });
      hits.push(at + 320);
    });
    return hits;
  },
  field: function (c, t) {      // 地面が光り、雷があちこちに落ちる
    hoop(c, t - 80, 1300, 10, c.r * 0.9, 0.14, 1, function () { return c.g; }, function () { return c.r * 0.92; }, function (k) { return 0.1 + Math.abs(sin(k * 20)) * 0.1; }, 0.3);
    const hits = [];
    times(8, function (i) { const p = spot(i, 8, c.r * 0.85); skyBolt(c, t + i * 110, off(c.g, p[0], 0.05, p[1]), i); });
    times(3, function (j) { hits.push(t + 140 + j * 300); });
    return hits;
  },
  cross: function (c, t) {      // 地面に十字の光が走る
    times(2, function (d) { const q = c.af + d * Math.PI / 2 + 0.4; put(c, t, 640, [c.r * 2, 0.16, 0.42], d ? 1 : "White Neon", function () { return spin3(off(c.g, 0, 0.1 + d * 0.02, 0), -q, 0); }); times(4, function (i) { const m = (i % 2 ? 1 : -1) * (1 + Math.floor(i / 2)) * c.r / 2.3; put(c, t + 60 + i * 35, 420, [0.4, 2.2, 0.4], i, function (k) { return off(c.g, cos(q) * m, arc(k, 1.9) - 0.9, sin(q) * m); }); }); });
    skyBolt(c, t + 60, c.g, 3);
    return [t + 130];
  },
  nova: function (c, t) {      // 体から光の輪が爆発する
    const n = c.n || 1, hits = [], R = c.r || 3;
    flare(c, Math.max(0, t - 240), 460, c.A, 1.7, ["White Neon", 1, "White Neon", 1]);
    times(n, function (j) {
      hoop(c, t + j * 200, 560, 12, R * 0.85, 0.28, j % 2 ? 0 : 1, c.U, function (k) { return 0.5 + R * easeOut(k); }, function (k) { return 0.6 + j * 0.45 + arc(k, 0.3); }, j % 2 ? -0.25 : 0.25);
      hits.push(t + j * 200 + 260);
    });
    return hits;
  },
  chain: function (c, t) {      // 敵から敵へ飛び移る電気
    const stops = [c.A()].concat((c.demo ? [c.t] : hostilesNear(c.id, c.g, c.r).slice(0, 3)).map(function (q) { return off(q.pos, 0, 0.9, 0); }));
    if (stops.length < 3) stops.push(c.w(c.B(), 1.8, 1.8, 0.5), c.w(c.B(), 2.8, -1.2, -0.2));
    for (let s = 0; s + 1 < stops.length; s++) times(2, function (j) { jag(c, t + s * 140 + j * 150, 190, stops[s], stops[s + 1], 0.2, 4, 0.5, s + j * 3); });
    for (let s = 1; s < stops.length; s++) flare(c, t + s * 140, 220, function () { return stops[s]; }, 0.9, ["White Neon", 1]);
    return [t + 150];
  },
  helix: function (c, t) {      // 2本の炎がよじれながら進む
    const n = c.n || 2, hits = [];
    times(16, function (i) {
      const s = i % 2, m = Math.floor(i / 2);
      put(c, t + m * 20, 800, 0.55 - m * 0.03, s ? "Yellow Neon" : i % 4 ? 1 : 0, function (k) { const q = k * (c.d + 1.4) - m * 0.34, a = m * 0.7 + k * 16 + s * Math.PI; return spin3(c.w(along(c, Math.max(0.4, q)), 0, cos(a) * 0.75, sin(a) * 0.75), a, a); }, m === 0);
    });
    times(n, function (j) { hits.push(t + 440 + j * 110); });
    return hits;
  },
  bloom: function (c, t) {      // 相手の足元で、大きな花がひらく
    put(c, t, 1250, [0.3, 1.1, 0.3], "Lime Neon", function (k) { return off(c.g, 0, -0.5 + easeOut(Math.min(1, k * 5)), 0); });
    times(8, function (i) { const a = i * TAU / 8, o = function (k) { return easeOut(clamp(k * 3 - 0.3, 0, 1)); }; put(c, t + 60, 1190, [1.35, 0.2, 0.8], i % 2 ? "Pink Concrete" : 1, function (k) { const r = 0.35 + o(k) * 0.95; return spin3(off(c.g, cos(a) * r, 1.05 + o(k) * 0.25 + (k > 0.85 ? (k - 0.85) * 6 : 0), sin(a) * r), -a, 1.3 - o(k) * 1.05); }); });
    put(c, t + 60, 1190, [0.9, 0.5, 0.9], "Yellow Neon", function (k) { return spin3(off(c.g, 0, 1.15, 0), k * 4, 0); });
    times(6, function (i) { put(c, t + 480 + i * 60, 520, 0.2, 1, function (k) { const p = spot(i, 6, 1.4); return off(c.g, p[0], 1.3 + k * 1.8, p[1]); }); });
    return [t + 420, t + 640];
  },
  orbital: function (c, t, a) {      // まわりを回る星が、いっせいにぶつかる
    const n = c.n || 3, hits = [];
    times(n, function (i) { prop(c, t, 1150, a, 1.8, { front: 0, view: true, deep: 4, path: function (k) { const q = i * TAU / n + k * TAU * 2.2, r = 2.8 - 2.5 * easeIn(k); return { p: off(c.B(), cos(q) * r, sin(q + i) * 0.5 + 0.2, sin(q) * r), r: 0.35, x: form(k, 0.08, 0.96) }; } }); });
    hoop(c, t, 1150, 10, 2.6, 0.06, 1, c.B, function (k) { return 2.8 - 2.5 * easeIn(k); }, function () { return 0.2; }, 0.5);
    times(n, function (j) { hits.push(t + 1060 + j * 60); });
    return hits;
  },
  mines: function (c, t) {      // 光る地雷をばらまき、順番に爆発
    const n = c.n || 4, hits = [];
    times(n, function (i) {
      const p = spot(i, n, c.r * 0.7), boom = 800 + i * 110, at = function (k) { const q = Math.min(1, k * boom / 340); return off(mix(c.A(), off(c.g, p[0], 0.2, p[1]), q), 0, arc(q, 2), 0); };
      put(c, t, boom, [0.7, 0.25, 0.7], "Gray Concrete", at);
      put(c, t, boom, [0.3, 0.3, 0.3], i % 2 ? "Red Neon" : "Yellow Neon", function (k) { return off(at(k), 0, 0.2 + Math.max(0, sin(k * 50)) * 0.12, 0); });
      flare(c, t + boom, 220, function () { return off(c.g, p[0], 0.8, p[1]); }, 1.3, ["White Neon", 1, "White Neon"]);
      splash(c, t + boom, function () { return off(c.g, p[0], 0.4, p[1]); }, 4, 1.5);
      hits.push(t + boom);
    });
    return hits;
  },
  suck: function (c, t) {      // 相手から力を吸いとる
    times(7, function (i) { put(c, t + i * 70, 560, 0.24 + (i % 3) * 0.08, c.mv.el === "metal" ? ["Block of Iron", "Gray Concrete"][i % 2] : i % 2 ? "Red Neon" : "Pink Neon", function (k) { const q = i * 1.9; return c.w(mix(c.B(), c.A(), easeIn(k)), 0, cos(q) * arc(k, 0.9), sin(q) * arc(k, 0.5) + arc(k, 0.8)); }); });
    return [t];
  },

  // --- 体に付ける、頭の上に出す ---
  hold: function (c, t, a) {      // 相棒が手に持ってかまえる
    const L = (/cannon/.test(a) ? 2 : 1.5) * Math.min(1.3, c.size);
    prop(c, Math.max(0, t - 300), 1150, a, L, { front: 0.35, deep: 3, path: function (k) { const at = k * 1150 - 300; return { p: atF(c, c.U(), 0.75 - (at > 0 && at < 260 ? arc(at / 260, 0.35) : 0), 1.05), r: at > 0 && at < 260 ? arc(at / 260, 0.25) : /wand|mic/.test(a) ? sin(k * 14) * 0.2 : 0, x: form(k, 0.12, 0.88) }; } });
    return [t + 250];
  },
  loom: function (c, t, a) {      // 大きな顔が現れて、相手にせまる
    const L = 2.8 * c.size;
    prop(c, Math.max(0, t - 200), 1150, a, L, { view: true, deep: 3, path: function (k) { const q = k < 0.5 ? 0 : easeIn(Math.min(1, (k - 0.5) / 0.35)); return { p: atV(c, mix(off(c.U(), 0, 2.4, 0), off(c.T(), 0, 1.2, 0), q), k > 0.25 && k < 0.5 ? sin(k * 110) * 0.07 : 0, k < 0.2 ? -0.8 * (1 - k * 5) : 0), x: form(k, 0.16, 0.86) }; } });
    return [Math.max(0, t - 200) + 900];
  },
  backdrop: function (c, t, a) {      // 相棒の後ろに大きく浮かぶ
    prop(c, Math.max(0, t - 320), 1500, a, 3.4 * Math.min(1.3, c.size), { front: 0, view: true, path: function (k) { return { p: off(c.U(), c.v[0] * 1.6, 2.1 - 1.6 * (1 - easeOut(Math.min(1, k * 4))), c.v[1] * 1.6), x: form(k, 0.12, 0.88) }; } });
    return [t + 300];
  },
  wear: function (c, t, a) {      // 背中の翼などを身につける
    times(2, function (i) { prop(c, t + 40, 1500, a, 1.9 * c.size, { front: 0, view: true, ax: 0, ay: 0.35, flip: !!i, deep: 1.4, path: function (k) { return { p: off(atV(c, c.K(), i ? -0.25 : 0.25, 1.15), c.v[0] * 0.35, 0, c.v[1] * 0.35), r: (i ? -1 : 1) * (0.15 + sin(k * 15) * 0.28), y: (i ? -1 : 1) * (0.2 + sin(k * 15) * 0.2), x: form(k, 0.12, 0.88) }; } }); });
    return [t + 260];
  },
  cover: function (c, t, a) {      // 体をすっぽりおおう
    prop(c, t, 1500, a, 2.6 * c.size, { view: true, ay: 0, deep: 5, path: function (k) { return { p: off(c.K(), 0, 0.05 + 3 * (1 - easeIn(Math.min(1, k * 5))), 0), x: form(k, 0, 0.88) }; } });
    hoop(c, t + 300, 500, 9, 1.7, 0.16, ALL, c.K, function (k) { return 1.4 + k * 0.7; }, function () { return 0.12; });
    return [t + 300];
  },
  pop: function (c, t, a) {      // 頭の上に、ぽんと現れる
    const crown = /crown/.test(a), veil = /shroud/.test(c.mv.shape), y = crown ? 1.95 : veil ? 1.8 : 2.75;
    prop(c, veil ? t + 500 : t, veil ? 1250 : 1450, a, 1.9 * c.size, { front: veil ? 2.3 : 0.75, view: true, deep: 3, path: function (k) { return { p: off(host(c), 0, y + (crown ? 1.4 * (1 - easeOut(Math.min(1, k * 4))) : 0.5 * arc(k * 4, 1)) + sin(k * 10) * 0.07, 0), r: /sun|flake|sparkle/.test(a) ? k * 3 : sin(k * 12) * 0.08, x: form(k, 0.14, 0.87) }; } });
    return [t + 280];
  },
  latch: function (c, t, a) {      // 投げつけて、相手にくっつく
    prop(c, t, 1500, a, 1.8 * c.size, { view: true, deep: 3, path: function (k) { const q = Math.min(1, k * 4); return { p: off(mix(c.A(), c.B(), q), 0, arc(q, 1) + 0.1, 0), r: (1 - q) * 9 + (k > 0.25 ? sin(k * 50) * 0.1 : 0), x: form(k, 0.05, 0.9) }; } });
    flare(c, t + 375, 170, c.B, 1.1, ["White Neon", 1, "White Neon"]);
    return [t + 380];
  },
  haunt: function (c, t, a) {      // ふわふわ近づいて、まとわりつく
    prop(c, t, 1500, a, 2.1 * c.size, { view: true, deep: 3, path: function (k) { const q = easeOut(Math.min(1, k * 2.2)), w = Math.max(0, k - 0.45) * 11; return { p: off(atV(c, mix(off(c.U(), 0, 2.4, 0), c.B(), q), sin(w) * 1.3, 0.35 + sin(k * 12) * 0.25), 0, 0, 0), r: sin(k * 8) * 0.18, x: form(k, 0.12, 0.88) }; } });
    return [t + 640];
  },
  steal: function (c, t, a) {      // 相手の所へ走り、盗んで戻る
    prop(c, t - 60, 1250, a, 1.9, { flip: false, path: function (k) { const q = k < 0.4 ? easeOut(k / 0.4) : k < 0.55 ? 1 : 1 - easeIn((k - 0.55) / 0.45); return { p: off(atF(c, mix(c.U(), c.T(), q), k < 0.55 ? -0.5 : 0, 1 + Math.abs(sin(k * 22)) * 0.25), 0, 0, 0), r: sin(k * 22) * 0.1, x: form(k, 0.08, 0.92) }; } });
    return [t + 480];
  },
  pair: function (c, t, a) {      // 両わきで同じ物がおどる
    times(2, function (i) { const s = i ? -1 : 1; prop(c, t, 1350, a, 1.35 * c.size, { view: true, flip: !!i !== /feather/.test(a), deep: 3, path: function (k) { return { p: atV(c, host(c), s * (1.25 - (/glove|feather/.test(a) ? Math.max(0, sin(k * 22)) * 0.55 : 0)), 1.3 + Math.abs(sin(k * 14 + i * 1.5)) * 0.55), r: s * sin(k * 20) * 0.4, x: form(k, 0.1, 0.88) }; } }); });
    return [t + 300];
  },
  parade: function (c, t, a) {      // 輪になって、ぴょんぴょん進む
    const n = 4;
    times(n, function (i) { prop(c, t + i * 50, 1350, a, 0.95 * c.size, { front: 0, ay: 0, deep: 4, path: function (k) { const q = i * TAU / n + k * TAU * 0.9; return { p: off(c.K(), cos(q) * 1.6, 0.05 + Math.abs(sin(k * 15 + i)) * 0.6, sin(q) * 1.6), y: -q - Math.PI / 2 + c.aF, x: form(k, 0.08, 0.9) }; } }); });
    return [t + 300];
  },
  feed: function (c, t, a) {      // 食べ物が口元へ来て、かじられて消える
    prop(c, t - 100, 1150, a, 1.7 * c.size, { view: true, deep: 3, path: function (k) { return { p: atV(c, c.U(), 0.5, 2.3 - Math.min(1, k * 2) * 0.9 + Math.abs(sin(k * 25)) * 0.08), r: k * 1.2, x: k < 0.1 ? 1 - k * 10 : k > 0.55 ? (k - 0.55) * 1.6 : 0 }; } });
    times(8, function (i) { put(c, t + 420 + i * 55, 380, 0.15, i % 2 ? "Pink Concrete" : "Smooth Sandstone", function (k) { const q = i * 2.4; return off(atV(c, c.U(), 0.5, 1.4), cos(q) * k * 0.9, arc(k, 0.5) - k * 0.8, sin(q) * k * 0.9); }); });
    return [t + 480];
  },
  drink: function (c, t, a) {      // かたむけて、中身を注ぐ
    const top = function () { return atV(c, c.K(), 0.85, 2.7); }, can = /fuel/.test(a);
    prop(c, t - 80, 1350, a, 1.5 * c.size, { view: true, deep: 4, path: function (k) { return { p: top(), r: 1.9 * easeOut(clamp(k * 3, 0, 1)) * (k > 0.8 ? 1 - (k - 0.8) * 3 : 1), x: form(k, 0.1, 0.9) }; } });
    times(11, function (i) { put(c, t + 240 + i * 60, 360, [0.24, 0.42, 0.24], can ? (i % 2 ? "Orange Neon" : "Magma") : i % 2 ? "Light Blue Concrete" : 0, function (k) { return off(atV(c, c.K(), 0.1 + sin(i * 2) * 0.15, 2.4 - easeIn(k) * 2), 0, 0, 0); }); });
    hoop(c, t + 620, 480, 8, 1.2, 0.12, can ? "Orange Neon" : 1, c.K, function (k) { return 0.3 + k * 1.2; }, function () { return 0.1; });
    return [t + 420];
  },
  pour: function (c, t, a) {      // 雲やじょうろから、雨が降りそそぐ
    const heal = c.mv.type === "support", spots = heal && !c.demo ? [c.O, c.U] : [heal ? c.U : function () { return c.g; }], n = c.mv.hot ? 18 : 14;
    spots.forEach(function (at) { prop(c, t - 120, 1450, a, 2.6 * c.size, { view: true, deep: 5, path: function (k) { return { p: off(at(), sin(k * 7) * 0.12, 3.5 - 0.6 * (1 - Math.min(1, k * 6)), 0), x: form(k, 0.12, 0.9) }; } }); });
    times(n, function (i) { const p = spot(i, n, 1.1); put(c, t + 80 + i * 60, 380, [0.12, 0.5, 0.12], heal ? (i % 2 ? "Light Blue Neon" : "Light Blue Concrete") : i, function (k) { return off(spots[i % spots.length](), p[0], 3.1 * (1 - easeIn(k)) + 0.2, p[1]); }); });
    return [t + 420, t + 700, t + 950].slice(0, heal ? 1 : 3);
  },
  frames: function (c, t, a) {      // 2つの絵を交互に出して、動いて見せる
    times(6, function (i) { prop(c, t - 60 + i * 210, 210, a + (i % 2 + 1), 2 * c.size, { view: true, ay: 0, path: function (k) { return { p: atV(c, c.U(), 1.7, 0.05 + arc(k, 0.12)) }; } }); });
    return [t + 300];
  },
  rattle: function (c, t, a) {      // 頭の上でゆれて鳴る
    const at = function () { return off(host(c), 0, 2.75, 0); };
    prop(c, t, 1450, a, 1.9 * c.size, { view: true, ay: 0.85, deep: 4, path: function (k) { return { p: off(at(), 0, 0.7, 0), r: sin(k * 42) * 0.38 * (1 - k * 0.4), x: form(k, 0.1, 0.88) }; } });
    times(2, function (j) { times(2, function (s) { arcCut(c, t + 160 + j * 380, 420, function (k) { return atV(c, at(), (s ? -1 : 1) * (0.7 + k * 0.9), 0); }, 0.8 + j * 0.1, s ? Math.PI - 0.7 : -0.7, s ? Math.PI + 0.7 : 0.7, 3, 0.16, [1, "White Neon"], 0); }); });
    return [t + 320];
  },
  beat: function (c, t, a) {      // どくん、どくんと大きくなる
    times(6, function (i) { prop(c, t - 40 + i * 190, 190, a, (i % 2 ? 2 : 1.55) * c.size, { view: true, deep: 3, path: function () { return { p: off(host(c), 0, 2.7, 0) }; } }); });
    times(3, function (i) { hoop(c, t + 150 + i * 380, 380, 8, 1.6, 0.14, i, function () { return c.K(); }, function (k) { return 0.5 + k * 1.3; }, function (k) { return 0.2 + k * 0.8; }); });
    return [t + 200];
  },
  stand: function (c, t, a) {      // すぐ横の地面に立つ
    const L = (/castle/.test(a) ? 5.2 : /tree/.test(a) ? 4.4 : 2.2) * c.size, side = /castle|tree/.test(a) ? 0 : 1.5;
    prop(c, t - 60, 1600, a, L, { front: 0, view: true, ay: 0, deep: 3, path: function (k) { const q = k < 0.2 ? easeOut(k / 0.2) * 1.08 : 1.08 - Math.min(0.08, k - 0.2); return { p: off(atV(c, c.K(), side, -L * (1 - q)), side ? 0 : c.v[0] * 1.3, 0.05, side ? 0 : c.v[1] * 1.3), x: form(k, 0, 0.9) }; } });
    dustRing(c, t, function () { return atV(c, c.K(), side, 0); }, 1.4);
    return [t + 280];
  },
  float3: function (c, t, a) {      // 1つずつ大きくなりながら、ふわふわ昇る
    times(3, function (i) { prop(c, t + i * 260, 900, a, 0.7 + i * 0.35, { view: true, path: function (k) { return { p: atV(c, host(c), 0.3 + i * 0.35 + sin(k * 7) * 0.12, 2 + i * 0.25 + k * 1.1), r: sin(k * 6) * 0.2, x: form(k, 0.12, 0.85) }; } }); });
    return [t + 300];
  },
  dizzy: function (c, t, a) {      // 頭のまわりを星が回る
    times(3, function (i) { prop(c, t + 100 + i * 25, 1500, a, 0.75, { front: 0, view: true, path: function (k) { const q = i * TAU / 3 + k * TAU * 2.6; return { p: off(c.T(), cos(q) * 1, 2.25 + sin(q * 2) * 0.12, sin(q) * 1), r: k * 9, x: form(k, 0.08, 0.92) }; } }); });
    hoop(c, t + 100, 1500, 7, 1, 0.07, "White Neon", c.T, function () { return 1; }, function () { return 2.25; }, 1.2);
    return [t + 340];
  },
  spinover: function (c, t, a) {      // 頭の上で目が回るうずまき
    prop(c, t, 1500, a, 2.2 * c.size, { view: true, path: function (k) { const q = Math.min(1, k * 4); return { p: off(mix(c.A(), off(c.T(), 0, 1.6, 0), q), 0, arc(q, 0.8), 0), r: -k * 16, x: form(k, 0.08, 0.9) }; } });
    return [t + 380];
  },
  spiralshot: function (c, t, a) {      // うずまきが回りながら、ゆらゆら飛ぶ
    const n = c.n || 1, hits = [];
    times(n, function (j) { prop(c, t + j * 260, 720, a, 1.7 * c.size, { view: true, path: function (k) { return { p: off(c.w(mix(c.A(), c.B(), k), 0, sin(k * 10 + j * 3) * 0.6, 0), 0, 0.2 + cos(k * 10) * 0.25, 0), r: -k * 13, x: form(k, 0.12, 0.92) }; } }); hits.push(t + j * 260 + 680); });
    return hits;
  },

  // --- 味方をつつむ ---
  halo: function (c, t) {      // 光の輪が足元から頭へ昇る
    times(3, function (j) { hoop(c, t + j * 200, 800, 8, 1.3, 0.16, j % 2 ? "White Neon" : 1, c.K, function (k) { return 1.35 - k * 0.35; }, function (k) { return 0.1 + k * 2.6; }, j % 2 ? -0.5 : 0.5); });
    return [t + 250];
  },
  light: function (c, t) {      // 光の柱
    times(4, function (i) { const a = i * TAU / 4 + 0.78; put(c, t + i * 40, 1200, [0.24, 4.4, 0.24], i % 2 ? 1 : "White Neon", function (k) { return off(c.K(), cos(a + k * 2.4) * 1.15, 2.2 - 3.2 * (1 - Math.min(1, k * 5)) + Math.max(0, k - 0.88) * 20, sin(a + k * 2.4) * 1.15); }); });
    times(9, function (i) { put(c, t + 150 + i * 75, 660, 0.28 - (i % 3) * 0.05, 0, function (k) { const p = spot(i, 9, 0.9); return spin3(off(c.K(), p[0], 0.1 + k * 3.4, p[1]), k * 6, 0); }); });
    return [t + 300];
  },
  circle: function (c, t) {      // 足元の魔法陣 (輪と、三角2つの星)
    const R = 1.75, at = function () { return off(c.K(), 0, 0.09, 0); };
    hoop(c, t - 60, 1400, 10, R, 0.12, 1, at, function (k) { return R * Math.min(1, k * 6); }, function () { return 0; }, 0.4);
    times(6, function (i) { put(c, t + 60, 1280, [R * 1.72, 0.08, 0.1], i % 2 ? "White Neon" : 1, function (k) { const a = i * TAU / 6 + k * 2.5, m = R * 0.5; return spin3(off(at(), cos(a) * m, 0.02 * (i % 2), sin(a) * m), -a - Math.PI / 2, 0); }); });
    times(8, function (i) { put(c, t + 200 + i * 80, 640, 0.18, i, function (k) { const a = i * TAU / 8; return off(c.K(), cos(a) * R * 0.9, 0.2 + k * 2.2, sin(a) * R * 0.9); }); });
    return [t + 300];
  },
  ripple: function (c, t) {      // しずくが1つ落ちて、波紋が静かに広がる
    put(c, t - 100, 420, [0.36, 0.55, 0.36], "Light Blue Neon", function (k) { return off(c.K(), 0, 4 - easeIn(k) * 3.9, 0); });
    times(3, function (j) { hoop(c, t + 310 + j * 260, 760, 10, 2, 0.08, j % 2 ? "White Neon" : 1, c.K, function (k) { return 0.25 + 2.3 * easeOut(k); }, function () { return 0.08; }); });
    return [t + 340];
  },
  streaks: function (c, t) {      // 後ろから風の線が吹き抜ける
    times(13, function (i) { const x = cos(i * 2.4) * 1.5, y = 0.2 + (i * 0.37) % 2.1; const p = function (k, m) { return off(atV(c, c.K(), -3.4 + k * 5 + m, y), c.v[0] * x, 0, c.v[1] * x); }; rod(c, t + i * 65, 330, function (k) { return p(k, 0); }, function (k) { return p(k, 2.2); }, 0.11, i % 3 ? "White Neon" : 1); });
    return [t + 300];
  },
  petals: function (c, t) {
    times(14, function (i) { put(c, t + i * 45, 950, [0.45, 0.1, 0.3], i % 3 ? i : "Pink Neon", function (k) { const a = i * 0.9 + k * 7; return spin3(off(c.K(), cos(a) * (1.6 - k * 0.7), 0.1 + k * 3, sin(a) * (1.6 - k * 0.7)), a * 2, sin(k * 9 + i) * 0.7); }); });
    return [t + 300];
  },
  dome: function (c, t) {      // すき間のない丸いバリア
    [[1.75, 0.55, 9, 0], [1.55, 1.5, 8, 0.35], [0.85, 2.3, 5, 0.95]].forEach(function (q, j) {
      times(q[2], function (i) {
        put(c, t + j * 120 + i * 12, 1420 - j * 120 - i * 12, [TAU * q[0] / q[2] * 0.94, 0.94, 0.12], (i + j) % 2, function (k) { const a = i * TAU / q[2] + j * 0.3, r = q[0] + (k > 0.88 ? (k - 0.88) * 7 : 0); return spin3(off(c.K(), cos(a) * r, q[1] - 1.4 * (1 - Math.min(1, k * 6)), sin(a) * r), -a - Math.PI / 2, 0); });
      });
    });
    return [t + 240];
  },
  plates: function (c, t, a) {      // 盾が前後左右をまわって守る
    const n = 3;
    times(n, function (i) { prop(c, t + i * 60, 1450 - i * 60, a, 1.45, { front: 0, deep: 2, path: function (k) { const q = i * TAU / n + k * 3.4; return { p: off(c.K(), cos(q) * 1.55, 1.05, sin(q) * 1.55), y: -q - Math.PI / 2 + c.aF, x: form(k, 0.12, 0.9) }; } }); });
    return [t + 240];
  },
  ramparts: function (c, t) {      // 石の城壁がせり上がる
    const n = 8, R = 1.8, up = function (k) { return 1.5 * (1 - easeOut(Math.min(1, k * 5))) + Math.max(0, k - 0.9) * 16; };
    times(n, function (i) {
      const a = i * TAU / n;
      put(c, t + i * 30, 1500 - i * 30, [1.46, 1.3, 0.5], "Stone Bricks", function (k) { return spin3(off(c.K(), cos(a) * R, 0.65 - up(k), sin(a) * R), -a - Math.PI / 2, 0); });
      put(c, t + i * 30, 1500 - i * 30, [0.55, 0.5, 0.55], i % 2 ? 0 : 1, function (k) { return spin3(off(c.K(), cos(a) * R, 1.55 - up(k), sin(a) * R), -a - Math.PI / 2, 0); });
    });
    hoop(c, t + 200, 420, 9, 2.4, 0.2, "Dirt", c.K, function (k) { return 1.9 + k * 0.9; }, function (k) { return 0.1 + arc(k, 0.3); });
    return [t + 240];
  },
  curtain: function (c, t) {      // オーロラのカーテン
    const n = 12;
    times(n, function (i) { put(c, t + i * 40, 1500 - i * 40, [0.95, 2.7, 0.08], i, function (k) { const a = i * TAU / n + sin(k * 5) * 0.2, r = 1.75 + sin(k * 9 + i * 1.1) * 0.22; return spin3(off(c.K(), cos(a) * r, 1.5 + sin(k * 8 + i) * 0.2 - 2 * (1 - easeOut(Math.min(1, k * 5))) + Math.max(0, k - 0.9) * 14, sin(a) * r), -a - Math.PI / 2, 0); }); });
    return [t + 260];
  },
  fountain: function (c, t) {      // 泉がわき出す
    hoop(c, t - 60, 1500, 9, 1.4, 0.36, "Light Gray Concrete", c.K, function () { return 1.45; }, function (k) { return 0.18 - 0.4 * (1 - Math.min(1, k * 8)); });
    put(c, t - 40, 1480, [2.2, 0.1, 2.2], 0, function (k) { return off(c.K(), 0, 0.12, 0); });
    times(16, function (i) { const a = i * 2.4; put(c, t + i * 55, 620, [0.24, 0.34, 0.24], i % 2 ? 1 : "White Neon", function (k) { return off(c.K(), cos(a) * k * 1.3, arc(k * 0.92 + 0.04, 2.9), sin(a) * k * 1.3); }); });
    return [t + 300];
  },
  link: function (c, t) {      // 相棒と主人を光の帯で結ぶ
    const a = c.A, b = function () { return off(c.O(), 0, 1, 0); }, at = function (k, q) { return off(mix(a(), b(), q), 0, sin(q * 9 - k * 14) * 0.25 + arc(q, 0.6), 0); };
    times(8, function (i) { rod(c, t + i * 30, 1150 - i * 30, function (k) { return at(k, i / 8); }, function (k) { return at(k, (i + 1.1) / 8); }, 0.16, i % 2 ? 1 : 0); });
    times(5, function (i) { put(c, t + 200 + i * 130, 520, 0.2, "White Neon", function (k) { return at(k, k); }); });
    return [t + 450];
  },
  flag: function (c, t) {      // 旗を立てて振る
    const at = function () { return atV(c, c.U(), 1.1, 0); }, sway = function (k) { return sin(k * 13) * 0.22; }, top = function (k) { return atV(c, at(), -sin(sway(k)) * 3.6, cos(sway(k)) * 3.6); };
    rod(c, t - 40, 1600, at, function (k) { return top(k); }, 0.16, "Brown Concrete");
    times(4, function (i) { times(3, function (j) { put(c, t + 60, 1500, [0.54, 0.44, 0.1], j === 1 ? "White Concrete" : i % 2 ? 1 : 0, function (k) { const s = sway(k), y = -0.25 - j * 0.42, x = 0.32 + i * 0.5; return spin3(atV(c, top(k), x, y + sin(k * 20 - i * 1.2) * 0.13 * (i + 1) * 0.6 + s * 0.4), -c.aV, cos(k * 20 - i * 1.2) * 0.25); }); }); });
    return [t + 320];
  },
  fireworks: function (c, t) {      // 花火が上がって開く
    times(3, function (j) {
      const x = (j - 1) * 1.7, h = 3.3 + (j % 2) * 0.8, at = t + j * 190, col = [1, "Light Blue Neon", "Yellow Neon"][j], mid = function () { return atV(c, c.U(), x, h); };
      put(c, at, 330, [0.16, 0.6, 0.16], col, function (k) { return atV(c, c.U(), x, 0.8 + (h - 0.8) * easeOut(k)); }, true);
      times(8, function (i) { const a = i * TAU / 8; put(c, at + 320, 520, [0.7, 0.13, 0.13], i % 2 ? col : "White Neon", function (k) { const r = 0.3 + 1.3 * easeOut(k); return spin3(atV(c, mid(), cos(a) * r, sin(a) * r - k * k * 0.5), -c.aV, a); }); });
      c.wait(at + 330, function () { aura(off(mid(), 0, -0.9, 0), ["pinkFirecrackerLarge", "lightBlueFirecrackerLarge", "yellowFirecrackerLarge"][j]); });
    });
    return [t + 380];
  },
  gift: function (c, t, a) {      // プレゼント箱が開いて、中身が飛び出す
    const at = function () { return atV(c, c.U(), 1.3, 0); }, fall = function (k) { return 4 * (1 - easeIn(Math.min(1, k * 3.6))); };
    put(c, t - 60, 1500, [1.2, 0.95, 1.2], "Red Concrete", function (k) { return off(at(), 0, 0.5 + fall(k), 0); });
    put(c, t - 60, 1500, [1.26, 0.97, 0.26], "Block of Gold", function (k) { return off(at(), 0, 0.5 + fall(k), 0); });
    put(c, t - 60, 1500, [1.36, 0.28, 1.36], "Red Neon", function (k) { const q = Math.max(0, k - 0.36); return spin3(off(atV(c, at(), Math.min(1, q * 3) * 1.4, 0), 0, 1.1 + fall(k) + (q ? arc(Math.min(1, q * 2.4), 1.8) - Math.min(1, q * 2.4) * 1 : 0), 0), -c.aV, -Math.min(1, q * 2.4) * 2.4); });
    prop(c, t + 460, 960, a, 1.6, { view: true, deep: 3, path: function (k) { return { p: off(at(), 0, 0.9 + easeOut(Math.min(1, k * 2)) * 1.9, 0), r: k * 4, x: form(k, 0.12, 0.86) }; } });
    times(8, function (i) { const q = i * TAU / 8; put(c, t + 480 + i * 25, 620, 0.2, ["Light Blue Neon", "Pink Neon", "Lime Neon", "Yellow Neon"][i % 4], function (k) { return off(at(), cos(q) * k * 1.7, 0.9 + arc(k, 2.2), sin(q) * k * 1.7); }); });
    return [t + 560];
  },
  clock: function (c, t) {      // 大きな時計。妨害なら針が止まり、味方なら針が巻き戻る
    const foe = c.mv.type === "hinder", at = function () { return off(foe ? c.T() : c.U(), 0, foe ? 2.6 : 2.9, 0); }, R = 1.35 * (c.r ? 1.25 : 1);
    times(12, function (i) { const a = i * TAU / 12; put(c, t - 60 + i * 15, 1560 - i * 15, i % 3 ? [0.22, 0.12, 0.2] : [0.46, 0.2, 0.24], i % 3 ? 1 : "Block of Gold", function () { return spin3(atV(c, at(), cos(a) * R, sin(a) * R), -c.aV, a); }); });
    times(2, function (i) { const L = R * (i ? 0.55 : 0.85); put(c, t, 1500, [L, i ? 0.18 : 0.12, 0.26], i ? "Black Concrete" : "White Neon", function (k) { const q = foe ? easeOut(Math.min(1, k * 2.4)) : -k * 1.6, a = 1.57 - q * (i ? 2.5 : 15); return spin3(atV(c, at(), cos(a) * L / 2, sin(a) * L / 2), -c.aV, a); }); });
    put(c, t, 1500, 0.3, "Block of Gold", at);
    return [t + 520];
  },

  // --- 相手をじゃまする ---
  cage: function (c, t) {      // おりが落ちてきて閉じこめる
    const R = c.r ? 1.7 : 1.25, H = 2.7, fall = function (k) { return 5 * (1 - easeIn(Math.min(1, k * 6))) + (k > 0.166 ? arc((k - 0.166) * 8, 0.18) : 0); };
    times(8, function (i) { const a = i * TAU / 8; put(c, t, 1600, [0.17, H, 0.17], 0, function (k) { return off(c.T(), cos(a) * R, H / 2 + fall(k), sin(a) * R); }); });
    times(2, function (j) { hoop(c, t, 1600, 8, R, 0.24, j ? 1 : 0, c.T, function () { return R; }, function (k) { return (j ? H : 0.15) + fall(k); }); });
    put(c, t, 1600, [R * 1.5, 0.16, R * 1.5], 0, function (k) { return off(c.T(), 0, H + 0.12 + fall(k), 0); });
    dustRing(c, t + 270, c.T, 2);
    return [t + 300];
  },
  vines: function (c, t) {      // ツタがらせんに巻きつく
    const m = 7, at = function (s, q, k) { const a = q * 6.4 + s * Math.PI, g = Math.min(1, k * 4); return off(c.T(), cos(a) * (1.15 - q * 0.35), q * 2.3 * g, sin(a) * (1.15 - q * 0.35)); };
    times(2, function (s) { times(m, function (i) { rod(c, t + i * 50, 1550 - i * 50, function (k) { return at(s, i / m, 1); }, function (k) { return at(s, (i + 1.15) / m, 1); }, 0.27 - i * 0.015, i % 2 ? "Green Concrete" : 1); }); });
    times(6, function (i) { put(c, t + 200 + i * 60, 1250 - i * 60, [0.5, 0.12, 0.34], "Lime Concrete", function (k) { const p = at(i % 2, 0.15 + i * 0.14, 1); return spin3(off(p, 0, 0.18, 0), i * 1.4, 0.5 + sin(k * 9) * 0.1); }); });
    return [t + 340];
  },
  net: function (c, t) {      // 網が広がって、上からかぶさる
    const R = c.r ? 1.9 : 1.5, q = function (k) { return easeOut(Math.min(1, k * 3)); }, mid = function (k) { return off(mix(c.A(), c.T(), q(k)), 0, k < 0.3 ? 1.6 + arc(k / 0.3, 1.6) : 2.1 - Math.min(1, (k - 0.3) * 5) * 0.35, 0); };
    times(2, function (d) { times(4, function (i) { const m = (i - 1.5) * R * 0.62; put(c, t, 1500, d ? [0.12, 0.1, R * 2] : [R * 2, 0.1, 0.12], i % 2 ? 1 : 0, function (k) { return off(mid(k), d ? m * q(k) : 0, 0, d ? 0 : m * q(k)); }); }); });
    times(8, function (i) { const a = i * TAU / 8 + 0.4; rod(c, t + 440, 1060, function (k) { return off(mid(0.6), cos(a) * R * 0.95, 0, sin(a) * R * 0.95); }, function () { return off(c.T(), cos(a) * R * 1.1, 0.05, sin(a) * R * 1.1); }, 0.1, i % 2); });
    hoop(c, t + 470, 1030, 8, R, 0.1, ALL, c.T, function () { return R * 1.03; }, function () { return 0.95; });
    return [t + 440];
  },
  cobweb: function (c, t) {      // クモの巣が正面に広がる
    const n = 8, at = function (k) { return mix(c.A(), off(c.B(), 0, 0.3, 0), easeOut(Math.min(1, k * 4))); }, open = function (k) { return Math.min(1, 0.15 + k * 4); };
    times(4, function (i) { put(c, t, 1550, [3.6, 0.08, 0.08], "White Neon", function (k) { return spin3(at(k), -c.aV, i * Math.PI / 4); }); });
    [0.85, 1.6].forEach(function (R, j) { times(n, function (i) { const a = (i + 0.5) * TAU / n; put(c, t + 60 + j * 60, 1490 - j * 60, [R * 0.78, 0.08, 0.08], "White Concrete", function (k) { const r = R * 0.92 * open(k); return spin3(atV(c, at(k), cos(a) * r, sin(a) * r), -c.aV, a + Math.PI / 2); }); }); });
    return [t + 380];
  },
  descend: function (c, t, a) {      // 糸を引いて上から下りてくる
    prop(c, t + 260, 1250, a, 1.2, { view: true, path: function (k) { return { p: atV(c, c.T(), 0.9, 4.5 - easeOut(Math.min(1, k * 2)) * 2 + sin(k * 9) * 0.1) }; } });
    rod(c, t + 260, 1250, function () { return atV(c, c.T(), 0.9, 6); }, function () { return atV(c, c.T(), 0.9, 3); }, 0.05, "White Neon");
    return [t + 500];
  },
  cloud: function (c, t) {      // けむりが相手を包みこむ
    const brown = /さび/.test(c.mv.name);
    times(12, function (i) {
      const p = spot(i, 12, 1.25), y = 0.5 + (i * 0.43) % 1.7;
      put(c, t + i * 35, 1600 - i * 35, 0.95 - (i % 3) * 0.17, brown ? (i % 2 ? "Orange Concrete" : "Brown Concrete") : i % 4 === 3 ? 1 : i % 2 && c.mv.el === "dark" ? "Black Concrete" : 0, function (k) { const q = easeOut(Math.min(1, k * 4)); return spin3(off(mix(c.A(), off(c.T(), 0, y, 0), q), p[0] * q + sin(k * 8 + i) * 0.14, cos(k * 7 + i) * 0.14, p[1] * q), k * 2 + i, 0); });
    });
    return [t + 400];
  },
  chains: function (c, t) {      // くさりが四方の地面から足をしばる
    times(4, function (d) { const a = d * TAU / 4 + 0.78; times(5, function (i) { put(c, t + 100 + i * 45, 1450 - i * 45, i % 2 ? [0.46, 0.1, 0.24] : [0.46, 0.24, 0.1], i % 2 ? 1 : 0, function (k) { const m = 2.6 - i * 0.44; return spin3(off(c.T(), cos(a) * m, 0.1 + i * 0.16 + sin(k * 60 + i) * 0.03, sin(a) * m), -a, -0.35); }); }); });
    return [t + 300];
  },
  pool: function (c, t) {      // 足元がぬまになる
    const n = 13, R = c.r || 1.7;
    times(n, function (i) { const p = spot(i, n, R); put(c, t + i * 30, 1600 - i * 25, [1.25, 0.1, 1.1], mud(c, i % 3 === 2 ? 1 : 0), function (k) { const e = easeOut(Math.min(1, k * 5)); return spin3(off(c.g, p[0] * e, 0.06 + i * 0.006, p[1] * e), i, 0); }); });
    times(6, function (i) { const p = spot(i * 2, 12, R); put(c, t + 300 + i * 170, 380, [0.42, 0.42, 0.42], i % 2 ? 1 : 0, function (k) { return off(c.g, p[0], -0.1 + arc(k, 0.5), p[1]); }); });
    return [t + 300];
  },
  rink: function (c, t) {      // 足元が一面の氷になって、すべる
    put(c, t, 1650, [4.4, 0.08, 4.4], "Ice", function (k) { return spin3(off(c.g, 0, 0.06 - 0.1 * (1 - Math.min(1, k * 8)), 0), 0.4, 0); });
    times(5, function (i) { put(c, t + 120 + i * 60, 1300 - i * 60, [1.5, 0.05, 0.1], "White Neon", function (k) { const p = spot(i, 5, 1.6), q = (k * 2 + i * 0.3) % 1; return spin3(off(c.g, p[0] + q * 0.6, 0.13, p[1] + q * 0.3), i * 0.9, 0); }); });
    times(3, function (i) { rod(c, t + 420 + i * 130, 300, function (k) { return atV(c, c.T(), -0.9 + k * 1.6, 0.5 + i * 0.6); }, function (k) { return atV(c, c.T(), -0.1 + k * 1.6, 0.5 + i * 0.6); }, 0.08, 1); });
    return [t + 280];
  },
  hands: function (c, t, a) {      // 地面から手が伸びてつかむ
    const R = c.r ? 1.5 : 1.2, n = c.r ? 5 : 3;
    put(c, t - 60, 1700, [R * 2.5, 0.07, R * 2.5], "Black Concrete", function (k) { return spin3(off(c.T(), 0, 0.05, 0), k * 2, 0); });
    times(n, function (i) { const q = i * TAU / n + 0.5, L = (c.r ? 2.6 : 2.1) * c.size; prop(c, t + i * 60, 1540 - i * 60, a, L, { front: 0, view: true, ay: 0, deep: 2, path: function (k) { const up = easeOut(Math.min(1, k * 4)) - Math.max(0, k - 0.88) * 8, w = cos(q); return { p: off(c.T(), cos(q) * R, 0.04 - L * (1 - up), sin(q) * R), r: (cos(q) * c.hV[0] + sin(q) * c.hV[1]) * 0.45 * Math.min(1, k * 3) + sin(k * 14 + i) * 0.07 }; } }); });
    return [t + 380];
  },
  shroud: function (c, t) {      // 黒い幕が下りて、まわりを閉ざす
    const n = 11, R = 1.75;
    times(n, function (i) { const a = i * TAU / n; put(c, t + i * 45, 1750 - i * 45, [TAU * R / n * 0.96, 3.2, 0.1], i % 3 ? "Black Concrete" : 0, function (k) { return spin3(off(c.T(), cos(a) * R, 1.6 + 5 * (1 - easeOut(Math.min(1, k * 4))) - Math.max(0, k - 0.9) * 34, sin(a) * R), -a - Math.PI / 2, 0); }); });
    return [t + 560];
  },
  wall: function (c, t) {      // 道をふさぐレンガの壁
    const up = function (k) { return 2 * (1 - easeOut(Math.min(1, k * 6))) + Math.max(0, k - 0.9) * 22; }, yaw = -c.aV, base = function () { return c.w(c.g, -1.5, 0, 0); };      // 見ている人から壁に見える向き
    times(3, function (i) { put(c, t + i * 40, 1500 - i * 40, [1.25, 1.9, 0.55], i % 2 ? "Bricks" : "Stone Bricks", function (k) { return spin3(atV(c, base(), (i - 1) * 1.25, 0.95 - up(k)), yaw, 0); }); });
    times(4, function (i) { put(c, t + 60, 1440, [0.55, 0.45, 0.6], "Stone Bricks", function (k) { return spin3(atV(c, base(), (i - 1.5) * 1, 2.1 - up(k)), yaw, 0); }); });
    dustRing(c, t, base, 2);
    return [t + 200];
  },
  sign: function (c, t, a) {      // 壁の前に標識が立つ
    prop(c, t + 120, 1350, a, 1.9, { view: true, ay: 0, path: function (k) { return { p: off(c.w(c.g, -1.5, 0, 0), 0, 0.25 - 2 * (1 - easeOut(Math.min(1, k * 5))) - Math.max(0, k - 0.9) * 22, 0), r: sin(k * 20) * 0.06 * (1 - k) }; } });
    return [t + 300];
  },
  zip: function (c, t) {      // 口をファスナーで閉じる
    const n = 8, S = c.size, x = function (i) { return (i - (n - 1) / 2) * 0.27 * S; }, at = function () { return off(c.T(), -c.v[0] * 0.55, 1.35, -c.v[1] * 0.55); };
    times(2, function (s) {
      times(n, function (i) { put(c, t, 1450, [0.17 * S, 0.26 * S, 0.18], i % 2 ? "Block of Iron" : "Light Gray Concrete", function (k) { const shut = clamp((k * 3 - 0.35) * n - i, 0, 1); return spin3(atV(c, at(), x(i), (s ? -1 : 1) * (0.13 + 0.5 * (1 - shut)) * S), -c.aV, 0); }); });
    });
    put(c, t, 1450, [0.34 * S, 0.62 * S, 0.34], "Block of Gold", function (k) { return spin3(atV(c, at(), x(clamp((k * 3 - 0.35) * n, 0, n - 1)), 0), -c.aV, 0); });
    times(2, function (i) { put(c, t + 700, 750, [2.5 * S, 0.24, 0.2], "Red Neon", function () { return spin3(off(at(), -c.v[0] * 0.25, 0, -c.v[1] * 0.25), -c.aV, i ? 0.55 : -0.55); }); });
    return [t + 640];
  },
  press: function (c, t) {      // 重力の輪が上から押しつぶす
    times(4, function (j) { hoop(c, t + j * 210, 560, 8, 1.4, 0.2, j % 2 ? 0 : 1, c.T, function (k) { return 1.5 - k * 0.3; }, function (k) { return 3.4 - easeIn(k) * 3.3; }); });
    put(c, t, 1350, [3.4, 0.08, 3.4], "Black Concrete", function (k) { return spin3(off(c.g, 0, 0.05, 0), k * 3, 0); });
    return [t + 420];
  },
  arrows: function (c, t) {      // 能力の上がり下がり。赤 物攻、紫 特攻、青 防御、緑 速さ
    const mv = c.mv, foe = mv.type !== "support", cols = [];
    if (foe ? mv.weak : mv.atk) cols.push("Red Neon");
    if (!foe && mv.spa) cols.push("Purple Neon");
    if (foe ? mv.soft : mv.def || mv.shield) cols.push("Blue Neon");
    if (foe ? mv.slow || mv.stun : mv.spd || mv.jump) cols.push("Lime Neon");
    cols.forEach(function (col, j) {
      times(cols.length > 2 ? 1 : 2, function (i) {
        const x = (j - (cols.length - 1) / 2) * 0.9 + (i ? 0.35 : -0.35) * (cols.length > 1 ? 0.6 : 1.8), at = t + i * 260 + j * 90, y = function (k) { return foe ? 3 - k * 2.2 : 0.4 + k * 2.6; }, s = foe ? -1 : 1, front = function () { return off(host(c), -c.v[0] * 0.9, 0, -c.v[1] * 0.9); };
        put(c, at, 760, [0.2, 0.62, 0.14], col, function (k) { return spin3(atV(c, front(), x, y(k)), -c.aV, 0); });
        times(2, function (q) { put(c, at, 760, [0.5, 0.17, 0.14], col, function (k) { return spin3(atV(c, front(), x + (q ? 0.15 : -0.15), y(k) + s * 0.28), -c.aV, (q ? -1 : 1) * s * 0.8); }); });
      });
    });
    return [t];
  },
};

// ---------- 技の効果 ----------
// ダメージの元になる能力値。物理技は物攻、特殊技は特攻を使う
function rawDamage(stats, sk, isPlayer) {
  const v = sk.spec ? stats.spa : stats.atk;
  return (sk.power + (isPlayer ? pvpDamage(v) : v * CFG.battle.pveMul) * sk.scale) * stats.skillMul;
}
// frac = 技全体のうち何割の威力か。戻り値は実際に与えたダメージ
function moveHit(c, t, frac) {
  if (!stillThere(t)) return 0;
  const max = CFG.moveRule.pvpMax;
  let damage = rawDamage(c.s.stats, c.mv, t.isPlayer) * c.x.mul * attackMul(c.u, api.now(), c.mv.spec) * frac;
  if (t.isPlayer) damage = Math.min(damage, max - (c.dealt[t.id] || 0));     // 1回の技で人に入る合計の上限
  damage = Math.max(1, Math.round(damage));
  if (t.isPlayer && (c.dealt[t.id] || 0) >= max) return 0;
  const hit = safe("moveHit", function () {
    return api.attemptApplyDamage({
      eId: c.id, hitEId: t.id, attemptedDmgAmt: damage, withItem: CFG.battleItems.skill[0],
      horizontalKbMultiplier: 0, verticalKbMultiplier: 0, ignoreOtherEntitySettingCanAttack: true, damageCause: "Effect",
    });
  });
  if (!hit) return 0;
  c.dealt[t.id] = (c.dealt[t.id] || 0) + damage;
  return damage;
}

// 能力の一時変化。b.up = 主人と相棒の強化, 弱体は人なら b.down, モブなら u.down に終わる時刻を入れる
function upOf(b, k, now) { return b.up[k] && b.up[k].until > now ? b.up[k].mul : 1; }
function downOf(x, k, now) { return !!(x && x.down && x.down[k] > now); }
function setUp(b, k, mul, ms) {
  const now = api.now(), old = upOf(b, k, now);
  const better = k === "def" ? mul <= old : mul >= old;      // 弱い効果で上書きしない
  if (better) b.up[k] = { mul: mul, until: now + ms };
}
// モブの足の速さ。遅くする効果と速くする効果を合わせる
function applySpeed(u, now) {
  const b = u.kind === "ally" && PL[u.owner] ? PL[u.owner].b : null;
  const mul = Math.round(u.speed * (now < u.stunUntil ? 0.05 : now < u.slowUntil ? 0.35 : 1) * (b ? upOf(b, "spd", now) : 1) * 1000) / 1000;
  if (mul === u.speedNow) return;
  safe("mobSpeed", function () {
    api.setMobSetting(u.id, "runningSpeedMultiplier", mul);
    u.speedNow = mul;
  });
}

// 相手1人への妨害
function afflict(c, q) {
  const mv = c.mv, now = api.now(), u = UNITS[q.id], b = q.isPlayer ? PL[q.id].b : null, x = u || b, head = off(q.pos, 0, 1.4, 0);
  if (mv.slow) slowDown(q, mv.slow, 2);
  if (mv.stun) slowDown(q, mv.stun, 5);
  for (const k of ["weak", "soft"]) {
    if (!mv[k]) continue;
    x.down[k] = Math.max(x.down[k] || 0, now + mv[k]);
    aura(q.pos, k === "weak" ? "weaknessOuter" : "damageOuter");
  }
  if (mv.blind) {
    if (u) u.nextAtk = Math.max(u.nextAtk, now + mv.blind);      // モブは攻撃の手が止まる
    else safe("blind", function () { api.applyEffect(q.id, "Blindness", mv.blind, { inbuiltLevel: 1 }); });
    burst(head, [60, 50, 80], 12, 0.4, "soul_0", 0.4);
  }
  if (mv.seal) {
    if (u && u.kind === "foe") {
      u.nextAtk = Math.max(u.nextAtk, now + mv.seal / 2);
      if (u.boss) u.slamAt = Math.max(u.slamAt, now + mv.seal);
    }
    const party = b ? b.party : u && u.kind === "ally" ? PL[u.owner].b.party.filter(function (s) { return s.eid === q.id; }) : [];
    for (const s of party) s.moveAt = Math.max(s.moveAt, now + mv.seal);
  }
  if (mv.burn) {
    times(Math.round(mv.burn), function (i) {
      c.wait((i + 1) * 1000, function () {
        if (!stillThere(q)) return;
        q.pos = livePos(q.id, q.pos);
        puff(off(q.pos, 0, 0.9, 0), c.el, 12, 0.35, 0.3);
        moveHit(c, q, 0.16);
      });
    });
  }
}
function shove(c, q) {
  const mv = c.mv, from = mv.r ? c.C() : c.p0, d = Math.hypot(q.pos[0] - from[0], q.pos[2] - from[2]);
  const dx = d > 0.2 ? (q.pos[0] - from[0]) / d : c.fx, dz = d > 0.2 ? (q.pos[2] - from[2]) / d : c.fz;
  const f = (mv.push || 0) - (mv.pull ? Math.min(mv.pull, d * 2.5) : 0);
  safe("push", function () { api.applyImpulse(q.id, dx * f, (mv.lift || 0) + Math.abs(f) * 0.45, dz * f); });
}

function healTeam(id, frac) {
  const b = PL[id].b;
  heal(id, (100 + b.passive.hp) * frac);
  for (const x of b.party) {
    if (!x.eid || !UNITS[x.eid]) continue;
    heal(x.eid, x.stats.hp * frac);
    burst(off(UNITS[x.eid].pos, 0, 1.2, 0), [255, 110, 140], 8, 0.35, "heart", 0.5);
  }
  burst(off(b.pos, 0, 1.6, 0), [255, 110, 140], 10, 0.35, "heart", 0.5);
}

// 自分たちへの効果。攻撃技の追加効果 (自分の強化) にも使う
const UP_NAMES = { atk: "物攻", spa: "特攻", def: "防御", spd: "速さ" };
const UP_AURA = { atk: "damageInner", spa: "auraInner", def: "damageReductionInner", spd: "speedInner" };
function supportTeam(c) {
  const id = c.id, mv = c.mv, b = PL[id].b, now = api.now(), lv = c.x.mul, ms = mv.ms || CFG.moveRule.upMs;
  let changed = false;
  for (const k in UP_NAMES) {
    if (!mv[k]) continue;
    changed = true;
    setUp(b, k, k === "def" ? Math.max(0.4, 1 - (1 - mv[k]) * lv) : 1 + (mv[k] - 1) * lv, ms);
    aura(b.pos, UP_AURA[k]);
    for (const s of b.party) if (s.eid && UNITS[s.eid]) aura(UNITS[s.eid].pos, UP_AURA[k]);
  }
  if (mv.heal) healTeam(id, mv.heal * lv);
  if (mv.hot) times(mv.hot[0], function (i) { c.wait(i * 1000, function () { healTeam(id, mv.hot[1] * lv); }); });
  if (mv.shield) {
    safe("shield", function () { api.setShieldAmount(id, Math.max(api.getShieldAmount(id) || 0, Math.round(mv.shield * lv))); });
    b.shielded = true;
  }
  if (mv.clean) {
    b.down = {};
    for (const e of ["Slowness", "Blindness", "Poisoned", "Weakness"]) safe("clean", function () { api.removeEffect(id, e); });
    for (const s of b.party) if (UNITS[s.eid]) { const u = UNITS[s.eid]; u.down = {}; u.slowUntil = u.stunUntil = 0; }
    changed = true;
  }
  if (mv.cdr) for (const s of b.party) s.cdUntil -= mv.cdr;
  if (mv.revive) for (const s of b.party) if (!s.eid) s.downUntil -= mv.revive;
  if (mv.spd) {
    b.boostUntil = now + ms;
    b.swiftAt = 0;
    safe("speedUp", function () { api.applyEffect(id, "Speed", ms, { inbuiltLevel: Math.max(mv.spd >= 1.4 ? 2 : 1, b.speedLevel + 1) }); });
  }
  if (mv.jump) safe("jumpUp", function () { api.applyEffect(id, "Jump Boost", ms, { inbuiltLevel: 2 }); });
  if (changed) refreshMods(id);
}

// 強化と弱体が始まった / 切れたときに、主人の倍率と相棒の速さへ反映する
function refreshMods(id) {
  const b = PL[id].b, now = api.now();
  const sig = Object.keys(UP_NAMES).map(function (k) { return upOf(b, k, now); }).concat(downOf(b, "weak", now), downOf(b, "soft", now)).join();
  if (sig !== b.modSig) {
    b.modSig = sig;
    safe("mods", function () { applyDamageMul(id); });
  }
  for (const s of b.party) if (s.eid && UNITS[s.eid]) applySpeed(UNITS[s.eid], now);
}

// 技が当たった瞬間。i 回目 / 全部で total 回
function landHit(c, i, total) {
  const mv = c.mv, id = c.id, attack = mv.type === "phys" || mv.type === "spec", foe = attack || mv.type === "hinder";
  const at = !foe ? off(c.K(), 0, 1, 0) : mv.r ? off(c.C(), 0, 0.6, 0) : c.B();
  const rank = RARE_NO[mv.rarity] || 0;
  puff(at, c.el, (i ? 12 : 26) + rank * 6, (mv.r ? 0.5 : 0.4) + rank * 0.05, mv.r ? mv.r * 0.5 : 0.4);
  if (attack && !i && rank > 1) {
    maybe("boom", function () { api.playParticleEffect({ presetId: BOOMS[mv.el] || "defaultFirecrackerLarge", pos1: off(at, -0.4, -0.2, -0.4), pos2: off(at, 0.4, 0.6, 0.4) }); });
    soundAt(at, rank > 2 ? "cannonFire2" : "lowDrum1", 1, c.demo ? id : null);
    shake(id, 0.08 * rank, 220 + rank * 60);
  }
  soundAt(at, c.el.hit, 1 + i * 0.12, c.demo ? id : null);
  if (c.demo) return;
  if (foe) {
    // 触れて戦う技は、当たる前に大きく離れられたら空ぶりになる
    const far = !mv.r && c.t && mv.type === "phys" && dist(c.T(), c.u.pos) > mv.rg + 3;
    const list = mv.r ? hostilesNear(id, c.C(), mv.r) : c.t && stillThere(c.t) && !far ? [c.t] : [];
    for (const q of list) {
      if (attack) {
        const dealt = moveHit(c, q, 1 / total);
        if (dealt && mv.drain) {
          heal(id, dealt * mv.drain);
          if (UNITS[c.u.id]) heal(c.u.id, dealt * mv.drain);
        }
      }
      if (!stillThere(q)) continue;
      if (attack || !i) stain(q.id, c.el.rgb, !i && (mv.stun || mv.slow) ? Math.min(mv.stun || mv.slow, 1500) : 260);
      if (attack && q.isPlayer) shake(q.id, 0.2 + 0.1 * rank, 180 + rank * 50);
      if (i === 0) afflict(c, q);
      if (i === total - 1 && (mv.push || mv.lift || mv.pull)) shove(c, q);
    }
    if (!list.length && !(mv.heal && mv.type === "hinder")) return;
  }
  if (i === 0) supportTeam(c);
}

// 頭の上に技名を少しの間だけ出す
function tagUnit(u, moveName) {
  if (!u.tag) return;
  const show = function (extra) {
    if (UNITS[u.id] !== u) return;
    safe("mobTag", function () { api.setTargetedPlayerSettingForEveryone(u.id, "nameTagInfo", Object.assign({}, u.tag, extra), true); });
  };
  const n = u.tagNo = (u.tagNo || 0) + 1;
  show({ subtitle: [{ str: moveName, style: { color: COL.gold, fontSize: "30px" } }] });
  later(1500, function () { if (u.tagNo === n) show(null); });
}

const BOOMS = {
  fire: "orangeFirecrackerLarge", water: "blueFirecrackerLarge", ice: "lightBlueFirecrackerLarge", thunder: "yellowFirecrackerLarge", grass: "limeFirecrackerLarge", rock: "grayFirecrackerLarge", earth: "brownFirecrackerLarge", wind: "cyanFirecrackerLarge",
  light: "whiteFirecrackerLarge", dark: "blackFirecrackerLarge", poison: "purpleFirecrackerLarge", metal: "lightGrayFirecrackerLarge", star: "yellowFirecrackerLarge", sound: "magentaFirecrackerLarge", heart: "pinkFirecrackerLarge", flower: "pinkFirecrackerLarge", cosmic: "purpleFirecrackerLarge",
};
// サポート技と妨害技は、何が起きたかを文字で出す
function effectWord(mv) {
  const up = Object.keys(UP_NAMES).filter(function (k) { return mv[k]; });
  if (mv.type === "support") {
    if (mv.heal || mv.hot) return "回復";
    if (mv.shield) return "バリア";
    if (mv.cdr) return "必殺技 短縮";
    return up.length > 2 ? "能力アップ" : up.length ? up.map(function (k) { return UP_NAMES[k]; }).join("と") + "アップ" : "ジャンプアップ";
  }
  return mv.stun ? "動けない" : mv.seal ? "技ふうじ" : mv.blind ? "目かくし" : mv.weak && mv.soft ? "攻防ダウン" : mv.weak ? "攻撃ダウン" : mv.soft ? "防御ダウン" : "足止め";
}

const DECOR = ["hold", "backdrop", "ride"];      // 当たる時刻に数えない、飾りの動き
const AFTER = ["quake", "fissure", "thunder", "splat", "sparks", "freeze", "suck", "blaze", "cloud", "claw", "flurry"];      // 2番目以降に書いたとき、当たってから始まる動き
const FINISH = ["swing", "smash"];      // 2番目以降に書いたとき、最後の1発になる動き
// 形の文字列 (動き*絵+動き*絵) を順に出す。戻り値は当たる時刻
function playShape(c, start) {
  let hits = null;
  for (const part of c.mv.shape.split("+")) {
    const q = part.split("*"), last = hits && FINISH.indexOf(q[0]) >= 0;
    const got = SHAPES[q[0]](c, last ? hits[hits.length - 1] + 260 : hits && AFTER.indexOf(q[0]) >= 0 ? hits[0] : start, q[1]);
    if (last) hits = hits.slice(0, -1).concat(got);
    else if (!hits && DECOR.indexOf(q[0]) < 0) hits = got;
  }
  return hits;
}

const CRIES = {
  Pig: "pigOink1", Sheep: "sheepBaa1", Cow: "cowMoo1", Wildcat: "catHiss1", Wolf: "dogBark1", "Draugr Zombie": "ZombieGrunt1", "Draugr Skeleton": "skeletonRattle1",
  Gorilla: "gorillaRoar1", Bear: "bearRoar1", "Frost Zombie": "ZombieGrunt2", "Cave Golem": "golemGrunt1", "Magma Golem": "golemGrunt2", "Frost Golem": "golemGrunt1",
};
// 動きと演出を組み立てて始める
function castMove(c) {
  const mv = c.mv, start = Math.round(ACTS[mv.act](c)), to = c.demo ? c.id : null, attack = mv.type === "phys" || mv.type === "spec";
  if (c.demo || SCENE.length < CFG.fx.maxParts) {
    powerUp(c, start);
    const hits = playShape(c, start);
    const center = mv.r ? function () { return off(c.C(), 0, 0.7, 0); } : c.B, head = attack ? center : function () { return host(c); };
    if (attack) impact(c, hits[0], center);
    else SHAPES.arrows(c, hits[0]);
    word(c, hits[0], attack ? 800 : 1200, attack ? mv.w : effectWord(mv), attack ? "rgb(" + c.el.rgb.join(", ") + ")" : mv.type === "support" ? COL.ok : COL.bad, attack ? 0.62 + (RARE_NO[mv.rarity] || 0) * 0.1 : 0.5, function (k) {
      return off(atV(c, head(), attack ? 0.9 : 0, 0), 0, (attack ? 1.1 : 3.4) + easeOut(k) * 0.7 - CFG.menu.tagUp, 0);
    });
    soundAt(c.p0, c.el.cast, 1, to);
    if (c.cry) soundAt(c.p0, CRIES[c.type] || "bearRoar2", 1, to);
    puff(c.A(), c.el, 14, 0.34, 0.4);
    hits.forEach(function (ms, i) { c.wait(ms, function () { landHit(c, i, hits.length); }); });
  } else c.wait(start, function () { landHit(c, 0, 1); });       // 混み合っているときは効果だけ
  return c;
}

// 今その技を使う意味があるか
function moveReady(id, u, b, t, mv, now) {
  if (mv.type !== "support") {
    if (!t || now < b.safeUntil || now < u.stunUntil || Math.abs(t.pos[1] - u.pos[1]) > 3) return false;
    const d = Math.hypot(t.pos[0] - u.pos[0], t.pos[2] - u.pos[2]);
    if (d > (mv.self ? Math.max(3, mv.r * 0.8) : mv.rg)) return false;
    return (d <= 3.4 || clearLine(u.pos, t.pos)) && (mv.type !== "hinder" || !downOf(UNITS[t.id] || (t.isPlayer ? PL[t.id].b : null), mv.weak ? "weak" : "soft", now));
  }
  const near = !!t && dist(t.pos, u.pos) <= 9;
  if (mv.revive && b.party.some(function (s) { return !s.eid && s.downUntil - now > 3000; })) return true;
  if (mv.heal || mv.hot || mv.shield) {       // 回復は誰かが減っているときだけ
    if (api.getHealth(id) < (100 + b.passive.hp) * 0.8) return true;
    if (!mv.shield && b.party.some(function (x) { return x.eid && api.getHealth(x.eid) < x.stats.hp * 0.7; })) return true;
  }
  if (!near) return false;
  if (mv.cdr) return b.party.some(function (s) { return s.cdUntil - now > 3000; });
  if (mv.clean) return downOf(b, "weak", now) || downOf(b, "soft", now);
  return Object.keys(UP_NAMES).some(function (k) { return mv[k] && upOf(b, k, now) === 1 && !(k === "spd" && now < b.boostUntil); });
}

function useMove(u, b, t, now) {
  const s = b.party.find(function (x) { return x.eid === u.id; });
  if (!s || now < s.moveAt) return;
  const x = s.moves.find(function (y) { return now >= y.cdUntil && moveReady(u.owner, u, b, t, CFG.moves[y.key], now); });
  if (!x) return;
  const mv = CFG.moves[x.key];
  x.cdUntil = now + mv.cdMs * s.stats.cdMul;
  s.lastMove = mv.name;
  const c = makeCast(u.owner, u, s, mv.type === "support" ? null : t, mv, x, false);
  c.type = s.stats.type;
  setAi(u, "watching", c.t ? t.id : u.owner, now);      // 技の間は立ち止まって相手を見る
  castMove(c);
  u.actUntil = now + bodyMs(c);
  u.nextAtk = Math.max(u.nextAtk, u.actUntil);
  s.moveAt = now + Math.max(CFG.moveRule.gapMs, bodyMs(c) + 900);        // 技の直後は次の技まで間をあける
  tagUnit(u, mv.name);
}
// 体の動きにかかる時間
function bodyMs(c) {
  let ms = 0;
  for (const s of SCENE) if (s.c === c && s.run) ms = Math.max(ms, s.at + s.ms - c.begin);
  return ms + 50;
}

// ---------- 動きを見る (ロビーでの試し撃ち) ----------
// 本人にだけ見えるモブと的を出し、ダメージなしで1回動かす。p.demo がある間だけ続く
function startDemo(id, key) {
  const p = PL[id], mv = CFG.moves[key], m = selectedMob(p);
  if (!mv || p.demo) return;
  if (p.mode || p.show) return tell(id, "動きを見るのはロビーでできます。", COL.info);
  if (!m) return tell(id, "まずガチャでモブを仲間にしましょう (!gacha)", COL.info);
  const q = p.menu, back = q && { page: q.page, slot: q.slot, move: q.move, moveType: q.moveType, scroll: q.scroll, all: q.all };
  closeMenu(id);
  const pos = api.getPosition(id), f = chooseFacing(pos, api.getPlayerFacingInfo(id).dir), support = mv.type === "support";
  api.setCameraDirection(id, [f[0], -0.12, f[1]]);
  const spotAt = function (r) {
    const x = pos[0] + f[0] * 5.2 + f[1] * r, z = pos[2] + f[1] * 5.2 - f[0] * r;
    let y = Math.floor(pos[1] + 0.1);
    for (let i = 0; i < 4 && !api.getBlockSolidity(Math.floor(x), y - 1, Math.floor(z)); i++) y--;
    return [x, y, z];
  };
  const demo = p.demo = { until: api.now() + 9000, pos: pos, back: back };
  const half = mv.type === "phys" ? clamp(mv.rg / 2, 1.6, 2.7) : 2.7;      // 触れて戦う技は、実戦と同じ近さで見せる
  const at = spotAt(support ? 0 : -half), def = CFG.mobs[m.typeId];
  spawning = true;
  const e = safe("demoMob", function () { return api.attemptSpawnMob(def.type, at[0], at[1], at[2], { playSoundOnSpawn: false }); });
  spawning = false;
  if (e === null || e === undefined) {
    endDemo(id);
    return tell(id, "今はモブを出せません。少し待ってからもう一度試してください。", COL.info);
  }
  MODELS[e] = id;
  safe("demoLook", function () {
    api.setMobSetting(e, "metaInfo", MOB_MARK);
    hideModel(e, id);
    for (const k of ["hostilityRadius", "territoryRadius", "runAwayRadius"]) api.setMobSetting(e, k, 0);
    api.setMobAiState(e, "watching", { targetId: id }, { hold: true });
  });
  later(400, function () { if (MODELS[e] === id) hideModel(e, id); });      // 出した直後は設定が抜けることがある
  const target = support ? null : { id: null, pos: spotAt(half) };
  if (target) {
    safe("demoTarget", function () {
      for (const h of [0.45, 1.3]) {
        const block = makeMesh("demo:" + id, "BloxdBlock", { blockName: h < 1 ? "Hay Bale" : "Pumpkin", size: h < 1 ? 0.9 : 0.8 }, off(target.pos, 0, h, 0));
        if (block) onlyFor(block, id);
      }
    });
  }
  bigText(id, mv.name, 2200, CFG.gacha.rarities[mv.rarity].color);
  tell(id, mv.name + ": " + moveText(key).join(" / "), COL.info);
  later(900, function () {
    if (!PL[id] || PL[id].demo !== demo) return;
    const c = makeCast(id, { id: e, pos: at, kind: "demo" }, null, target, mv, { mul: 1 }, true);
    c.type = def.type;
    castMove(c);
    later(c.len + 700, function () { if (PL[id] && PL[id].demo === demo) endDemo(id, true); });
  });
}
function endDemo(id, reopen) {
  const p = PL[id], demo = p && p.demo;
  if (!demo) return;
  p.demo = null;
  removeGroup("demo:" + id);
  removeModel(id);
  if (reopen && demo.back && !p.mode && !p.show && !p.menu) openMenu(id, demo.back.page, demo.back);
}

// ---------- 必殺技の追加演出 ----------
// 技と同じ部品で見た目だけを足す。[属性, 形, 大きさや範囲]
const ULT_SCENES = {
  shockwave: [["earth", "quake", { r: 6, n: 3, self: true }], ["star", "nova", { r: 6, n: 2 }]],
  freeze: [["ice", "nova", { r: 6, n: 2 }], ["ice", "dome", { me: 1 }]],
  heal: [["heart", "petals", { me: 1 }], ["light", "light", { me: 1 }]],
  speed: [["wind", "streaks", { me: 1 }], ["thunder", "circle", { me: 1 }]],
  thunder: [["thunder", "field", { r: 2.5 }]],
  poison: [["poison", "pool", { r: 5 }], ["poison", "petals", { me: 1 }]],
  power: [["fire", "light", { me: 1 }], ["fire", "nova", { r: 2.5 }]],
};
function ultScene(id, s, aim) {
  const b = PL[id].b;
  for (const q of ULT_SCENES[s.mob.skillId]) {
    const mv = Object.assign({ el: q[0], shape: q[1], type: "support" }, q[2]);
    const c = makeCast(id, { id: id, pos: b.pos.slice() }, s, { id: null, pos: aim }, mv, { mul: 1 }, false);
    playShape(c, 0);
  }
}

// 出撃中 (決闘の待機所を含む) の右クリック
function battleAltAction(id, targetEId) {
  const p = PL[id];
  if (targetEId && FIX.duel[targetEId] && !p.b) return joinQueue(id, FIX.duel[targetEId]);
  const item = api.getHeldItem(id), name = item && item.name;
  const i = CFG.battleItems.skill.indexOf(name);
  if (i >= 0) return useSkill(id, i);
  if (name === CFG.battleItems.order) return giveOrder(id);
  if (name !== CFG.battleItems.back) return;
  // 決闘中の帰還は負けになるので、2回押して確定
  if (inFight(id) && api.now() > p.quitAt) {
    p.quitAt = api.now() + 3000;
    return tell(id, "試合中に戻ると敗北になります。よければ3秒以内にもう一度押してください。", COL.bad);
  }
  toLobby(id);
}

// ============================================================
// 17. バトルモード
// ============================================================
function placeAt(id, areaKey, local, lookAtCenter) {
  const pos = toWorld(areaKey, local), o = CFG.areas[areaKey].origin;
  api.setPosition(id, pos[0], pos[1], pos[2]);
  if (!lookAtCenter) return;
  const d = Math.hypot(o[0] - pos[0], o[2] - pos[2]) || 1;
  api.setCameraDirection(id, [(o[0] - pos[0]) / d, 0, (o[2] - pos[2]) / d]);
}

// ---------- 自由乱闘 (FFA) ----------
// ほかの出撃者から遠い3か所のどれか
function ffaSpawn(id, areaKey) {
  const spots = CFG.areas[areaKey].spawns.map(function (s) {
    const w = toWorld(areaKey, s);
    let near = 99;
    for (const q in PL) if (q !== id && PL[q].b && !PL[q].b.dead && PL[q].room === areaKey) near = Math.min(near, dist(PL[q].b.pos, w));
    return { local: s, near: near };
  }).sort(function (a, b) { return b.near - a.near; });
  return spots.length ? pick(spots.filter(function (s, i) { return i < 3 || s.near === spots[0].near; })).local : CFG.areas[areaKey].entry;
}

function bountyOf(streak) {
  return streak < CFG.ffa.bountyFrom ? 0 : Math.min(CFG.ffa.bountyMax, streak * CFG.ffa.bountyPerStreak);
}

function showBounty(id) {
  const bounty = bountyOf(PL[id].b ? PL[id].b.streak : 0);
  safe("bounty", function () {
    if (!api.playerIsInGame(id)) return;
    api.setTargetedPlayerSettingForEveryone(id, "nameTagInfo", bounty ? {
      backgroundColor: "rgba(110, 10, 10, 0.85)",
      content: [{ str: api.getEntityName(id), style: { color: COL.gold, fontSize: "18px" } }],
      subtitle: [{ str: "賞金首 " + PL[id].b.streak + "連勝 / 撃破で+" + bounty + "コイン", style: { color: COL.bad, fontSize: "14px" } }],
      border: { colour: "#ff3b3b", style: "glow" },
    } : null, true);
  });
}

function makeFfaMode(modeKey, count) {
  const R = CFG.ffa[modeKey];
  return {
    partySize: function () { return count; },
    onEnter: function (id) {
      const room = PL[id].room;
      placeAt(id, room, ffaSpawn(id, room), true);
      startBattle(id, count);
      bigText(id, CFG.modes[modeKey].name + " ルーム" + CFG.areas[room].room, 1500);
      tell(id, "2番" + (count === 2 ? "・3番" : "") + "スロットの右クリックで相棒の必殺技、9番スロットでロビーへ戻ります。", COL.info);
    },
    onLeave: function (id) {
      if (PL[id].b) PL[id].b.streak = 0;
      showBounty(id);
    },
    onRespawn: function (id) { return toWorld(PL[id].room, ffaSpawn(id, PL[id].room)); },
    allowDamage: function (a, v) {
      const x = PL[a].b, y = PL[v].b;
      return !!(x && y && !x.dead && !y.dead && api.now() >= y.safeUntil);
    },
    onDeath: function (id, killer) {
      const p = PL[id], bounty = bountyOf(p.b.streak), name = api.getEntityName(id);
      p.d.deaths++;
      p.b.streak = 0;
      markDirty(id);
      showBounty(id);
      if (!killer) return tell(id, CFG.battle.respawnSecs + "秒後に復活します。", COL.info);
      const k = PL[killer], killerName = api.getEntityName(killer);
      tell(id, killerName + " に倒されました。" + CFG.battle.respawnSecs + "秒後に復活します。", COL.bad);
      k.d.kills++;
      countKill(killer);
      k.b.streak++;
      giveReward(killer, { coins: R.coins + bounty, gems: R.gems, xp: R.xp }, name + " を撃破" + (bounty ? " (賞金首ボーナス " + bounty + "込み)" : ""));
      bigText(killer, k.b.streak + "連勝", 900);
      showBounty(killer);
      if (bounty) api.broadcastMessage(killerName + " が賞金首 " + name + " を討ち取りました。", { color: COL.gold });
      if (k.b.streak === CFG.ffa.bountyFrom || (k.b.streak > CFG.ffa.bountyFrom && k.b.streak % 5 === 0)) {
        api.broadcastMessage(killerName + " が" + k.b.streak + "連勝で賞金首になっています。撃破で+" + bountyOf(k.b.streak) + "コイン", { color: COL.bad });
      }
      updateRank(killer);
    },
    hud: function (id) {
      const n = PL[id].b.streak, bounty = bountyOf(n);
      return [["連勝 " + n + (bounty ? "  賞金首 " + bounty + "コイン" : ""), bounty ? COL.bad : COL.white]];
    },
  };
}
registerMode("ffa1", makeFfaMode("ffa1", 1));
registerMode("ffa2", makeFfaMode("ffa2", 2));

// ---------- 1vs1 ----------
// phase: "count" (待機所で秒読み) -> "fight" -> "end" (結果表示)。at = そのphaseが終わる時刻
// 部屋の数だけ同時に進む。matches の要素 = { ids, count, room, phase, at, shown }
const DUEL = { queues: { 1: [], 2: [] }, matches: [] };

function matchOf(id) { return DUEL.matches.find(function (m) { return m.ids.indexOf(id) >= 0; }) || null; }
function inFight(id) {
  const m = matchOf(id);
  return !!m && m.phase === "fight";
}
function rivalOf(id) {
  const m = matchOf(id);
  return m.ids[m.ids[0] === id ? 1 : 0];
}
function endMatch(m) { DUEL.matches = DUEL.matches.filter(function (x) { return x !== m; }); }

function leaveQueue(id) {
  for (const n of [1, 2]) DUEL.queues[n] = DUEL.queues[n].filter(function (q) { return q !== id; });
  if (PL[id]) PL[id].queue = 0;
}

function joinQueue(id, n) {
  const p = PL[id];
  if (matchOf(id)) return;
  if (!getParty(id, n).length) return tell(id, n + "体用のパーティに相棒がいません。!menu で編成してください。", COL.bad);
  if (p.queue === n) return tell(id, n + "体戦の対戦相手を待っています。", COL.info);
  leaveQueue(id);
  p.queue = n;
  DUEL.queues[n].push(id);
  sound(id, "uiClick");
  tell(id, n + "体戦の待機列に入りました (" + DUEL.queues[n].length + "人目)。", COL.ok);
  if (api.now() > p.callUntil && DUEL.queues[n].length === 1) {
    p.callUntil = api.now() + 30000;
    api.broadcastMessage(api.getEntityName(id) + " が1vs1 (" + n + "体戦) の対戦相手を募集中です。!duel " + n + " で参加", { color: COL.info });
  }
  updateHud(id);
}

function duelMatchmake() {
  for (const n of [2, 1]) {
    const q = DUEL.queues[n] = DUEL.queues[n].filter(function (id) { return PL[id] && PL[id].mode === "duel" && getParty(id, n).length; });
    while (q.length >= 2) {
      const room = builtRooms("duel").find(function (k) { return !DUEL.matches.some(function (m) { return m.room === k; }); });
      if (!room) return;               // 全部屋が試合中。空くまで待機列のまま
      const ids = q.splice(0, 2);
      ids.forEach(leaveQueue);
      DUEL.matches.push({ ids: ids, count: n, room: room, phase: "count", at: api.now() + CFG.duel.countMs, shown: 0 });
      for (const id of ids) {
        closeMenu(id);
        tell(id, "対戦相手が決まりました: " + api.getEntityName(rivalOf(id)) + " (ルーム" + CFG.areas[room].room + ")", COL.gold);
      }
    }
  }
}

function duelFight(m) {
  m.phase = "fight";
  m.at = api.now() + CFG.duel.limitMs;
  m.ids.forEach(function (id, i) {
    PL[id].room = m.room;
    placeAt(id, m.room, CFG.areas.duel[i ? "blue" : "red"], true);
    startBattle(id, m.count);
    PL[id].b.safeUntil = 0;
    bigText(id, "FIGHT!", 1000, COL.bad);
    sound(id, "game_start_countdown_final");
  });
}

// winner = null で引き分け
function duelFinish(m, winner, reason) {
  const D = CFG.duel;
  if (!m || m.phase !== "fight") return;
  m.phase = "end";
  m.at = api.now() + D.resultMs;
  for (const id of m.ids) {
    const p = PL[id];
    if (!p) continue;
    if (!winner) {
      giveReward(id, { coins: D.lose.coins, gems: 0, xp: D.lose.xp }, "引き分け (" + reason + ")");
      bigText(id, "DRAW", 2500, COL.white);
      continue;
    }
    const won = id === winner, r = won ? D.win : D.lose, before = p.d.rating;
    p.d.rating = Math.max(D.minRating, before + r.rating);
    if (won) p.d.wins++;
    if (p.b) p.b.gain.note = won ? "勝利" : "敗北";
    giveReward(id, r, (won ? "勝利" : "敗北") + " (" + reason + ") レート " + before + " → " + p.d.rating);
    bigText(id, won ? "WIN" : "LOSE", 2500, won ? COL.gold : COL.bad);
    sound(id, won ? "crowdCheer" : "bass");
    markDirty(id);
    updateRank(id);
  }
}

function duelTimeUp(m) {
  const frac = m.ids.map(function (id) {
    return safe("duelHp", function () { return api.getHealth(id) / (100 + PL[id].b.passive.hp); }) || 0;
  });
  const diff = frac[0] - frac[1];
  duelFinish(m, Math.abs(diff) < 0.01 ? null : m.ids[diff > 0 ? 0 : 1], "時間切れ・残りHP判定");
}

function duelTick() {
  duelMatchmake();
  for (const m of DUEL.matches.slice()) safe("duelStep", function () { duelStep(m, api.now()); });
}

function duelStep(m, now) {
  if (m.phase === "count") {
    const left = Math.ceil((m.at - now) / 1000);
    if (left <= 0) return duelFight(m);
    if (left === m.shown) return;
    m.shown = left;
    for (const id of m.ids) {
      bigText(id, String(left), 900);
      sound(id, "game_start_countdown_0" + clamp(4 - left, 1, 3));
    }
    return;
  }
  if (now < m.at) return;
  if (m.phase === "fight") return duelTimeUp(m);
  endMatch(m);
  for (const id of m.ids) if (PL[id] && PL[id].mode === "duel") safe("duelBack", function () { toLobby(id); });
}

registerMode("duel", {
  partySize: function (id, opt) { return opt || (getParty(id, 1).length ? 1 : 2); },
  onEnter: function (id, opt) {
    const deck = CFG.areas.duel.wait;
    const at = toWorld("duel", deck[DUEL.queues[1].length + DUEL.queues[2].length & 1]);
    api.setPosition(id, at[0], at[1], at[2]);
    api.setCameraDirection(id, [0, 0, -1]);
    givePlayerGear(id);
    if (opt) return joinQueue(id, opt);
    bigText(id, "1vs1 待機所", 1500);
    tell(id, "正面の板をクリックするか、!duel 1 (1体戦) / !duel 2 (2体戦) で対戦相手を探します。", COL.info);
  },
  onLeave: function (id) {
    leaveQueue(id);
    const m = matchOf(id);
    if (!m) return;
    const rival = rivalOf(id);
    if (m.phase === "count") {
      endMatch(m);
      if (!PL[rival]) return;
      tell(rival, "相手が抜けたため、もう一度待機列に入ります。", COL.info);
      joinQueue(rival, m.count);
    } else {
      duelFinish(m, rival, "相手の棄権");   // "end" のときは何もしない
    }
  },
  onTick: duelTick,
  allowDamage: function (a, v) { return inFight(a) && inFight(v); },
  onDeath: function (id) {
    if (!inFight(id)) return;
    const m = matchOf(id), winner = rivalOf(id);
    PL[id].d.deaths++;
    if (PL[winner]) {
      PL[winner].d.kills++;
      countKill(winner);
    }
    duelFinish(m, winner, "撃破");
  },
  onRevive: function (id) { toLobby(id); },
  hud: function (id) {
    const m = matchOf(id), p = PL[id];
    if (m) {
      const foe = PL[rivalOf(id)];
      if (m.phase === "count") return [["まもなく試合開始", COL.gold]];
      if (m.phase === "end") return [["試合終了", COL.gold]];
      const lines = [["残り " + Math.max(0, Math.ceil((m.at - api.now()) / 1000)) + "秒", COL.gold]];
      if (foe && foe.b) lines.push(["相手 " + api.getEntityName(rivalOf(id)) + "  HP " + Math.max(0, Math.ceil(api.getHealth(rivalOf(id)))), COL.bad]);
      return lines;
    }
    return [[p.queue ? p.queue + "体戦の相手を待っています" : "1体戦 / 2体戦を選んでください", COL.gold]];
  },
});

// ---------- ソロ稼ぎ ----------
// p.solo = { wave, list: [出現待ち], at, phase: "rest" / "fight", coins, gems }
function soloSpawnPos(room, from, minDist) {
  const spots = CFG.areas[room].mobSpawns.map(function (s) { return toWorld(room, s); });
  const far = spots.filter(function (w) { return dist(w, from) >= minDist; });
  if (minDist < 6) return spots.sort(function (a, b) { return dist(a, from) - dist(b, from); })[0];   // 迷子の敵は近くへ
  return pick(far.length ? far : spots);
}

function soloWaveList(wave) {
  const S = CFG.solo, pool = S.foes.filter(function (f) { return f.from <= wave; }).slice(-4), list = [];
  if (wave % S.bossEvery === 0) list.push(Object.assign({ boss: true }, S.bosses[(wave / S.bossEvery - 1) % S.bosses.length], S.boss));
  const n = Math.min(10, 2 + Math.ceil(wave * 0.7)) - (list.length ? 2 : 0);
  for (let i = 0; i < n; i++) list.push(pick(pool));
  return list;
}

function soloReward(wave, boss) {
  return boss ? { coins: 60 + wave * 8, gems: 10, xp: 40 + wave * 3 } : { coins: 4 + Math.floor(wave * 0.6), gems: Math.random() < CFG.solo.dropGemRate ? 1 : 0, xp: 5 + wave };
}
function soloClearReward(wave) { return { coins: 15 + wave * 5, gems: 2 + Math.floor(wave / 2), xp: 10 + wave * 2 }; }

function addSoloReward(id, r, label) {
  const s = PL[id].solo;
  s.coins += r.coins;
  s.gems += r.gems;
  giveReward(id, r, label);
}

function soloKill(id, u) {
  const p = PL[id];
  if (!p.solo) return;
  countKill(id);
  const r = soloReward(p.solo.wave, u.boss);
  burst([u.pos[0], u.pos[1] + 0.8, u.pos[2]], r.gems ? [150, 220, 255] : [255, 215, 90], u.boss ? 60 : 16, 0.3, "glint");
  addSoloReward(id, r, u.boss ? "ボス " + u.name + " を撃破" : null);
  if (u.boss) return;
  sound(id, "exp_collect");
  safe("fly", function () {
    api.sendFlyingMiddleMessage(id, [{ str: "+" + r.coins + "コイン" + (r.gems ? " +" + r.gems + "石" : ""), style: { color: COL.gold } }], dist(u.pos, p.b.pos));
  });
}

function spawnFoe(id, f) {
  const S = CFG.solo, p = PL[id], w = p.solo.wave;
  const pos = soloSpawnPos(p.room, p.b.pos, 7);
  const u = spawnUnit(f.type, pos, {
    kind: "foe", owner: id, name: f.name, boss: !!f.boss, takenMul: 1, speed: f.spd, slamAt: api.now() + 5000,
    hp: Math.round(f.hp * (1 + S.hpPerWave * (w - 1))), atk: f.atk * (1 + S.atkPerWave * (w - 1)),
  }, null, (f.boss ? "BOSS " : "") + f.name + " (Wave " + w + ")", f.boss ? COL.gold : COL.bad);
  if (!u) return false;
  safe("foeLook", function () {
    // ほかの人のソロの敵は薄く見せる
    api.setTargetedPlayerSettingForEveryone(u.id, "opacity", 0.35, true);
    api.setOtherEntitySetting(id, u.id, "opacity", 1);
    if (f.boss) {
      api.setLifeformScale(u.id, f.scale);
      u.reach += f.scale;
    }
  });
  burst([pos[0], pos[1] + 0.8, pos[2]], [190, 60, 60], f.boss ? 60 : 14, 0.35);
  return true;
}

// ボスの範囲攻撃。0.9秒前に足元が光るので離れれば避けられる
function bossSlam(u, now) {
  const C = CFG.solo.boss;
  u.slamAt = now + C.slamMs;
  u.nextAtk = now + 1500;
  burst([u.pos[0], u.pos[1] + 0.2, u.pos[2]], [255, 70, 40], 60, 0.5, "generic_2", C.slamRadius * 0.7);
  soundAt(u.pos, "lowDrum1");
  later(900, function () {
    const b = PL[u.owner] && PL[u.owner].b;
    if (!UNITS[u.id] || !b || b.dead) return;
    burst([u.pos[0], u.pos[1] + 0.4, u.pos[2]], [255, 170, 60], 80, 0.6, "generic_2", C.slamRadius * 0.7);
    soundAt(u.pos, "cannonFire2");
    if (dist(api.getPosition(u.owner), u.pos) > C.slamRadius) return;
    strike(u, { id: u.owner, pos: b.pos, isPlayer: true }, u.atk * 1.6);
  });
}

function soloStep(id, now) {
  const p = PL[id], s = p.solo, S = CFG.solo;
  if (s.phase === "rest") {
    if (now < s.at) return;
    s.phase = "fight";
    s.wave++;
    s.list = soloWaveList(s.wave);
    bigText(id, "Wave " + s.wave + (s.list[0].boss ? "  BOSS" : ""), 1500, s.list[0].boss ? COL.bad : COL.gold);
    sound(id, s.list[0].boss ? "ominousBellHit" : "trumpetNote1");
    return;
  }
  let alive = 0;
  for (const k in UNITS) if (UNITS[k].owner === id && UNITS[k].kind === "foe") alive++;
  if (s.list.length) {
    if (alive >= S.maxAlive || now < s.at) return;
    s.at = now + S.spawnMs;
    if (Object.keys(UNITS).length < CFG.battle.maxUnits && spawnFoe(id, s.list[0])) s.list.shift();
    return;
  }
  if (alive) return;
  s.phase = "rest";
  s.at = now + S.restMs;
  p.d.bestWave = Math.max(p.d.bestWave, s.wave);
  p.b.gain.note = "Wave " + s.wave + " クリア";
  addSoloReward(id, soloClearReward(s.wave), "Wave " + s.wave + " クリア");
  heal(id, 40);
  for (const x of p.b.party) if (x.eid) heal(x.eid, x.stats.hp * 0.4);
}

function soloResult(id) {
  const p = PL[id], s = p.solo;
  if (!s) return;
  p.solo = null;
  removeUnitsOf(id, "foe");
  if (s.wave) tell(id, "ソロ結果: Wave " + s.wave + " / 獲得 " + s.coins + "コイン, " + s.gems + "ガチャ石 (最高クリア Wave " + p.d.bestWave + ")", COL.gold);
}

registerMode("solo", {
  // 指定がなければ2体用が2体そろっているときは2体、それ以外は1体
  partySize: function (id, opt) {
    return opt || (getParty(id, 2).length === 2 || !getParty(id, 1).length ? 2 : 1);
  },
  onEnter: function (id, opt) {
    placeAt(id, PL[id].room, CFG.areas.solo.entry);
    startBattle(id, this.partySize(id, opt));
    PL[id].solo = { wave: 0, list: [], at: api.now() + CFG.solo.restMs, phase: "rest", coins: 0, gems: 0 };
    tell(id, "ここはあなた専用の部屋です。敵モブを全滅させると次のWaveへ進みます。5Waveごとにボスが出現します。", COL.info);
  },
  onLeave: soloResult,
  onTick: function () {
    if (tickCount % 5) return;
    const now = api.now();
    for (const id of Object.keys(PL)) {
      if (PL[id].solo && PL[id].b && !PL[id].b.dead) safe("soloStep", function () { soloStep(id, now); });
    }
  },
  allowDamage: function () { return false; },
  onDeath: soloResult,
  onRevive: function (id) {
    toLobby(id);
    tell(id, "!play solo でもう一度挑戦できます。", COL.info);
  },
  hud: function (id) {
    const s = PL[id].solo;
    if (!s) return [];
    let alive = 0;
    for (const k in UNITS) if (UNITS[k].owner === id && UNITS[k].kind === "foe") alive++;
    return [
      ["Wave " + (s.phase === "rest" ? s.wave + 1 + " まで " + Math.max(0, Math.ceil((s.at - api.now()) / 1000)) + "秒" : s.wave + "  残り" + (alive + s.list.length) + "体"), COL.gold],
      ["今回の獲得 " + s.coins + "コイン / " + s.gems + "石", COL.white],
    ];
  },
});

// ============================================================
// 18. ランキングとトップランカー展示台
// ============================================================
// ロビーDBに { i: DB ID, n: 名前, r: レート, k: キル, c: 見た目 } を上位20名まで保存する
let RANK = null;
const COSMETIC_PARTS = ["skin", "hat", "head", "eyebrows", "eyes", "back", "body", "legs", "shoes", "hands"];

// 読み込みに失敗したら null (空の表で上書きしない)
function getRank() {
  if (RANK) return RANK;
  return safe("rankLoad", function () {
    const raw = api.getLobbyDbValue(CFG.save.rankKey);
    let list = [];
    try {
      list = raw ? JSON.parse(raw) : [];
    } catch (e) {
      api.log("[MPP] broken ranking: " + e);
    }
    RANK = (Array.isArray(list) ? list : []).filter(function (e) {
      return e && typeof e.i === "string" && typeof e.n === "string" && typeof e.r === "number" && typeof e.k === "number";
    });
    return RANK;
  }) || null;
}

function readCosmetics(id) {
  const c = {};
  for (const part of COSMETIC_PARTS) {
    const name = safe("cosmetic", function () { return api.getPlayerCosmetic(id, part); });
    if (typeof name === "string" && name && !/_none$/.test(name)) c[part] = name;
  }
  return c;
}

function updateRank(id) {
  const p = PL[id], list = getRank();
  if (!p || !p.canSave || !list) return;      // 読み込みに失敗した人の仮データは載せない
  const d = p.d;
  if (!d.kills && !d.wins && d.rating === CFG.start.rating) return;
  const dbId = api.getPlayerDbId(id);
  const next = list.filter(function (e) { return e.i !== dbId; });
  next.push({ i: dbId, n: api.getEntityName(id), r: d.rating, k: d.kills, c: readCosmetics(id) });
  next.sort(function (a, b) { return b.r - a.r || b.k - a.k; });
  next.splice(20);
  const changed = JSON.stringify(next) !== JSON.stringify(list);
  RANK = next;
  if (!changed) return;
  safe("rankSave", function () { api.setLobbyDbValue(CFG.save.rankKey, JSON.stringify(next)); });
  refreshPodium();
}

// 内容が変わった順位だけ、古いメッシュを消してから作り直す
function refreshPodium() {
  const list = getRank();
  if (!FIX.ready || !list) return;
  CFG.areas.lobby.podium.forEach(function (local, i) {
    const e = list[i], sig = e ? JSON.stringify(e) : "";
    if (FIX.rankSig[i] === sig) return;
    FIX.rankSig[i] = sig;
    const group = "podium:" + (i + 1), color = CFG.podiumColors[i];
    removeGroup(group);
    if (FIX.podium[i]) setLabelAll(FIX.podium[i], (i + 1) + "位", e ? "トップランカー" : "挑戦者を募集中", color.css);
    if (!e) return;
    const at = toWorld("lobby", local);
    const person = function (textures) {
      return safe("ranker", function () { return makeMesh(group, "Person", { size: 1, pose: "standing", textures: textures }, at); }) || null;
    };
    const id = (e.c && Object.keys(e.c).length ? person(e.c) : null) || person({ head: ["general", "monster_hunter_lorenzo", "farmer"][i] });
    if (id) {
      api.setTargetedPlayerSettingForEveryone(id, "lockHeadToBody", true, true);
      api.setTargetedPlayerSettingForEveryone(id, "canAttack", false, true);
      api.setEntityRotation(id, 0, -Math.PI / 2, 0);     // 西 (ロビー中央) を向く
      setLabelAll(id, (i + 1) + "位: " + e.n + " (Rate: " + e.r + " / Kills: " + e.k + ")", null, color.css);
    }
    // 王冠: 輪と3本の突起
    [[0, 0, 0.5, 0.14], [-0.18, 0.15, 0.12, 0.2], [0, 0.19, 0.12, 0.28], [0.18, 0.15, 0.12, 0.2]].forEach(function (c) {
      makeMesh(group, "Box", { width: c[2], height: c[3], depth: c[2], diffuseColor: color.rgb, emissiveColor: color.rgb.map(function (v) { return v * 0.35; }) },
        [at[0], at[1] + 1.95 + c[1], at[2] + c[0]]);
    });
  });
  rememberMeshes();
}

// ============================================================
// 19. コールバック
// ============================================================
function setupPlayer(id, joined) {
  const p = loadPlayer(id);
  const admin = isAdmin(id);
  safe("options", function () {
    api.setClientOptions(id, {
      canChange: admin, canCraft: false, maxAuraLevel: CFG.table.maxAuraLevel, fallDamage: false, showProgressBar: false,
      autoRespawn: true, secsToRespawn: CFG.battle.respawnSecs, isReceivingDamageCooldownGlobal: false,
      lobbyLeaderboardInfo: BOARD_COLUMNS,
    });
    // 攻撃の可否は onPlayerDamagingOtherPlayer で決めるので、狙うこと自体は常に許可しておく
    api.setTargetedPlayerSettingForEveryone(id, "canAttack", true, true);
  });
  tint(id);                  // 演出の途中でコードが保存し直された場合の戻し忘れ対策
  setAura(id);
  safe("gear", function () { givePlayerGear(id); });
  refreshShop(id);
  if (joined) {
    if (getBuilt().lobby) safe("spawn", function () { toLobby(id); });
    tell(id, "MOB PARTNER PVP へようこそ。棒のクリックか !menu で育成メニュー、!help で操作一覧。", COL.gold);
  }
  if (admin) later(1500, function () { autoBuild(id); });
  p.area = safe("area", function () { return areaAt(api.getPosition(id)); }) || null;
  // コードを保存し直すと戦闘状態が消えるため、戦闘場に残っている人はロビーへ戻す
  if (!joined && p.area && p.area !== "lobby" && !BUILD && getBuilt().lobby) safe("recover", function () { toLobby(id); });
  safe("rank", function () { updateRank(id); });
  updateHud(id);
  updateBoard(id);
}

// API が止まっていて準備できなかった人は、secondTick でやり直す
const JOINING = {};
function trySetup(id, joined) {
  if (joined) JOINING[id] = true;
  if (!apiReady()) return;
  safe("join", function () { setupPlayer(id, !!JOINING[id]); });
  if (apiWait > 0) delete PL[id];
  else delete JOINING[id];
}
onPlayerJoin = (id) => { trySetup(id, true); };

onPlayerLeave = (id) => {
  delete JOINING[id];
  if (!PL[id] || !apiReady()) return;    // 止まっている間に抜けた人は secondTick が片付ける
  leaveMode(id, true);
  endDemo(id);
  PL[id].show = null;
  removeGroup("capsule:" + id);
  savePlayer(id);
  closeMenu(id);
  delete PL[id];
};

function secondTick() {
  const now = api.now();
  // World Code を保存し直した直後は onPlayerJoin が来ないことがあるので、ここでも拾う
  for (const id of api.getPlayerIds()) if (!PL[id]) trySetup(id, false);
  for (const id of Object.keys(PL)) {
    safe("second", function () {
      const p = PL[id];
      if (!api.playerIsInGame(id)) return onPlayerLeave(id);   // 退出処理の取りこぼし対策
      if (p.dirtyAt && now - p.dirtyAt >= CFG.save.debounceMs) savePlayer(id);
      const pos = api.getPosition(id);
      p.area = areaAt(pos);
      const floorY = CFG.areas.lobby.origin[1];
      if (!p.area && getBuilt().lobby && (p.mode || !isAdmin(id)) && pos[1] < floorY - CFG.voidDepth) toLobby(id);
      // 飛行やワープで戦闘場の外に出たままなら帰還させる (相棒を置き去りにしない)
      p.outSecs = p.b && !p.b.dead && p.area !== p.room ? p.outSecs + 1 : 0;
      if (p.outSecs >= 4) toLobby(id);
      if (p.menu) {
        const a = p.menu.anchor;
        if (Math.hypot(pos[0] - a[0], pos[1] - a[1], pos[2] - a[2]) > CFG.menu.closeDist) closeMenu(id);
        else if (p.menu.ready) renderModel(id, p.menu, selectedMob(p));
      }
      if (p.demo && now > p.demo.until) endDemo(id, true);
      safe("table", function () { syncTable(id); });
      updateHud(id);
      updateBoard(id);
    });
  }
  sweepMeshes();
  safe("fixtures", tryCreateFixtures);
  if (tickCount % 100 === 0) {
    rememberMeshes();
    safe("strayMobs", removeStrayMobs);
  }
  if (tickCount % 1200 === 0) for (const id of Object.keys(PL)) safe("rank", function () { updateRank(id); });
}

tick = (ms) => {
  if (apiWait > 0) {
    apiWait--;
    missedLeave = true;
    return;
  }
  if (!apiReady()) return;
  try {
    if (missedLeave) for (const id of Object.keys(PL)) if (!api.playerIsInGame(id)) onPlayerLeave(id);
    missedLeave = false;
    runTick(ms);
  } catch (e) {
    if (!noteApiLimit(e)) throw e;
  }
};

function runTick(ms) {
  tickCount++;
  const now = api.now();
  if (tickCount === 1) {      // 起動直後: 前回の残りを片付ける
    removeOldMeshes();
    safe("strayMobs", removeStrayMobs);
  }
  // 処理が止まって複数たまったときも、予定の早い順に実行する
  const due = [];
  for (let i = TIMERS.length - 1; i >= 0; i--) if (TIMERS[i].at <= now) due.unshift(TIMERS.splice(i, 1)[0]);
  due.sort(function (a, b) { return a.at - b.at; });
  for (const t of due) {
    if (apiWait > 0) TIMERS.push(t);
    else safe("timer", t.fn);
  }
  if (BUILD) safe("build", buildTick);
  safe("showTick", showTick);
  for (const id in PL) if (PL[id].menu && PL[id].menu.jobs.length) runMenuJobs(id);
  for (const k in MODE_HANDLERS) {
    if (MODE_HANDLERS[k].onTick) safe("mode " + k, function () { MODE_HANDLERS[k].onTick(ms); });
  }
  if (tickCount % CFG.battle.aiEveryTicks === 0) safe("battle", battleTick);
  sceneTick();
  if (tickCount % 10 === 0) for (const id in PL) if (PL[id].b) updateHud(id);
  if (tickCount % 20 === 0) safe("secondTick", secondTick);
}

onPlayerChat = (id, message) => {
  if (safe("chat", function () { return handleChat(id, message); })) return false;
};

// メニューのボタンのうち、視線が当たっているもの。なければ -1
function aimedButton(id, menu) {
  const C = CFG.menu, f = menu.f, pos = api.getPosition(id), dir = api.getPlayerFacingInfo(id).dir;
  const dx = pos[0] - menu.anchor[0], dz = pos[2] - menu.anchor[2], ahead = dir[0] * f[0] + dir[2] * f[1];
  if (ahead < 0.2) return -1;
  const k = (C.dist - 0.12 - (dx * f[0] + dz * f[1])) / ahead;
  const r = (dx + dir[0] * k) * f[1] - (dz + dir[2] * k) * f[0];
  const u = pos[1] + 1.6 + dir[1] * k - menu.anchor[1] - C.centerY;
  const count = currentPage(PL[id]).items.length, rows = buttonRows(count);
  for (let i = 0; i < 10; i++) {
    const at = buttonSpot(i, rows);
    if ((i < count || i === 9) && Math.abs(r - at.r) <= BTN.w / 2 && Math.abs(u - at.u) <= at.h / 2) return i;
  }
  return -1;
}

// ロビーなどでの操作。左右どちらのクリックでも同じ動きをする
// スマホのタップは両方のコールバックに届くので、別の側から続けて来た分は捨てる
function useAt(id, side, x, y, z, block, targetEId) {
  const p = PL[id], now = api.now();
  if (p.useSide !== side && now - p.useAt < 500) return;
  p.useSide = side;
  p.useAt = now;
  if (p.menu && p.menu.ready) {
    let i = targetEId ? p.menu.ui.buttons.indexOf(targetEId) : -1;
    if (i < 0) i = aimedButton(id, p.menu);
    if (i >= 0) return pressMenu(id, i === 9 ? 0 : i + 1);
  }
  if (p.mode) {
    if (side === "alt" || (!p.b && targetEId && FIX.duel[targetEId])) battleAltAction(id, targetEId);
    return;
  }
  if (!targetEId && /Enchanting Table$/.test(block)) return;      // 棒を持ったまま台を開いてもメニューを出さない
  const machine = targetEId ? FIX.gacha[targetEId] : FIX.ready ? gachaAt(x, y, z) : null;
  if (machine) {
    const ten = machine === "ten" || (machine === "event" && api.isPlayerCrouching(id));
    return doGacha(id, machine === "event" || machine === "move" ? machine : "normal", ten ? 10 : 1, "coins");
  }
  if (targetEId && targetEId === FIX.npcGear) return openShopAt(id, "mpp_gear");
  if (targetEId && targetEId === FIX.npcEnchant) return openShopAt(id, "mpp_enchant");
  if (targetEId && FIX.gates[targetEId]) return useGate(id, FIX.gates[targetEId]);
  const wall = FIX.ready && !targetEId ? gateWallAt(x, y, z) : null;
  if (wall) return useGate(id, wall.mode);
  const item = api.getHeldItem(id);
  if (!item || item.name !== CFG.menuItem) return;
  if (!p.menu) return openMenu(id);
  // ボタンの隙間を押しただけで閉じないよう、パネルの方を向いている間は無視する
  const dir = api.getPlayerFacingInfo(id).dir;
  if (dir[0] * p.menu.f[0] + dir[2] * p.menu.f[1] < 0.5) closeMenu(id);
}

onPlayerAltAction = guarded(undefined, (id, x, y, z, block, targetEId) => {
  const p = PL[id];
  if (!p) return;
  // 押しっぱなしは 50〜150ms ごとに届くため、連続した入力は最初の1回だけ通す
  const now = api.now(), held = now - p.lastAlt < 220;
  p.lastAlt = now;
  if (!held) safe("alt", function () { useAt(id, "alt", x, y, z, block, targetEId); });
});

onPlayerClick = guarded(undefined, (id, wasAltClick, x, y, z, block, targetEId) => {
  if (!PL[id] || wasAltClick || PL[id].b) return;     // 右クリックは上で処理する。出撃中の左クリックは攻撃
  safe("click", function () { useAt(id, "main", x, y, z, block, targetEId); });
});

onPlayerBoughtShopItem = (id, category, key) => {
  if (PL[id]) safe("shopBuy", function () { handleShopBuy(id, category, key); });
};

onBlockStandStart = guarded(undefined, (id, x, y, z) => {
  const p = PL[id];
  if (!p || p.mode || (BUILD && BUILD.by === id)) return;
  const gate = gateAt(x, y, z);
  if (gate) safe("gate", function () { useGate(id, gate.mode); });
});

function mayHurt(attacker, victim) {
  const h = playerMode(attacker);
  return !!(h && h.allowDamage && attacker !== victim && PL[victim] && PL[victim].mode === PL[attacker].mode && PL[victim].room === PL[attacker].room &&
    safe("allowDamage", function () { return h.allowDamage(attacker, victim); }));
}

onPlayerDamagingOtherPlayer = guarded("preventDamage", (attacker, victim) => {
  if (!mayHurt(attacker, victim)) return "preventDamage";
  noteHit(victim, attacker, attacker);
  if (PL[attacker].b) {
    PL[attacker].b.safeUntil = 0;      // 攻撃したら出現直後の保護は終わり
    setFocus(attacker, victim);
  }
});

onPlayerDamagingMob = guarded("preventDamage", (id, mobId, damage) => {
  if (MODELS[mobId]) return "preventDamage";
  const u = UNITS[mobId];
  if (!u) return;
  if (u.kind === "foe" ? u.owner !== id : !mayHurt(id, u.owner)) return "preventDamage";
  u.hurtAt = api.now();
  setFocus(id, mobId);
  if (u.kind === "foe") return;
  setFocus(u.owner, id);
  return Math.max(1, Math.round(damage * takenOf(u)));
});

// 召喚モブの攻撃は strike() だけが行う。本家AIの攻撃は二重になるので止める
onMobDamagingPlayer = (mobId) => {
  if (MODELS[mobId] || (UNITS[mobId] && !striking)) return "preventDamage";
};

onMobDamagingOtherMob = guarded("preventDamage", (attacker, victim, damage) => {
  if (MODELS[attacker] || MODELS[victim]) return "preventDamage";
  const v = UNITS[victim];
  if (!v && !UNITS[attacker]) return;
  if (!striking || !v) return "preventDamage";
  v.hurtAt = api.now();
  if (v.kind === "ally") return Math.max(1, Math.round(damage * takenOf(v)));
});

onPlayerKilledMob = (id, mobId) => {
  if (!UNITS[mobId]) return;
  safe("unitLost", function () { unitLost(mobId); });
  return "preventDrop";
};
onMobKilledOtherMob = (attacker, mobId) => {
  if (!UNITS[mobId]) return;
  safe("unitLost", function () { unitLost(mobId); });
  return "preventDrop";
};
onMobDespawned = (mobId) => {
  delete MODELS[mobId];
  if (UNITS[mobId]) safe("unitLost", function () { unitLost(mobId); });
};
onWorldAttemptDespawnMob = (mobId) => { if (UNITS[mobId] || MODELS[mobId]) return "preventDespawn"; };
// 自然湧きのモブが戦闘場に混ざらないようにする
onWorldAttemptSpawnMob = (type, x, y, z) => { if (!spawning && areaAt([x, y, z])) return "preventSpawn"; };

onRespawnRequest = (id) => {
  const h = playerMode(id);
  later(300, function () { if (PL[id]) givePlayerGear(id); });
  const pos = h && h.onRespawn ? safe("onRespawn", function () { return h.onRespawn(id); }) : null;
  if (pos) return pos;
  if (getBuilt().lobby) return toWorld("lobby", CFG.areas.lobby.spawn);
};

onPlayerDropItem = () => "preventDrop";
onPlayerKilledOtherPlayer = (killer, id) => {
  safe("playerDown", function () { playerDown(id, killer); });
  return "keepInventory";
};
onMobKilledPlayer = (mobId, id) => {
  const u = UNITS[mobId];
  safe("playerDown", function () { playerDown(id, u && u.kind === "ally" ? u.owner : null); });
  return "keepInventory";
};
doPeriodicSave = () => { saveAll(); };
onClose = () => {
  saveAll();
  for (const id of Object.keys(UNITS)) removeUnit(id);
  for (const id of Object.keys(MESH)) removeMesh(id);
};

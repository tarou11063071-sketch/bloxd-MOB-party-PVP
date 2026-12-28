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
  // base は Lv1 / 星1 の性能。spd は移動速度倍率。view は育成メニューに立つときの大きさの倍率。kind と desc は図鑑の説明
  mobs: {
    pig: { name: "ブタ", type: "Pig", rarity: "common", base: { hp: 75, atk: 5, def: 5, spd: 1 }, view: 1.1, kind: "バランス型", desc: "のんびり屋で育てやすい最初の相棒" },
    sheep: { name: "ヒツジ", type: "Sheep", rarity: "common", base: { hp: 70, atk: 5, def: 8, spd: 1 }, view: 1, kind: "防御型", desc: "ふかふかの毛で攻撃をやわらげる" },
    cow: { name: "ウシ", type: "Cow", rarity: "common", base: { hp: 95, atk: 5, def: 8, spd: 0.95 }, view: 0.9, kind: "体力型", desc: "コモンで一番の体力。盾役に向く" },
    wildcat: { name: "ヤマネコ", type: "Wildcat", rarity: "common", base: { hp: 70, atk: 7, def: 4, spd: 1.12 }, view: 1.2, kind: "速攻型", desc: "打たれ弱いが身軽で攻撃が鋭い" },
    wolf: { name: "オオカミ", type: "Wolf", rarity: "rare", base: { hp: 95, atk: 8, def: 6, spd: 1.15 }, view: 1.1, kind: "速攻型", desc: "全モブで一番足が速い狩人" },
    zombie: { name: "ドラウグゾンビ", type: "Draugr Zombie", rarity: "rare", base: { hp: 120, atk: 8, def: 8, spd: 0.95 }, view: 0.75, kind: "体力型", desc: "倒れにくく前線で長く粘る" },
    skeleton: { name: "ドラウグスケルトン", type: "Draugr Skeleton", rarity: "rare", base: { hp: 90, atk: 10, def: 4, spd: 1 }, view: 0.75, kind: "遠距離型", desc: "離れた所から矢のように攻める" },
    gorilla: { name: "ゴリラ", type: "Gorilla", rarity: "epic", base: { hp: 150, atk: 11, def: 10, spd: 1.05 }, view: 0.7, kind: "攻撃型", desc: "力が強く足もそこそこ速い" },
    bear: { name: "クマ", type: "Bear", rarity: "epic", base: { hp: 155, atk: 12, def: 10, spd: 1 }, view: 0.75, kind: "攻撃型", desc: "体力と攻撃を両立した森の王者" },
    frostzombie: { name: "フロストゾンビ", type: "Frost Zombie", rarity: "epic", base: { hp: 145, atk: 10, def: 13, spd: 0.98 }, view: 0.75, kind: "防御型", desc: "氷の体でエピック一の守りを誇る" },
    cavegolem: { name: "ケイブゴーレム", type: "Cave Golem", rarity: "legendary", base: { hp: 190, atk: 13, def: 18, spd: 0.95 }, view: 0.5, kind: "防御型", desc: "岩の体で強敵の攻撃を受け止める" },
    magmagolem: { name: "マグマゴーレム", type: "Magma Golem", rarity: "legendary", base: { hp: 175, atk: 16, def: 14, spd: 0.97 }, view: 0.5, kind: "攻撃型", desc: "レジェンド一の火力で焼き尽くす" },
    frostgolem: { name: "フロストゴーレム", type: "Frost Golem", rarity: "mythic", base: { hp: 210, atk: 17, def: 20, spd: 1 }, view: 0.5, kind: "万能型", desc: "体力も攻撃も守りも最高クラス" },
  },

  // ---------- 育成 ----------
  growth: {
    maxLv: 100, startPoints: 5, pointsPerLv: 2, maxStars: 5,
    perLv: { hp: 0.01, atk: 0.008, def: 0.01, spd: 0 },          // 1Lvごとの伸び
    perPoint: { hp: 0.005, atk: 0.004, def: 0.006, spd: 0.002 }, // 1ポイントごとの伸び
    starMul: [1, 1.08, 1.17, 1.27, 1.4],
    spdCap: 1.8,
    barMax: { hp: 900, atk: 80, def: 100, spd: 1.8 },            // 3Dバーが満タンになる値
  },
  // 特性: Mul は getMobStats() に反映。ownerSpeed / lifesteal / regenPerSec は戦闘中に参照する
  traits: {
    brave: { name: "もえるとうし", desc: "攻撃と必殺技+15%", atkMul: 1.15, skillMul: 1.15 },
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
    freeze: { name: "凍結波", rarity: "epic", desc: "周囲にダメージと強スロー", cdMs: 16000, radius: 6, power: 6, scale: 0.6, durationMs: 2500, level: 3 },
    heal: { name: "ヒールパルス", rarity: "common", desc: "主人と相棒を回復", cdMs: 18000, healFrac: 0.3 },
    speed: { name: "スピードブースト", rarity: "rare", desc: "主人の速度とジャンプ強化", cdMs: 16000, durationMs: 4000, level: 2 },
    thunder: { name: "サンダーボルト", rarity: "legendary", only: true, desc: "視線の先に落雷", cdMs: 15000, range: 12, radius: 2.5, power: 18, scale: 1.6 },
    poison: { name: "ポイズンミスト", rarity: "rare", desc: "周囲に継続ダメージ", cdMs: 17000, radius: 6, durationMs: 5000, power: 3, scale: 0.3 },
    power: { name: "パワーチャージ", rarity: "epic", only: true, desc: "主人の攻撃力を強化", cdMs: 20000, durationMs: 5000, level: 2 },
  },

  // 技: 1体につき3つまで付けられ、相棒が自動で使う。普通のガチャでも出る。only: true は技ガチャだけで出る (必殺技も同じ)
  // ダメージの式は必殺技と同じ。range = 使える距離。pvpMax = 自動の技が人に与える1回の上限。技Lvが1上がるごとに威力と回復量が levelMul ずつ増える
  moveRule: { slots: 3, maxLv: 5, levelMul: 0.08, gapMs: 2500, pvpMax: 30, starter: ["push", "rush", "song", "shockwave", "heal"], refund: 5 },
  moves: {
    push: { name: "どすこいアタック", type: "attack", rarity: "common", desc: "体当たりで相手を吹き飛ばす", fx: "hit", cdMs: 7000, range: 3.2, power: 3, scale: 0.6, push: 9 },
    rush: { name: "れんだひっかき", type: "attack", rarity: "common", desc: "すばやく3回ひっかく", fx: "multi", cdMs: 7000, range: 3.2, power: 1, scale: 0.35, hits: 3 },
    mud: { name: "べちゃどろボール", type: "attack", rarity: "common", desc: "離れた相手に泥を当てて遅くする", fx: "shot", cdMs: 8000, range: 9, power: 2, scale: 0.5, slowMs: 2000, level: 2, rgb: [130, 95, 60] },
    burn: { name: "メラメラパンチ", type: "attack", rarity: "rare", desc: "殴ったあと3秒間燃やす", fx: "burn", cdMs: 9000, range: 3.2, power: 2, scale: 0.4, hits: 4 },
    dash: { name: "いなずまとっしん", type: "attack", rarity: "rare", only: true, desc: "離れた相手のそばへ一瞬で移動して攻撃", fx: "dash", cdMs: 9000, range: 10, power: 4, scale: 0.8 },
    fang: { name: "すいとりキバ", type: "attack", rarity: "rare", only: true, desc: "与えたダメージ分、主人と相棒を回復", fx: "fang", cdMs: 9000, range: 3.2, power: 4, scale: 0.8 },
    stomp: { name: "ドッスンスタンプ", type: "attack", rarity: "epic", desc: "地面を踏みつけ、周囲をまとめて攻撃", fx: "area", cdMs: 11000, range: 3.6, radius: 4.5, power: 6, scale: 0.9, push: 7, rgb: [220, 190, 130] },
    frost: { name: "カチコチブレス", type: "attack", rarity: "epic", only: true, desc: "冷たい息で相手とその周りを遅くする", fx: "area", cdMs: 11000, range: 7, radius: 3.5, power: 5, scale: 0.8, slowMs: 2500, level: 3, atTarget: true, rgb: [170, 225, 255] },
    meteor: { name: "きらぼしメテオ", type: "attack", rarity: "legendary", only: true, desc: "星を落とす。離れた相手の周りにも届く", fx: "meteor", cdMs: 13000, range: 11, radius: 3.5, power: 9, scale: 1.3 },
    giga: { name: "ギガントブレイク", type: "attack", rarity: "mythic", only: true, desc: "渾身の一撃で大きく吹き飛ばす", fx: "hit", cdMs: 14000, range: 3.6, power: 12, scale: 1.6, push: 14 },
    song: { name: "げんきのうた", type: "support", rarity: "common", desc: "主人と相棒を少し回復", fx: "heal", cdMs: 12000, healFrac: 0.08 },
    wind: { name: "おいかぜダッシュ", type: "support", rarity: "common", desc: "戦いの間、主人の足を速くする", fx: "speed", cdMs: 12000, durationMs: 3000, level: 1 },
    guard: { name: "カチカチバリア", type: "support", rarity: "rare", desc: "4秒間、主人と相棒が受けるダメージ-25%", fx: "guard", cdMs: 14000, durationMs: 4000, takenMul: 0.75 },
    cheer: { name: "がんばれエール", type: "support", rarity: "rare", only: true, desc: "5秒間、相棒の攻撃+30%", fx: "cheer", cdMs: 14000, durationMs: 5000, atkMul: 1.3 },
    rain: { name: "いやしのしずく", type: "support", rarity: "epic", desc: "5秒かけて主人と相棒を回復", fx: "rain", cdMs: 16000, healFrac: 0.035, hits: 5 },
    vine: { name: "ぐるぐるツタ", type: "support", rarity: "epic", only: true, desc: "周囲の敵の足を2.5秒止めかける", fx: "vine", cdMs: 15000, radius: 6, durationMs: 2500, level: 3 },
    fight: { name: "ファイトコール", type: "support", rarity: "legendary", only: true, desc: "4秒間、主人の攻撃力を強化", fx: "fight", cdMs: 17000, durationMs: 4000, level: 1 },
    pray: { name: "ふしぎなおいのり", type: "support", rarity: "mythic", only: true, desc: "主人と相棒を大きく回復し、4秒間ダメージ-25%", fx: "pray", cdMs: 18000, healFrac: 0.2, durationMs: 4000, takenMul: 0.75 },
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
  menu: { dist: 3.2, centerY: 1.72, width: 4.9, height: 3.1, meshBudget: 252, jobsPerTick: 12, closeDist: 6, mobsPerPage: 6, tagUp: 0.55, charW: 0.0043, modelRight: -1.12, modelNear: 0.85 },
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

const STAT_KEYS = ["hp", "atk", "def", "spd"];
const STAT_NAMES = { hp: "HP", atk: "ATK", def: "DEF", spd: "SPD" };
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
const MESH = {};          // entityId -> グループ名 ("fixture" / "podium:<順位>" / "capsule:<playerId>" / "menu:<playerId>" / "fx:<playerId>")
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
    v: 1, coins: CFG.start.coins, gems: CFG.start.gems,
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
const MOVE_TYPE_NAMES = { attack: "攻撃技", support: "サポート技", ult: "必殺技" };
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
  o.mobs = d.mobs.map(function (m) {
    return [m.uid, m.typeId, m.lv, m.stars, m.shards, m.statPoints,
      [m.stats.hp, m.stats.atk, m.stats.def, m.stats.spd], m.traitId, m.skillId, m.xp, m.sorties, m.kills, m.moves];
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
  if (s.moves && typeof s.moves === "object") {
    d.moves = {};
    for (const k of Object.keys(s.moves)) if (moveDef(k)) d.moves[k] = int(s.moves[k], 1, 1, CFG.moveRule.maxLv);
  }
  let maxUid = 0;
  for (const a of Array.isArray(s.mobs) ? s.mobs : []) {
    if (!Array.isArray(a) || !CFG.mobs[a[1]]) continue;
    const st = Array.isArray(a[6]) ? a[6] : [];
    const skill = a[8] === "speedboost" ? "speed" : a[8];   // 第1回のセーブデータでの名前
    const m = {
      uid: String(a[0]), typeId: a[1],
      lv: int(a[2], 1, 1, CFG.growth.maxLv), stars: int(a[3], 1, 1, CFG.growth.maxStars),
      shards: int(a[4], 0, 0, 1e6), statPoints: int(a[5], 0, 0, 1e4),
      stats: { hp: int(st[0], 0, 0, 1e4), atk: int(st[1], 0, 0, 1e4), def: int(st[2], 0, 0, 1e4), spd: int(st[3], 0, 0, 1e4) },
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
  const p = PL[id], pas = p.b ? p.b.passive : { deal: 0, take: 0 }, guard = p.b && p.b.guardUntil ? p.b.guardMul : 1;
  api.setClientOptions(id, {
    dealingDamageMultiplier: CFG.weapons[p.d.weaponTier].dealMul * (1 + pas.deal),
    receivingDamageMultiplier: CFG.armors[p.d.armorTier].takeMul * (1 - pas.take) * guard,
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

// 持っている技の一覧。type: "attack" / "support" / "ult" / 省略で3枠に付けられる技すべて。珍しい順
function ownedMoves(d, type) {
  const order = function (k) { return CFG.gacha.rarities[moveDef(k).rarity].order; };
  return Object.keys(d.moves).filter(function (k) { return type ? moveType(k) === type : moveType(k) !== "ult"; })
    .sort(function (a, b) { return order(b) - order(a) || d.moves[b] - d.moves[a]; });
}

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
  for (const type of plan) {
    const k = ownedMoves(d, type).concat(ownedMoves(d)).find(function (x) { return used.indexOf(x) < 0; });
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
    statPoints: CFG.growth.startPoints, stats: { hp: 0, atk: 0, def: 0, spd: 0 },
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
    hp: Math.round(v.hp), atk: Math.round(v.atk * 10) / 10, def: Math.round(v.def * 10) / 10,
    spd: Math.round(Math.min(v.spd, g.spdCap) * 100) / 100,
    damageTakenMul: 100 / (100 + v.def) * (t.takenMul || 1),
    lifesteal: t.lifesteal || 0, regenPerSec: t.regenPerSec || 0, pinchMul: t.pinchMul || 1, cdMul: t.cdMul || 1, ownerSpeed: t.ownerSpeed || 0,
    skillMul: (t.skillMul || 1) * (1 + (m.stars - 1) * 0.05),
    passive: { hp: Math.round(Math.min(30, v.hp / 30)), deal: Math.min(0.15, v.atk / 600), take: Math.min(0.15, v.def / 700) },
    skillId: m.skillId, skillCdMs: Math.round(s.cdMs * (t.cdMul || 1)),
  };
}

// 強さの目安。体力、守り、攻撃、速さをまとめた1つの数
function mobPower(m) {
  const s = getMobStats(m);
  return Math.round(10 * Math.sqrt(s.hp / s.damageTakenMul * s.atk * s.spd));
}

// count = 1 / 2 (連れ歩きモード)。編成中モブの配列を返す
function getParty(id, count) {
  const d = PL[id].d;
  return (count === 2 ? d.party2 : [d.party1]).map(function (u) { return findMob(d, u); }).filter(Boolean);
}

function levelCost(lv) { return Math.round(15 + 4 * lv + 0.12 * lv * lv); }

function levelUp(id, m, times) {
  const p = PL[id];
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
  tell(id, mobTitle(m) + " になりました (-" + paid + "コイン / 能力値ポイント+" + done * CFG.growth.pointsPerLv + ")", COL.ok);
}

// 戦闘で得る経験値。コインでのレベルアップと同じ成長をする
function xpNeed(lv) { return Math.round(20 + 5 * lv + 0.15 * lv * lv); }
function giveMobXp(id, mobs, amount) {
  for (const m of mobs) {
    if (m.lv >= CFG.growth.maxLv) continue;
    m.xp += amount;
    const before = m.lv;
    while (m.lv < CFG.growth.maxLv && m.xp >= xpNeed(m.lv)) {
      m.xp -= xpNeed(m.lv);
      m.lv++;
      m.statPoints += CFG.growth.pointsPerLv;
    }
    if (m.lv > before) {
      sound(id, "exp_levelup");
      tell(id, mobTitle(m) + " に成長しました (能力値ポイント+" + (m.lv - before) * CFG.growth.pointsPerLv + " / 能力は次の出撃から反映)", COL.ok);
    }
  }
  markDirty(id);
}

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

function addStat(id, m, key, amount) {
  const n = Math.min(amount, m.statPoints);
  if (n <= 0) return tell(id, "能力値ポイントがありません", COL.bad);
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
  const g = CFG.growth;
  while (m.statPoints > 0) {
    let best = null, top = -1;
    for (const k of STAT_KEYS) {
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
  tell(id, "能力値をリセットしました (残り " + m.statPoints + "ポイント)", COL.ok);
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
  return { name: def.name, rarity: table[rarity], isNew: !lv, note: MOVE_TYPE_NAMES[moveType(key)] + " / " + note };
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
const STAT_COLORS = { hp: "#ff8f8f", atk: "#ffb566", def: "#7fd4ff", spd: "#a5f08a" };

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
const PAGE_PARENT = { level: "grow", limit: "grow", stats: "grow", trait: "grow", skill: "grow", dexmob: "dex", moves: "grow", movepick: "moves", roomffa1: "sortie", roomffa2: "sortie" };
const MOBLESS_PAGES = ["home", "mobs", "dex", "sortie", "roomffa1", "roomffa2", "record", "movegacha"];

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
function pagedItems(p, list, make) {
  const n = CFG.menu.mobsPerPage, pages = Math.max(1, Math.ceil(list.length / n));
  p.menu.scroll = clamp(p.menu.scroll, 0, pages - 1);
  const items = list.slice(p.menu.scroll * n, (p.menu.scroll + 1) * n).map(make);
  if (pages > 1) {
    items.push({ label: "次ページ " + (p.menu.scroll + 1) + "/" + pages, look: "nav", run: function (id, q) { q.menu.scroll = (q.menu.scroll + 1) % pages; } });
  }
  return items;
}

function moveInfo(d, k) { return "技Lv" + (d.moves[k] || 1) + " " + moveDef(k).desc; }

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
      title: "レベルアップ", note: max ? "最大レベルです" : "次のLv " + levelCost(m.lv) + "コイン (所持 " + p.d.coins + ")\n経験値 " + m.xp + " / " + xpNeed(m.lv),
      items: [
        { label: "Lv +1", look: ok ? "hot" : null, run: function (id) { levelUp(id, m, 1); } },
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
    const step = p.menu.step, amount = step || m.statPoints;
    const items = STAT_KEYS.map(function (k) {
      return { label: STAT_NAMES[k] + " +" + (step || "全部") + " (" + m.stats[k] + ")", run: function (id) { addStat(id, m, k, amount); } };
    });
    items.push(
      { label: "振る量: " + (step || "全部"), look: "nav", run: function (id, q) { q.menu.step = step === 1 ? 10 : step === 10 ? 0 : 1; } },
      { label: "おすすめ振り", look: m.statPoints > 0 ? "hot" : null, run: function (id) { bestStats(id, m); } },
      { label: "[ランダム振り分け]", look: "random", run: function (id) { randomStats(id, m); } },
      { label: "リセット", look: "nav", run: function (id) { resetStats(id, m); } });
    return { title: "能力値を振る", note: "残り " + m.statPoints + "ポイント  ( )内は振った数", items: items };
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
        plan("攻撃でそろえる", "攻撃技を3つ", ["attack", "attack", "attack"]),
        plan("サポートでそろえる", "サポート技を3つ", ["support", "support", "support"]),
        plan("バランス", "攻撃技2つとサポート技1つ", ["attack", "attack", "support"]),
        MOB_PREV, MOB_NEXT,
      ]),
    };
  },
  movepick: function (p, m) {
    const slot = p.menu.slot || 0, type = p.menu.moveType || "", now = m.moves[slot];
    const next = { "": "attack", attack: "support", support: "" }[type];
    const items = pagedItems(p, ownedMoves(p.d, type), function (k) {
      return {
        label: CFG.moves[k].name, desc: MOVE_TYPE_NAMES[moveType(k)] + " " + moveInfo(p.d, k), look: CFG.moves[k].rarity, on: k === now,
        run: function (id, q) {
          setMove(id, m, slot, k);
          goPage("moves")(id, q);
        },
      };
    });
    return {
      title: "技" + (slot + 1) + " を選ぶ", note: "ボタンを見ると効果が出ます\n今の技: " + (now ? CFG.moves[now].name + " - " + CFG.moves[now].desc : "なし"),
      items: items.concat([
        { label: "表示: " + (type ? MOVE_TYPE_NAMES[type] : "すべて"), look: "nav", run: function (id, q) { q.menu.moveType = next; q.menu.scroll = 0; } },
        { label: "外す", look: "nav", run: function (id, q) { setMove(id, m, slot, null); goPage("moves")(id, q); } },
      ]),
    };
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

function openMenu(id, page) {
  const p = PL[id];
  if (!p || (BUILD && BUILD.by === id)) return;
  if (p.b) return tell(id, "出撃中は育成メニューを開けません。!lobby で戻ってから使ってください。", COL.bad);
  closeMenu(id);
  const pos = api.getPosition(id);
  const f = chooseFacing(pos, api.getPlayerFacingInfo(id).dir);
  p.menu = { page: page || "home", scroll: 0, step: 1, preview: false, jobs: [], ready: false, sig: {}, announce: true, anchor: pos, f: f, ui: null };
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
  MENU_LINES[k] = [-2.04, 0.54 - i * 0.18, 0.66, 28];
  MENU_LINES[k + "Bar"] = [-1.26, 0.54 - i * 0.18, 0.92, 28];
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
    tell(id, "!menu 育成メニュー / !dex キャラ図鑑 / !close 閉じる / !gacha 1回 / !gacha10 10連 / !event イベント (!event 10 で10連) / !move 技ガチャ10連 / !gear 装備強化 / !enchant エンチャント", COL.info);
    if (isAdmin(id)) tell(id, "管理者: !buildworld [エリア名 / new] / !addcoins 数 / !addgems 数", COL.dim);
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
    hurtAt: now, slowUntil: 0, speed: 1,
  }, unit);
  UNITS[id] = u;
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
    api.setTargetedPlayerSettingForEveryone(id, "nameTagInfo", {
      backgroundColor: "rgba(15, 18, 30, 0.7)",
      content: [{ str: label, style: { color: color, fontSize: "15px" } }],
      healthbar: { display: "always" },
    }, true);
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
    hp: s.stats.hp, atk: s.stats.atk, takenMul: s.stats.damageTakenMul, lifesteal: s.stats.lifesteal, speed: s.stats.spd,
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
    order: { kind: "follow" }, guardUntil: 0, guardMul: 1, cheerUntil: 0, cheerMul: 1,      // サポート技の効果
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
  if (b) for (const s of b.party) s.mob.kills++;
  markDirty(id);
}

const BATTLE_EFFECTS = ["Speed", "Jump Boost", "Damage", "Slowness"];
function endBattle(id, quitting) {
  const p = PL[id];
  if (!p || !p.b) return;
  removeUnitsOf(id);
  removeGroup("fx:" + id);
  p.b = null;
  if (quitting) return;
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
  if (h && h.onDeath) safe("onDeath", function () { h.onDeath(id, killer); });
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

// 受けるダメージの倍率。サポート技のバリアも含む
function takenOf(u) {
  const b = u.kind === "ally" && PL[u.owner] ? PL[u.owner].b : null;
  return u.takenMul * (b && b.guardUntil > api.now() ? b.guardMul : 1);
}
// 相棒の攻撃倍率: 応援の技と、特性「ピンチのいじ」
function attackMul(u, now) {
  const b = u.kind === "ally" && PL[u.owner] ? PL[u.owner].b : null;
  if (!b) return 1;
  const s = b.party.find(function (x) { return x.eid === u.id; });
  const pinch = s && s.stats.pinchMul > 1 && api.getHealth(u.id) <= s.stats.hp / 3;
  return (b.cheerUntil > now ? b.cheerMul : 1) * (pinch ? s.stats.pinchMul : 1);
}

function tryAttack(u, t, now) {
  if (now < u.nextAtk || now < u.slowUntil) return;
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
  const B = CFG.battle, d = dist(u.pos, b.pos);
  if (PL[u.owner].d.manual) return stepOrdered(u, b, list, d, now);
  if (d > B.warpDist) warpUnit(u, besidePos(b.pos, u.side));
  const t = d > B.followDist ? null : pickTarget(list, u.pos, b.pos, B.seek, now - b.focusAt < B.focusMs ? b.focus : null);
  safe("move", function () { useMove(u, b, t, now); });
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
  if (u.slowUntil && now >= u.slowUntil) {
    u.slowUntil = 0;
    safe("mobSpeed", function () { api.setMobSetting(id, "runningSpeedMultiplier", u.speed); });
  }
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
  if (b.guardUntil && now >= b.guardUntil) {      // バリア切れ
    b.guardUntil = 0;
    safe("guardEnd", function () { applyDamageMul(id); });
  }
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
    if (s.lastMove && now - s.moveAt < 0) lines.push(["  " + s.lastMove, COL.info]);
    const left = Math.ceil((s.cdUntil - now) / 1000);
    lines.push(["  必殺技" + (i + 1) + " " + CFG.skills[s.mob.skillId].name + ": " + (left > 0 ? "あと" + left + "秒" : "使用可能"), left > 0 ? COL.dim : COL.gold]);
  });
  if (p.d.manual) lines.push(["指示: " + { follow: "ついてくる", attack: "攻撃", go: "待機" }[p.b.order.kind], COL.gold]);
  return lines;
}

// 報酬をまとめて渡す。r = { coins, gems, xp }
function giveReward(id, r, label) {
  const p = PL[id];
  if (!p) return;
  if (r.coins) {
    addCoins(id, r.coins);
    p.d.aura = Math.min(CFG.table.maxAuraLevel * 100, p.d.aura + r.coins * CFG.table.auraPerCoin);
    setAura(id);
  }
  if (r.gems) addGems(id, r.gems);
  if (r.xp && p.b) giveMobXp(id, p.b.party.map(function (s) { return s.mob; }), r.xp);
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
  const atk = isPlayer ? pvpDamage(stats.atk) : stats.atk * CFG.battle.pveMul;
  return Math.max(1, Math.round((sk.power + atk * sk.scale) * stats.skillMul));
}

function skillHit(id, t, s, sk) {
  if (!stillThere(t)) return false;
  return safe("skillHit", function () {
    return api.attemptApplyDamage({
      eId: id, hitEId: t.id, attemptedDmgAmt: skillDamage(s.stats, sk, t.isPlayer), withItem: CFG.battleItems.skill[0],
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
  u.slowUntil = api.now() + ms;
  safe("mobSpeed", function () { api.setMobSetting(t.id, "runningSpeedMultiplier", u.speed * 0.35); });
}

function soundAt(pos, name, rate) {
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

// 引数: id, 編成スロット s, 必殺技の設定 sk, 自分の位置 pos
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
  thunder: function (id, s, sk) {
    const at = aimPoint(id, sk.range).pos, group = "fx:" + id;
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
  SKILL_FX[s.mob.skillId](id, s, sk, b.pos);
  giveSkillItem(id, i);
  bigText(id, sk.name, 700, CFG.gacha.rarities[CFG.mobs[s.mob.typeId].rarity].color);
  updateHud(id);
}

// ---------- 相棒が自動で使う技 ----------
function moveHit(id, t, s, x, mv, u) {
  if (!stillThere(t)) return 0;
  const raw = skillDamage(s.stats, mv, t.isPlayer) * x.mul * attackMul(u, api.now());
  const damage = Math.max(1, Math.round(t.isPlayer ? Math.min(CFG.moveRule.pvpMax, raw) : raw));
  const hit = safe("moveHit", function () {
    return api.attemptApplyDamage({
      eId: id, hitEId: t.id, attemptedDmgAmt: damage, withItem: CFG.battleItems.skill[0],
      horizontalKbMultiplier: 0, verticalKbMultiplier: 0, ignoreOtherEntitySettingCanAttack: true, damageCause: "Effect",
    });
  });
  return hit ? damage : 0;
}
function shove(t, from, power) {
  if (!power || !stillThere(t)) return;
  const d = Math.hypot(t.pos[0] - from[0], t.pos[2] - from[2]) || 1;
  safe("push", function () { api.applyImpulse(t.id, (t.pos[0] - from[0]) / d * power, power * 0.5, (t.pos[2] - from[2]) / d * power); });
}
function moveSpark(t, rgb, count, texture) { burst([t.pos[0], t.pos[1] + 0.9, t.pos[2]], rgb, count, 0.35, texture || "critical_hit"); }
function healTeam(id, frac) {
  const b = PL[id].b;
  heal(id, (100 + b.passive.hp) * frac);
  for (const x of b.party) {
    if (!x.eid) continue;
    heal(x.eid, x.stats.hp * frac);
    const q = UNITS[x.eid].pos;
    burst([q[0], q[1] + 1.2, q[2]], [255, 110, 140], 8, 0.35, "heart", 0.5);
  }
  burst([b.pos[0], b.pos[1] + 1.6, b.pos[2]], [255, 110, 140], 10, 0.35, "heart", 0.5);
}
// 出撃が続いている間だけ、時間差の処理を行う
function laterInBattle(id, ms, fn) {
  const b = PL[id].b;
  later(ms, function () { if (PL[id] && PL[id].b === b && !b.dead) fn(); });
}
function setGuard(id, mv) {
  const b = PL[id].b;
  b.guardUntil = api.now() + mv.durationMs;
  b.guardMul = mv.takenMul;
  applyDamageMul(id);
  burst([b.pos[0], b.pos[1] + 1, b.pos[2]], [120, 200, 255], 30, 0.35, "glint", 0.8);
  soundAt(b.pos, "glass1", 1.2);
}
// 引数: 主人 id, 相棒 u, 編成スロット s, 相手 t, 技の設定 mv, 出撃中の技 x (mul = 技Lvの倍率)
const MOVE_FX = {
  hit: function (id, u, s, t, mv, x) {
    moveSpark(t, [255, 220, 120], 24);
    soundAt(t.pos, "lowDrum1", 1.3);
    moveHit(id, t, s, x, mv, u);
    shove(t, u.pos, mv.push);
  },
  multi: function (id, u, s, t, mv, x) {
    for (let n = 0; n < mv.hits; n++) {
      laterInBattle(id, n * 180, function () {
        if (!stillThere(t)) return;
        moveSpark(t, [255, 255, 255], 8);
        soundAt(t.pos, "drumSwish1", 1.5);
        moveHit(id, t, s, x, mv, u);
      });
    }
  },
  shot: function (id, u, s, t, mv, x) {
    for (let i = 1; i <= 4; i++) {
      const k = i / 5;
      burst([u.pos[0] + (t.pos[0] - u.pos[0]) * k, u.pos[1] + 1 + (t.pos[1] - u.pos[1]) * k, u.pos[2] + (t.pos[2] - u.pos[2]) * k], mv.rgb, 4, 0.3);
    }
    moveSpark(t, mv.rgb, 18, "square_particle");
    soundAt(t.pos, "drumSwish1", 0.8);
    moveHit(id, t, s, x, mv, u);
    if (stillThere(t)) slowDown(t, mv.slowMs, mv.level);
  },
  burn: function (id, u, s, t, mv, x) {
    soundAt(t.pos, "lowDrum1", 1.5);
    for (let n = 0; n < mv.hits; n++) {
      laterInBattle(id, n * 1000, function () {
        if (!stillThere(t)) return;
        if (n) t.pos = api.getPosition(t.id);
        moveSpark(t, [255, 120, 40], 14, "generic_2");
        moveHit(id, t, s, x, mv, u);
      });
    }
  },
  dash: function (id, u, s, t, mv, x) {
    burst([u.pos[0], u.pos[1] + 0.8, u.pos[2]], [255, 245, 150], 16, 0.3, "glint");
    const d = Math.hypot(u.pos[0] - t.pos[0], u.pos[2] - t.pos[2]);
    if (d > 2) warpUnit(u, [t.pos[0] + (u.pos[0] - t.pos[0]) / d * 1.5, t.pos[1] + 0.1, t.pos[2] + (u.pos[2] - t.pos[2]) / d * 1.5]);
    moveSpark(t, [255, 245, 150], 24, "glint");
    soundAt(t.pos, "zapAccent1", 1.3);
    moveHit(id, t, s, x, mv, u);
  },
  fang: function (id, u, s, t, mv, x) {
    moveSpark(t, [200, 40, 70], 18);
    soundAt(t.pos, "drumSwish1", 0.7);
    const damage = moveHit(id, t, s, x, mv, u);
    if (!damage) return;
    heal(id, damage);
    if (UNITS[u.id]) heal(u.id, damage);
  },
  area: function (id, u, s, t, mv, x) {
    const at = (mv.atTarget ? t : u).pos.slice();
    burst([at[0], at[1] + 0.4, at[2]], mv.rgb, 60, 0.5, mv.slowMs ? "snowflake" : "generic_2", mv.radius * 0.6);
    soundAt(at, mv.slowMs ? "glass1" : "cannonFire1", mv.slowMs ? 0.8 : 1.2);
    for (const q of hostilesNear(id, at, mv.radius)) {
      moveHit(id, q, s, x, mv, u);
      shove(q, at, mv.push);
      if (mv.slowMs && stillThere(q)) slowDown(q, mv.slowMs, mv.level);
    }
  },
  meteor: function (id, u, s, t, mv, x) {
    const at = t.pos.slice();
    burst([at[0], at[1] + 0.2, at[2]], [255, 220, 90], 30, 0.4, "glint", mv.radius * 0.6);   // 落ちる場所の予告
    laterInBattle(id, 700, function () {
      burst([at[0], at[1] + 0.6, at[2]], [255, 190, 70], 80, 0.6, "generic_2", mv.radius * 0.6);
      soundAt(at, "cannonFire2");
      for (const q of hostilesNear(id, at, mv.radius)) moveHit(id, q, s, x, mv, u);
    });
  },
  heal: function (id, u, s, t, mv, x) {
    soundAt(u.pos, "magicAccent1", 1.2);
    healTeam(id, mv.healFrac * x.mul);
  },
  speed: function (id, u, s, t, mv) {
    const b = PL[id].b;
    burst([b.pos[0], b.pos[1] + 0.3, b.pos[2]], [150, 255, 190], 20, 0.3, "drift", 0.6);
    b.boostUntil = api.now() + mv.durationMs;
    b.swiftAt = 0;
    api.applyEffect(id, "Speed", mv.durationMs, { inbuiltLevel: Math.max(mv.level, b.speedLevel + 1) });
  },
  guard: function (id, u, s, t, mv) { setGuard(id, mv); },
  cheer: function (id, u, s, t, mv) {
    const b = PL[id].b;
    b.cheerUntil = api.now() + mv.durationMs;
    b.cheerMul = mv.atkMul;
    soundAt(u.pos, "trumpetFlare", 1.3);
    for (const q of b.party) if (q.eid) burst([UNITS[q.eid].pos[0], UNITS[q.eid].pos[1] + 1, UNITS[q.eid].pos[2]], [255, 170, 60], 16, 0.3, "critical_hit");
  },
  rain: function (id, u, s, t, mv, x) {
    soundAt(u.pos, "magicAccent1", 0.9);
    for (let n = 0; n < mv.hits; n++) laterInBattle(id, n * 1000, function () { healTeam(id, mv.healFrac * x.mul); });
  },
  vine: function (id, u, s, t, mv) {
    burst([u.pos[0], u.pos[1] + 0.3, u.pos[2]], [90, 190, 70], 50, 0.4, "pixel_puff_6", mv.radius * 0.6);
    soundAt(u.pos, "drumSwish1", 0.6);
    for (const q of hostilesNear(id, u.pos, mv.radius)) slowDown(q, mv.durationMs, mv.level);
  },
  fight: function (id, u, s, t, mv) {
    const b = PL[id].b;
    burst([b.pos[0], b.pos[1] + 1, b.pos[2]], [255, 90, 60], 24, 0.35, "critical_hit", 0.6);
    soundAt(b.pos, "trumpetFlare", 1.1);
    api.applyEffect(id, "Damage", mv.durationMs, { inbuiltLevel: mv.level });
  },
  pray: function (id, u, s, t, mv, x) {
    healTeam(id, mv.healFrac * x.mul);
    setGuard(id, mv);
  },
};

// 今その技を使う意味があるか
function moveReady(id, u, b, t, mv, now) {
  if (mv.type === "attack") {
    if (!t || now < b.safeUntil || now < u.slowUntil || Math.abs(t.pos[1] - u.pos[1]) > 3) return false;
    if (Math.hypot(t.pos[0] - u.pos[0], t.pos[2] - u.pos[2]) > mv.range) return false;
    return mv.range <= 4 || clearLine(u.pos, t.pos);
  }
  if (mv.healFrac) {       // 回復は誰かが減っているときだけ
    if (api.getHealth(id) < (100 + b.passive.hp) * 0.8) return true;
    return b.party.some(function (x) { return x.eid && api.getHealth(x.eid) < x.stats.hp * 0.7; });
  }
  if (mv.fx === "speed" && now < b.boostUntil) return false;      // 必殺技の速度強化を弱い効果で上書きしない
  return !!t && dist(t.pos, u.pos) <= 7;
}

function useMove(u, b, t, now) {
  const s = b.party.find(function (x) { return x.eid === u.id; });
  if (!s || now < s.moveAt) return;
  const x = s.moves.find(function (y) { return now >= y.cdUntil && moveReady(u.owner, u, b, t, CFG.moves[y.key], now); });
  if (!x) return;
  const mv = CFG.moves[x.key];
  x.cdUntil = now + mv.cdMs * s.stats.cdMul;
  s.moveAt = now + CFG.moveRule.gapMs;        // 技の直後は次の技まで間をあける
  s.lastMove = mv.name;
  MOVE_FX[mv.fx](u.owner, u, s, t, mv, x);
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

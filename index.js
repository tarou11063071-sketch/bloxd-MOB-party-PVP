// ============================================================
// MOB PARTNER PVP  第1回: データ基盤 / 自動建築 / 装備 / ガチャ / 3D育成メニュー
// Bloxd.io World Code (F8 の index.js に全文を貼り付ける)
// 第2回のバトルモードは registerMode() で接続する (README.md 参照)
// ============================================================

// ============================================================
// 1. 設定 (CFG)
// ============================================================
const CFG = {
  // 管理者のプレイヤー名 (例: ["name1", "name2"])。ワールド所有者は書かなくても管理者になる
  admins: [],

  save: { key: "mpp_data_v1", backupKey: "mpp_data_v1_bak", builtKey: "mpp_built_v1", debounceMs: 1000 },
  start: { coins: 200, gems: 100, rating: 1000, weaponTier: 0, armorTier: 1 },

  // ---------- 座標 (origin = 各エリア床の中心。それ以外は origin からの相対座標) ----------
  // half: 1辺の半分。床は -half 〜 half-1
  areas: {
    lobby: {
      name: "ロビー", origin: [0, 80, 0], half: 16, top: 12,
      spawn: [0, 1, 11], look: [0, 0, -1],
      gacha: [0, 1, 0],
      npcGear: { pos: [-10.5, 1, -4], yaw: Math.PI / 2 },
      npcEnchant: { pos: [-10.5, 1, 6.5], yaw: Math.PI / 2 },
      // 1位, 2位, 3位 の展示位置 (第2回で3D展示を置く)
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
      name: "自由乱闘アリーナ(1体)", origin: [100, 80, 0], half: 22, top: 14,
      entry: [0, 2, 0],
      spawns: [[-18, 1, -8], [18, 1, 8], [-18, 1, 8], [18, 1, -8], [-8, 1, -18], [8, 1, 18], [8, 1, -18], [-8, 1, 18]],
    },
    ffa2: {
      name: "自由乱闘アリーナ(2体)", origin: [-100, 80, 0], half: 26, top: 14,
      entry: [0, 2, 0],
      spawns: [[-22, 1, -9], [22, 1, 9], [-22, 1, 9], [22, 1, -9], [-9, 1, -22], [9, 1, 22], [9, 1, -22], [-9, 1, 22]],
    },
    duel: {
      name: "1vs1 タイマンアリーナ", origin: [0, 80, 100], half: 14, top: 12,
      entry: [0, 5, -17],                 // 待機デッキ
      wait: [[-3, 5, -17], [3, 5, -17]],
      red: [-11, 1, 0], blue: [11, 1, 0], // 赤コーナー / 青コーナー
    },
    solo: {
      name: "ソロ稼ぎアリーナ", origin: [0, 80, -100], half: 18, top: 12,
      entry: [0, 1, 0],
      mobSpawns: [[-14, 1, -6], [14, 1, 6], [-14, 1, 6], [14, 1, -6], [-6, 1, -14], [6, 1, 14], [6, 1, -14], [-6, 1, 14]],
    },
  },
  areaMargin: 9,      // 現在地判定で外側に広げる幅
  voidDepth: 12,      // 床からこれだけ落ちたらロビーへ戻す

  build: { opsPerTick: 10, maxRect: [16, 8, 16], viewHeight: 15, stallTicks: 600 },

  modes: {
    ffa1: { name: "自由乱闘 (1体モード)", area: "ffa1", party: 1 },
    ffa2: { name: "自由乱闘 (2体モード)", area: "ffa2", party: 2 },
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
  slots: { weapon: 0, menu: 8 },
  menuItem: "Book",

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
    randomCost: 800,   // おまかせエンチャント
    randomLevel: 5,
  },

  // ---------- ガチャ ----------
  gacha: {
    cost1: 100, cost10: 900, gemCost1: 100, gemCost10: 900,
    pityEpic: 30, pityLegendary: 100, cooldownMs: 700,
    rarities: {
      common: { name: "Common", rate: 55, color: "#c8c8c8", rgb: [200, 200, 200], order: 0, shards: [3, 5, 8, 12] },
      rare: { name: "Rare", rate: 28, color: "#4aa3ff", rgb: [74, 163, 255], order: 1, shards: [2, 4, 6, 10] },
      epic: { name: "Epic", rate: 12, color: "#b05cff", rgb: [176, 92, 255], order: 2, shards: [2, 3, 4, 6] },
      legendary: { name: "Legendary", rate: 4.5, color: "#ffb020", rgb: [255, 176, 32], order: 3, shards: [1, 2, 3, 4] },
      mythic: { name: "Mythic", rate: 0.5, color: "#ffd700", rgb: [255, 215, 0], order: 4, shards: [1, 1, 2, 2] },
    },
  },

  // ---------- モブ (type は api.attemptSpawnMob に渡す実在名) ----------
  // base は Lv1 / 星1 の性能。spd は移動速度倍率。look は3Dメニューの模型 (体, 頭, 差し色)
  mobs: {
    pig: { name: "ブタ", type: "Pig", rarity: "common", base: { hp: 75, atk: 5, def: 5, spd: 1 }, shape: "beast", look: [[240, 160, 165], [245, 175, 180], [215, 120, 130]] },
    sheep: { name: "ヒツジ", type: "Sheep", rarity: "common", base: { hp: 70, atk: 5, def: 8, spd: 1 }, shape: "beast", look: [[235, 235, 230], [215, 190, 170], [120, 100, 90]] },
    cow: { name: "ウシ", type: "Cow", rarity: "common", base: { hp: 95, atk: 5, def: 8, spd: 0.95 }, shape: "beast", look: [[90, 62, 45], [105, 75, 55], [235, 230, 220]] },
    wildcat: { name: "ヤマネコ", type: "Wildcat", rarity: "common", base: { hp: 70, atk: 7, def: 4, spd: 1.12 }, shape: "beast", look: [[200, 145, 80], [215, 160, 95], [90, 60, 40]] },
    wolf: { name: "オオカミ", type: "Wolf", rarity: "rare", base: { hp: 95, atk: 8, def: 6, spd: 1.15 }, shape: "beast", look: [[140, 140, 145], [165, 165, 170], [70, 70, 75]] },
    zombie: { name: "ドラウグゾンビ", type: "Draugr Zombie", rarity: "rare", base: { hp: 120, atk: 8, def: 8, spd: 0.95 }, shape: "human", look: [[70, 95, 75], [105, 140, 100], [120, 90, 60]] },
    skeleton: { name: "ドラウグスケルトン", type: "Draugr Skeleton", rarity: "rare", base: { hp: 90, atk: 10, def: 4, spd: 1 }, shape: "human", look: [[205, 205, 195], [225, 225, 215], [110, 80, 55]] },
    gorilla: { name: "ゴリラ", type: "Gorilla", rarity: "epic", base: { hp: 150, atk: 11, def: 10, spd: 1.05 }, shape: "golem", look: [[55, 55, 60], [75, 75, 80], [130, 125, 125]] },
    bear: { name: "クマ", type: "Bear", rarity: "epic", base: { hp: 155, atk: 12, def: 10, spd: 1 }, shape: "beast", look: [[105, 70, 45], [120, 82, 55], [60, 40, 28]] },
    frostzombie: { name: "フロストゾンビ", type: "Frost Zombie", rarity: "epic", base: { hp: 145, atk: 10, def: 13, spd: 0.98 }, shape: "human", look: [[95, 150, 190], [150, 205, 230], [225, 240, 250]] },
    cavegolem: { name: "ケイブゴーレム", type: "Cave Golem", rarity: "legendary", base: { hp: 190, atk: 13, def: 18, spd: 0.95 }, shape: "golem", look: [[110, 115, 110], [130, 135, 130], [90, 150, 80]] },
    magmagolem: { name: "マグマゴーレム", type: "Magma Golem", rarity: "legendary", base: { hp: 175, atk: 16, def: 14, spd: 0.97 }, shape: "golem", look: [[70, 45, 45], [95, 55, 50], [255, 120, 20]] },
    frostgolem: { name: "フロストゴーレム", type: "Frost Golem", rarity: "mythic", base: { hp: 210, atk: 17, def: 20, spd: 1 }, shape: "golem", look: [[130, 195, 235], [190, 230, 250], [255, 255, 255]] },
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
  // 特性: 数値は getMobStats() に反映。lifesteal / regenPerSec / cdMul は第2回の戦闘で参照
  traits: {
    brave: { name: "攻撃特化", desc: "ATK+15%", atkMul: 1.15 },
    ironwall: { name: "鉄壁", desc: "DEF+20%", defMul: 1.2 },
    swift: { name: "俊足", desc: "移動速度+15%", spdMul: 1.15 },
    vampire: { name: "吸血", desc: "攻撃時に小回復", lifesteal: 0.1 },
    regen: { name: "再生", desc: "毎秒HP回復", regenPerSec: 0.01 },
    spirit: { name: "闘志", desc: "必殺技CT-20%", cdMul: 0.8 },
  },
  // 必殺技: 効果の実行は第2回。数値はここで一元管理する
  skills: {
    shockwave: { name: "衝撃波", desc: "周囲をノックバック", cdMs: 14000, radius: 6, power: 12 },
    freeze: { name: "凍結波", desc: "周囲をスロー", cdMs: 16000, radius: 6, durationMs: 4000 },
    heal: { name: "ヒールパルス", desc: "主人を回復", cdMs: 18000, healFrac: 0.25 },
    speedboost: { name: "スピードブースト", desc: "主人を加速", cdMs: 16000, durationMs: 5000 },
    thunder: { name: "サンダーボルト", desc: "前方に落雷", cdMs: 15000, range: 14, radius: 3, power: 25 },
    poison: { name: "ポイズンミスト", desc: "周囲に毒ダメージ", cdMs: 17000, radius: 5, durationMs: 5000 },
    power: { name: "パワーチャージ", desc: "一時的に攻撃力アップ", cdMs: 20000, durationMs: 6000 },
  },

  // ---------- 3Dメニュー ----------
  // メッシュ総数の上限は400。固定設置物とカプセルの分を残し、メニュー全体は meshBudget まで
  menu: { dist: 3.2, centerY: 1.6, width: 4.6, height: 2.7, meshBudget: 260, closeDist: 6, mobsPerPage: 7 },
};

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
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function int(v, def, lo, hi) {
  return typeof v === "number" && isFinite(v) ? clamp(Math.floor(v), lo, hi) : def;
}
function later(ms, fn) { TIMERS.push({ at: api.now() + ms, fn: fn }); }

// 1か所の失敗で全体を止めない。同じエラーは1回だけログに出す
function safe(label, fn) {
  try {
    return fn();
  } catch (e) {
    const key = label + ":" + (e && e.message ? e.message : e);
    if (!errorSeen[key]) {
      errorSeen[key] = true;
      api.log("[MPP] " + key);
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

function burst(pos, rgb, count, size, texture) {
  safe("burst", function () {
    api.playParticleEffect({
      dir1: [-1, 0.2, -1], dir2: [1, 1.6, 1],
      pos1: [pos[0] - 0.2, pos[1] - 0.2, pos[2] - 0.2],
      pos2: [pos[0] + 0.2, pos[1] + 0.2, pos[2] + 0.2],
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
const MESH = {};          // entityId -> グループ名 ("fixture" / "capsule" / "menu:<playerId>")
const meshTrash = [];

function meshCount(prefix) {
  let n = 0;
  for (const id in MESH) if (MESH[id].indexOf(prefix) === 0) n++;
  return n;
}

function makeMesh(group, type, opts, pos, name) {
  const id = api.attemptCreateMeshEntity(type, opts, name || "");
  if (id === null || id === undefined) return null;
  MESH[id] = group;
  api.setPosition(id, pos[0], pos[1], pos[2]);
  return id;
}

function removeMesh(id) {
  if (id === null || id === undefined) return;
  try {
    api.deleteMeshEntity(id);
    delete MESH[id];
  } catch (e) {
    if (meshTrash.indexOf(id) < 0) meshTrash.push(id);
  }
}

function removeGroup(group) {
  for (const id of Object.keys(MESH)) if (MESH[id] === group) removeMesh(id);
}

// 1秒ごと: 削除の再試行と、持ち主がいないメニューの回収
function sweepMeshes() {
  for (const id of meshTrash.splice(0)) removeMesh(id);
  for (const id of Object.keys(MESH)) {
    const g = MESH[id];
    if (g.indexOf("menu:") === 0) {
      const p = PL[g.slice(5)];
      if (!p || !p.menu) removeMesh(id);
    }
  }
}

// 全員に見える看板用のネームタグ
function setLabelAll(id, title, subtitle, color) {
  api.setTargetedPlayerSettingForEveryone(id, "nameTagInfo", {
    backgroundColor: "rgba(15, 18, 30, 0.8)",
    content: [{ str: title, style: { color: color || COL.white, fontSize: "20px" } }],
    subtitle: subtitle ? [{ str: subtitle, style: { color: COL.dim, fontSize: "14px" } }] : [],
    healthbar: { display: "never" },
  }, true);
}

function setInteractAll(id, prompt) {
  api.setTargetedPlayerSettingForEveryone(id, "canAttack", false, true);
  api.setTargetedPlayerSettingForEveryone(id, "interactable", true, true);
  api.setTargetedPlayerSettingForEveryone(id, "interactionPrompt", prompt, true);
}

// ============================================================
// 4. プレイヤーデータの保存と読み込み
// ============================================================
function newData() {
  return {
    v: 1, coins: CFG.start.coins, gems: CFG.start.gems,
    kills: 0, deaths: 0, wins: 0, rating: CFG.start.rating,
    pity: 0,       // 最後の Legendary 以上からの回数
    pityEpic: 0,   // 最後の Epic 以上からの回数
    weaponTier: CFG.start.weaponTier, armorTier: CFG.start.armorTier,
    weaponEnchants: [], armorEnchants: [],
    mobs: [], nextUid: 1, party1: null, party2: [],
  };
}

// 保存文字列を短くするため、モブだけは配列に詰める
function packData(d) {
  const o = Object.assign({}, d);
  o.mobs = d.mobs.map(function (m) {
    return [m.uid, m.typeId, m.lv, m.stars, m.shards, m.statPoints,
      [m.stats.hp, m.stats.atk, m.stats.def, m.stats.spd], m.traitId, m.skillId];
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

// 壊れた値や、CFG から消えた項目があっても安全な形に直す
function unpackData(raw) {
  const s = JSON.parse(raw);
  if (!s || typeof s !== "object") throw new Error("invalid save");
  const d = newData();
  for (const k of ["coins", "gems", "kills", "deaths", "wins", "pity", "pityEpic"]) d[k] = int(s[k], d[k], 0, 1e12);
  d.rating = int(s.rating, d.rating, 0, 1e6);
  d.weaponTier = int(s.weaponTier, d.weaponTier, 0, CFG.weapons.length - 1);
  d.armorTier = int(s.armorTier, d.armorTier, 0, CFG.armors.length - 1);
  d.weaponEnchants = cleanEnchants(s.weaponEnchants, CFG.enchants.weapon);
  d.armorEnchants = cleanEnchants(s.armorEnchants, CFG.enchants.armor);
  let maxUid = 0;
  for (const a of Array.isArray(s.mobs) ? s.mobs : []) {
    if (!Array.isArray(a) || !CFG.mobs[a[1]]) continue;
    const st = Array.isArray(a[6]) ? a[6] : [];
    const m = {
      uid: String(a[0]), typeId: a[1],
      lv: int(a[2], 1, 1, CFG.growth.maxLv), stars: int(a[3], 1, 1, CFG.growth.maxStars),
      shards: int(a[4], 0, 0, 1e6), statPoints: int(a[5], 0, 0, 1e4),
      stats: { hp: int(st[0], 0, 0, 1e4), atk: int(st[1], 0, 0, 1e4), def: int(st[2], 0, 0, 1e4), spd: int(st[3], 0, 0, 1e4) },
      traitId: CFG.traits[a[7]] ? a[7] : Object.keys(CFG.traits)[0],
      skillId: CFG.skills[a[8]] ? a[8] : Object.keys(CFG.skills)[0],
    };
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
    d: null, canSave: true, dirtyAt: 0, area: null, mode: null, menu: null, sel: null,
    lastAlt: 0, gachaUntil: 0, gateUntil: 0, hudSig: "",
  };
  let raw = null;
  try {
    raw = api.getPlayerDbValue(id, CFG.save.key);
  } catch (e) {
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
  return p;
}

function markDirty(id) {
  const p = PL[id];
  if (p && !p.dirtyAt) p.dirtyAt = api.now();
}

function savePlayer(id) {
  const p = PL[id];
  if (!p || !p.canSave) return;
  safe("save", function () {
    api.setPlayerDbValue(id, CFG.save.key, packData(p.d));
    p.dirtyAt = 0;
  });
}

function saveAll() { for (const id in PL) if (PL[id].dirtyAt) savePlayer(id); }

// 第2回の報酬処理からも使う共通関数。足りなければ false を返し、何も減らさない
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

// このゲームが配る全アイテム (再配布時に古い装備を消すため)
const MANAGED_ITEMS = {};
MANAGED_ITEMS[CFG.menuItem] = true;
CFG.weapons.forEach(function (w) { MANAGED_ITEMS[w.item] = true; });
CFG.armors.forEach(function (a, tier) {
  CFG.armorParts.forEach(function (p) { if (a.set) MANAGED_ITEMS[armorItem(tier, p[1])] = true; });
});

function enchantAttributes(list, displayName) {
  const attrs = { customDisplayName: displayName };
  if (list.length) {
    const enchantments = {};
    let total = 0;
    for (const e of list) {
      enchantments[e.name] = e.level;
      total += e.level;
    }
    attrs.customAttributes = { enchantments: enchantments, enchantmentTier: "Tier " + clamp(total, 1, 5) };
  }
  return attrs;
}

// 現在のティアとエンチャントどおりに武器・防具・メニュー用アイテムを配り直す
function givePlayerGear(id) {
  const p = PL[id];
  if (!p) return;
  const d = p.d;
  for (let i = 0; i <= 50; i++) {
    const it = api.getItemSlot(id, i);
    if (it && MANAGED_ITEMS[it.name]) api.setItemSlot(id, i, "Air");
  }
  const w = CFG.weapons[d.weaponTier];
  const a = CFG.armors[d.armorTier];
  api.setItemSlot(id, CFG.slots.weapon, w.item, null, enchantAttributes(d.weaponEnchants, w.name));
  if (a.set) {
    for (const part of CFG.armorParts) {
      api.setItemSlot(id, part[0], armorItem(d.armorTier, part[1]), null, enchantAttributes(d.armorEnchants, a.name));
    }
  }
  api.setItemSlot(id, CFG.slots.menu, CFG.menuItem, null, {
    customDisplayName: "育成メニュー", customDescription: "使うと目の前に3Dメニューが開く",
  });
  api.setClientOptions(id, { dealingDamageMultiplier: w.dealMul, receivingDamageMultiplier: a.takeMul });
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

// おまかせ: 本家のエンチャント台と同じ抽選結果を取り込む。今より低いレベルには下がらない
function randomEnchant(id, kind) {
  const d = PL[id].d;
  const item = kind === "weapon" ? CFG.weapons[d.weaponTier].item : armorItem(d.armorTier, "Chestplate");
  if (!item) return notify(id, "先に防具を用意してください", COL.bad);
  const defs = CFG.enchants[kind];
  const list = d[kind + "Enchants"];
  if (defs.every(function (x) { return enchantLevel(list, x.name) >= x.max; })) {
    return notify(id, "すべて最大レベルです", COL.info);
  }
  if (!spend(id, "coins", CFG.enchants.randomCost)) {
    return notify(id, "コインが足りません (必要 " + CFG.enchants.randomCost + ")", COL.bad);
  }
  const rolled = safe("rollEnchant", function () {
    const r = api.createEnchantmentAttributesForItem(item, CFG.enchants.randomLevel);
    return r && ((r.customAttributes && r.customAttributes.enchantments) || r.enchantments);
  }) || {};
  const gained = [];
  for (const def of defs) {
    const level = int(rolled[def.name], 0, 0, def.max);
    if (level > enchantLevel(list, def.name)) {
      setEnchantLevel(list, def.name, level);
      gained.push(def.jp + " Lv" + level);
    }
  }
  if (!gained.length) {
    // 強くならない結果だった場合は、未完成のものを1つだけ上げる (払い損を防ぐ)
    const def = pick(defs.filter(function (x) { return enchantLevel(list, x.name) < x.max; }));
    const level = enchantLevel(list, def.name) + 1;
    setEnchantLevel(list, def.name, level);
    gained.push(def.jp + " Lv" + level);
  }
  gearChanged(id);
  sound(id, "magicAccent2");
  notify(id, "おまかせエンチャント: " + gained.join(", "), COL.ok);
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
      shopItem(id, "mpp_enchant", kind + ":random", {
        image: "Diamond Enchanting Table", sortPriority: order--, customTitle: jp + " おまかせエンチャント",
        description: "ランダムに付与。今のレベルより下がることはない",
        buyButtonText: "抽選 " + CFG.enchants.randomCost + "コイン",
      });
    }
    const g = CFG.gacha;
    const rates = Object.keys(g.rarities).map(function (k) { return g.rarities[k].name + " " + g.rarities[k].rate + "%"; }).join(" / ");
    [["coins1", 1, "coins", g.cost1], ["coins10", 10, "coins", g.cost10], ["gems1", 1, "gems", g.gemCost1], ["gems10", 10, "gems", g.gemCost10]]
      .forEach(function (x, i) {
        shopItem(id, "mpp_gacha", x[0], {
          image: x[2] === "coins" ? "Block of Gold" : "Moonstone", sortPriority: 10 - i,
          customTitle: "モブガチャ " + x[1] + "回", description: rates,
          buyButtonText: x[3] + (x[2] === "coins" ? "コイン" : "ガチャ石"),
        });
      });
    api.configureShopCategoryForPlayer(id, "mpp_gear", { customTitle: "装備強化", sortPriority: 3 });
    api.configureShopCategoryForPlayer(id, "mpp_enchant", { customTitle: "エンチャント", sortPriority: 2 });
    api.configureShopCategoryForPlayer(id, "mpp_gacha", { customTitle: "モブガチャ", sortPriority: 1 });
  });
}

function openShopAt(id, category) {
  safe("openShop", function () { api.openShop(id, false, category); });
}

function handleShopBuy(id, category, key) {
  if (category === "mpp_gear") return upgradeGear(id, key);
  if (category === "mpp_enchant") {
    const at = key.indexOf(":");
    const kind = key.slice(0, at), name = key.slice(at + 1);
    return name === "random" ? randomEnchant(id, kind) : enchantGear(id, kind, name);
  }
  if (category === "mpp_gacha") {
    return doGacha(id, key.slice(-2) === "10" ? 10 : 1, key.indexOf("gems") === 0 ? "gems" : "coins");
  }
}

// ============================================================
// 7. モブ (所持・性能計算・育成)
// ============================================================
function findMob(d, uid) { return d.mobs.find(function (m) { return m.uid === uid; }) || null; }

function mobTitle(m) { return CFG.mobs[m.typeId].name + " Lv" + m.lv + " ★" + m.stars; }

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
    traitId: pick(Object.keys(CFG.traits)), skillId: pick(Object.keys(CFG.skills)),
  };
  d.mobs.push(mob);
  if (!d.party1) d.party1 = mob.uid;           // 初めてのモブは自動で編成する
  if (d.party2.length < 2) d.party2.push(mob.uid);
  if (!p.sel) p.sel = mob.uid;
  return { isNew: true, mob: mob };
}

// 戦闘用の最終性能。第2回のAIはこの戻り値だけを見ればよい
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
    damageTakenMul: 100 / (100 + v.def),
    lifesteal: t.lifesteal || 0, regenPerSec: t.regenPerSec || 0,
    skillId: m.skillId, skillCdMs: Math.round(s.cdMs * (t.cdMul || 1)),
  };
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
  const isRandom = !key;
  if (isRandom) key = pick(Object.keys(table).filter(function (k) { return k !== m[field]; }));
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

function rollRarity(d) {
  d.pity++;
  d.pityEpic++;
  const minOrder = d.pity >= CFG.gacha.pityLegendary ? 3 : d.pityEpic >= CFG.gacha.pityEpic ? 2 : 0;
  const table = CFG.gacha.rarities;
  const keys = Object.keys(table).filter(function (k) { return table[k].order >= minOrder; });
  let roll = Math.random() * keys.reduce(function (s, k) { return s + table[k].rate; }, 0);
  let hit = keys[keys.length - 1];
  for (const k of keys) {
    roll -= table[k].rate;
    if (roll < 0) { hit = k; break; }
  }
  if (table[hit].order >= 2) d.pityEpic = 0;
  if (table[hit].order >= 3) d.pity = 0;
  return hit;
}

function doGacha(id, times, currency) {
  const p = PL[id], g = CFG.gacha, now = api.now();
  if (now < p.gachaUntil) return;
  const cost = currency === "gems" ? (times === 10 ? g.gemCost10 : g.gemCost1) : (times === 10 ? g.cost10 : g.cost1);
  const unit = currency === "gems" ? "ガチャ石" : "コイン";
  if (!spend(id, currency, cost)) {
    p.gachaUntil = now + g.cooldownMs;
    return notify(id, unit + "が足りません (必要 " + cost + " / 所持 " + p.d[currency] + ")", COL.bad);
  }
  p.gachaUntil = now + g.cooldownMs;
  const msg = ["ガチャ " + times + "回の結果\n"];
  const pulled = [];
  for (let i = 0; i < times; i++) {
    const rarity = rollRarity(p.d);
    const typeId = pick(MOBS_BY_RARITY[rarity]);
    const res = grantMob(id, typeId);
    pulled.push(rarity);
    msg.push({ str: "[" + g.rarities[rarity].name + "] " + CFG.mobs[typeId].name, style: { color: g.rarities[rarity].color } });
    msg.push(res.isNew ? " 新規入手\n" : " 所持済み: 欠片+1 (計" + res.mob.shards + ")\n");
    if (rarity === "mythic") mythicShow(id, CFG.mobs[typeId].name);
  }
  msg.push({ str: "Epic以上確定まで " + (g.pityEpic - p.d.pityEpic) + "回 / Legendary以上確定まで " + (g.pityLegendary - p.d.pity) + "回", style: { color: COL.dim } });
  savePlayer(id);   // 抽選結果は即保存 (入り直しによる引き直しを防ぐ)
  api.sendMessage(id, msg);
  playCapsules(pulled);
  updateHud(id);
  if (p.menu) renderMenu(id);
}

// 取り出し口にレア度色のカプセルを出して弾けさせる (同時20個まで)
function playCapsules(rarities) {
  if (!FIX.ready) return;
  const base = toWorld("lobby", CFG.areas.lobby.gacha);
  rarities.forEach(function (rarity, i) {
    later(i * 180, function () {
      const r = CFG.gacha.rarities[rarity];
      const spread = rarities.length > 1 ? (i % 5 - 2) * 0.42 : 0;
      const pos = [base[0] + spread, base[1] + 0.75, base[2] + 1.75];
      const id = meshCount("capsule") < 20
        ? makeMesh("capsule", "Box", { width: 0.42, height: 0.42, depth: 0.42, diffuseColor: r.rgb, emissiveColor: r.rgb }, pos)
        : null;
      safe("capsuleSound", function () {
        api.broadcastSound("pickUp", 0.6, 1 + r.order * 0.12, { playerIdOrPos: pos, maxHearDist: 18 });
      });
      later(450, function () {
        removeMesh(id);
        burst(pos, r.rgb, 14 + r.order * 12, 0.25);
        safe("capsuleSound", function () {
          api.broadcastSound(r.order >= 3 ? "trumpetFlare" : r.order === 2 ? "harp_pling" : "firecracker1", 0.7, 1, { playerIdOrPos: pos, maxHearDist: 20 });
        });
      });
    });
  });
}

function mythicShow(id, mobName) {
  api.broadcastMessage("[Mythic] " + api.getEntityName(id) + " が " + mobName + " を引き当てました!", { color: COL.gold, fontWeight: 700 });
  for (let i = 0; i < 8; i++) {
    later(i * 350, function () {
      if (!PL[id]) return;
      const pos = api.getPosition(id);
      burst([pos[0], pos[1] + 2.4, pos[2]], CFG.gacha.rarities.mythic.rgb, 40, 0.35, "glint");
    });
  }
}

// ============================================================
// 9. ロビーの設置物 (ガチャマシン / NPC / 看板 / 展示台)
// ============================================================
const FIX = { ready: false, gacha: {}, npcGear: null, npcEnchant: null, podium: [] };
const LOBBY_MARK = "Block of Moonstone";   // ガチャ台の真下。このブロックの有無で建築済みかを判断する

function gachaParts() {
  const c = {
    red: [205, 45, 55], dark: [35, 38, 52], gold: [255, 200, 60], white: [245, 245, 250],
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
    box(0.95, 0.75, 1.46, 0.12, 0.62, 0.1, c.white),      // ハンドル
    { type: "BloxdBlock", at: [0, 2.35, 0], opts: { blockName: "Glass", size: [2.4, 2, 2.4] } },   // ガラスケース
    box(0, 3.45, 0, 2.7, 0.2, 2.7, c.gold),               // 天板の縁
    box(0, 3.75, 0, 2.2, 0.4, 2.2, c.red),                // 屋根
    box(0, 4.2, 0, 0.6, 0.6, 0.6, c.gold, true),          // 頂上の飾り
  ];
  const order = ["common", "rare", "epic", "legendary", "mythic"];
  for (let i = 0; i < 12; i++) {                          // カプセル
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
  FIX.podium = [];
  const g = toWorld("lobby", L.gacha);
  gachaParts().forEach(function (part, i) {
    const id = makeMesh("fixture", part.type, part.opts, [g[0] + part.at[0], g[1] + part.at[1], g[2] + part.at[2]]);
    if (id === null) return;
    if (i < 11) {
      FIX.gacha[id] = true;
      setInteractAll(id, "ガチャを1回まわす (" + CFG.gacha.cost1 + "コイン)");
    }
    if (i === 10) setLabelAll(id, "モブガチャ", "右クリック 1回 / しゃがみ+右クリック 10連", COL.gold);
  });

  const npc = function (cfg, head, title, sub, prompt, color) {
    const id = makeMesh("fixture", "Person", { size: 1, pose: "standing", textures: { head: head } }, toWorld("lobby", cfg.pos), title);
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
    sign([gate.x + 0.5, 4.1, -13.9], [2.6, 0.5, 0.15], gate.color + " Concrete", (i + 1) + ". " + CFG.modes[gate.mode].name, "色の床に乗ると出撃");
  });
  L.podium.forEach(function (pos, i) {
    FIX.podium.push(sign([pos[0] - 1.6, pos[1] - 0.5, pos[2]], [0.1, 0.5, 1.4], ["Block of Gold", "Block of Iron", "Orange Baked Clay"][i], (i + 1) + "位", "集計は次回アップデートで開始", ["#ffd700", "#d8dee8", "#d99a5b"][i]));
  });
  FIX.ready = true;
}

// 第2回: 展示台の表示を差し替える。rank = 1 / 2 / 3
function setPodiumLabel(rank, title, subtitle) {
  const id = FIX.podium[rank - 1];
  if (id) setLabelAll(id, rank + "位 " + title, subtitle, COL.gold);
}

function tryCreateFixtures() {
  if (FIX.ready || BUILD) return;
  const m = toWorld("lobby", [0, 0, 0]);
  if (api.getBlock(m[0], m[1], m[2]) !== LOBBY_MARK) return;   // 未ロード("Unloaded")か未建築
  createFixtures();
}

function isGachaBlock(x, y, z) {
  const g = toWorld("lobby", CFG.areas.lobby.gacha);
  return typeof x === "number" && x >= g[0] - 1 && x <= g[0] && z >= g[2] - 1 && z <= g[2] && y >= g[1] && y <= g[1] + 3;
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
    r: function (x1, y1, z1, x2, y2, z2, block) {
      const lo = [Math.min(x1, x2), Math.min(y1, y2), Math.min(z1, z2)];
      const hi = [Math.max(x1, x2), Math.max(y1, y2), Math.max(z1, z2)];
      const key = lo.join() + "|" + hi.join() + "|" + block;
      if (seen[key]) return;          // 左右対称の処理で重なった同一指定は省く
      seen[key] = true;
      for (let y = lo[1]; y <= hi[1]; y += M[1]) {
        for (let x = lo[0]; x <= hi[0]; x += M[0]) {
          for (let z = lo[2]; z <= hi[2]; z += M[2]) {
            ops.push({
              area: areaKey, block: block,
              a: [o[0] + x, o[1] + y, o[2] + z],
              b: [o[0] + Math.min(x + M[0] - 1, hi[0]), o[1] + Math.min(y + M[1] - 1, hi[1]), o[2] + Math.min(z + M[2] - 1, hi[2])],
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
    B.r(-1, 1, -1, 0, 4, 0, "Invisible Solid");            // ガチャ台の当たり判定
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
    // 待機デッキ (北側の外。ここから試合を見下ろす)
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
  const keys = only ? [only] : Object.keys(PLANS);
  if (only && !PLANS[only]) return tell(id, "エリア名: " + Object.keys(PLANS).join(" / "), COL.bad);
  const ops = [];
  for (const k of keys) {
    const B = planner(k);
    PLANS[k](B);
    for (const op of B.ops) ops.push(op);
  }
  if (keys.indexOf("lobby") >= 0) {
    removeGroup("fixture");
    FIX.ready = false;
  }
  closeMenu(id);
  BUILD = { by: id, keys: keys, ops: ops, i: 0, area: null, stall: 0, retry: 0, failed: {}, nextReport: 0.25 };
  tell(id, "建築を開始します (" + keys.length + "エリア / " + ops.length + "工程)。自動で各エリアの上空へ移動します。", COL.info);
}

function buildTick() {
  const b = BUILD;
  if (!b) return;
  const online = PL[b.by] && api.playerIsInGame(b.by);
  if (b.i < b.ops.length) b.area = b.ops[b.i].area;
  // チャンクはプレイヤーの周囲だけ読み込まれるので、建築者を対象エリアの上空に留める
  if (online) {
    const v = toWorld(b.area, [0, CFG.build.viewHeight, 0]);
    api.setPosition(b.by, v[0], v[1], v[2]);
    api.setVelocity(b.by, 0, 0, 0);
  }
  const loaded = {};
  const isLoaded = function (x, y, z) {
    const k = Math.floor(x / 32) + "," + Math.floor(y / 32) + "," + Math.floor(z / 32);
    if (loaded[k] === undefined) loaded[k] = api.isBlockInLoadedChunk(x, y, z);
    return loaded[k];
  };
  for (let n = 0; n < CFG.build.opsPerTick && b.i < b.ops.length; n++) {
    const op = b.ops[b.i];
    if (op.area !== b.area || api.isNearInterrupt()) break;
    let ready = true;
    // 1工程は最大16x8x16なので、8つの角を見れば触れる全チャンクを確認できる
    for (let c = 0; c < 8 && ready; c++) {
      ready = isLoaded(c & 1 ? op.a[0] : op.b[0], c & 2 ? op.a[1] : op.b[1], c & 4 ? op.a[2] : op.b[2]);
    }
    if (!ready) {
      if (++b.stall < CFG.build.stallTicks) return;     // 読み込み待ち
      b.failed[op.area] = true;
      while (b.i < b.ops.length && b.ops[b.i].area === op.area) b.i++;   // このエリアは諦めて次へ
      b.stall = 0;
      break;
    }
    b.stall = 0;
    try {
      api.setBlockRect(op.a, op.b, op.block);
      b.i++;
      b.retry = 0;
    } catch (e) {
      if (++b.retry >= 3) {
        b.failed[op.area] = true;
        api.log("[MPP] build " + op.area + " " + op.block + ": " + e);
        b.i++;
        b.retry = 0;
      }
      break;
    }
  }
  if (online && b.i / b.ops.length >= b.nextReport && b.i < b.ops.length) {
    tell(b.by, "建築 " + Math.floor(b.i / b.ops.length * 100) + "%", COL.dim);
    b.nextReport += 0.25;
  }
  if (b.i >= b.ops.length) finishBuild(b, online);
}

function finishBuild(b, online) {
  BUILD = null;
  const built = getBuilt();
  const failed = Object.keys(b.failed);
  for (const k of b.keys) if (!b.failed[k]) built[k] = 1;
  safe("saveBuilt", function () { api.setLobbyDbValue(CFG.save.builtKey, JSON.stringify(built)); });
  if (!online) return;
  if (built.lobby) toLobby(b.by);
  if (failed.length) tell(b.by, "未完了のエリア: " + failed.join(", ") + "。!buildworld <エリア名> でやり直せます。", COL.bad);
  else tell(b.by, "建築が完了しました。", COL.ok);
}

// ============================================================
// 11. 移動とバトルモードの接続口
// ============================================================
// 第2回: registerMode("ffa1", { onEnter, onLeave, onTick, onRespawn, allowDamage }) で接続する
//   onEnter(id)                    ゲートに乗ったとき。出現位置への移動もここで行う
//   onLeave(id)                    ロビーへ戻る / 退出するとき
//   onTick(ms)                     毎tick
//   onRespawn(id) -> [x, y, z]     復活位置
//   allowDamage(attacker, victim)  true で対人ダメージ許可 (未接続の場所はすべて無効)
const MODE_HANDLERS = {};
function registerMode(modeKey, handler) { MODE_HANDLERS[modeKey] = handler; }

function playerMode(id) { return PL[id] && PL[id].mode ? MODE_HANDLERS[PL[id].mode] : null; }

function leaveMode(id) {
  const h = playerMode(id);
  if (h && h.onLeave) safe("onLeave", function () { h.onLeave(id); });
  if (PL[id]) PL[id].mode = null;
}

function toLobby(id) {
  leaveMode(id);
  closeMenu(id);
  const L = CFG.areas.lobby;
  const s = toWorld("lobby", L.spawn);
  api.setPosition(id, s[0], s[1], s[2]);
  api.setCameraDirection(id, L.look);
}

function enterMode(id, modeKey) {
  const mode = CFG.modes[modeKey], h = MODE_HANDLERS[modeKey];
  if (!getBuilt()[mode.area]) return tell(id, mode.name + " はまだ建築されていません。", COL.bad);
  closeMenu(id);
  if (h) {
    if (getParty(id, mode.party).length < mode.party) {
      return tell(id, "相棒モブを" + mode.party + "体編成してください (!menu)", COL.bad);
    }
    PL[id].mode = modeKey;
    return safe("onEnter", function () { h.onEnter(id); });
  }
  const e = toWorld(mode.area, CFG.areas[mode.area].entry);
  api.setPosition(id, e[0], e[1], e[2]);
  tell(id, mode.name + ": バトルは次回アップデートで開放します。今は下見ができます (!lobby で戻る)", COL.info);
}

function gateAt(x, y, z) {
  const L = CFG.areas.lobby, o = L.origin;
  if (Math.abs(y - o[1]) > 1 || z < o[2] + L.gatePadZ[0] || z > o[2] + L.gatePadZ[1]) return null;
  return L.gates.find(function (g) { return Math.abs(x - (o[0] + g.x)) <= 1; }) || null;
}

// ============================================================
// 12. 目の前に開く3D育成メニュー (本人だけに表示)
// ============================================================
// 操作は3通り: 3Dボタンを右クリック / チャットで番号 / !close
const MENU_BLOCKS = { hp: "Red Concrete", atk: "Orange Concrete", def: "Light Blue Concrete", spd: "Lime Concrete" };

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
    p.menu.announce = true;
  };
}
const MOB_PREV = { label: "前のモブ", run: function (id, p) { cycleMob(p, -1); } };
const MOB_NEXT = { label: "次のモブ", run: function (id, p) { cycleMob(p, 1); } };

// 各ページは { title, note, items } を返す。items の並びがそのまま番号 1〜9 になる
const PAGES = {
  home: function () {
    return {
      title: "育成メニュー", note: "番号ボタンを右クリック / チャットで番号入力",
      items: [
        { label: "モブを選ぶ", run: goPage("mobs") },
        { label: "パーティ編成", run: goPage("party") },
        { label: "レベルアップ", run: goPage("level") },
        { label: "限界突破", run: goPage("limit") },
        { label: "特性の変更", run: goPage("trait") },
        { label: "能力値ステ振り", run: goPage("stats") },
        { label: "必殺技の変更", run: goPage("skill") },
        { label: "装備とエンチャント", run: function (id) { openShopAt(id, "mpp_gear"); } },
      ],
    };
  },
  mobs: function (p) {
    const n = CFG.menu.mobsPerPage, list = p.d.mobs;
    const pages = Math.max(1, Math.ceil(list.length / n));
    p.menu.scroll = clamp(p.menu.scroll, 0, pages - 1);
    const items = list.slice(p.menu.scroll * n, (p.menu.scroll + 1) * n).map(function (m) {
      return { label: mobTitle(m), on: m.uid === p.sel, run: function (id, q) { q.sel = m.uid; } };
    });
    if (pages > 1) {
      items.push({ label: "ページ切替 " + (p.menu.scroll + 1) + "/" + pages, run: function (id, q) { q.menu.scroll = (q.menu.scroll + 1) % pages; } });
    }
    return { title: "モブを選ぶ", note: "所持 " + list.length + " / " + Object.keys(CFG.mobs).length + "種", items: items };
  },
  party: function (p, m) {
    const d = p.d;
    const names = function (a) { return a.map(function (x) { return CFG.mobs[x.typeId].name; }).join(" と ") || "なし"; };
    const in1 = d.party1 === m.uid, in2 = d.party2.indexOf(m.uid) >= 0;
    const two = d.party2.map(function (u) { return findMob(d, u); }).filter(Boolean);
    return {
      title: "パーティ編成", note: "1体用: " + names([findMob(d, d.party1)].filter(Boolean)) + "\n2体用: " + names(two),
      items: [
        { label: "1体用にセット", on: in1, run: function (id) { d.party1 = m.uid; markDirty(id); sound(id, "uiClick"); } },
        { label: "1体用から外す", run: function (id) { if (in1) { d.party1 = null; markDirty(id); } } },
        {
          label: "2体用に入れる", on: in2, run: function (id) {
            if (in2) return;
            if (d.party2.length >= 2) d.party2.shift();   // 満員なら先に入れた方と交代
            d.party2.push(m.uid);
            markDirty(id);
            sound(id, "uiClick");
          },
        },
        { label: "2体用から外す", run: function (id) { d.party2 = d.party2.filter(function (u) { return u !== m.uid; }); markDirty(id); } },
        MOB_PREV, MOB_NEXT,
      ],
    };
  },
  level: function (p, m) {
    const max = m.lv >= CFG.growth.maxLv;
    return {
      title: "レベルアップ", note: max ? "最大レベルです" : "次のLvまで " + levelCost(m.lv) + "コイン (所持 " + p.d.coins + ")",
      items: [
        { label: "Lv +1", run: function (id) { levelUp(id, m, 1); } },
        { label: "Lv +10", run: function (id) { levelUp(id, m, 10); } },
        { label: "上げられるだけ", run: function (id) { levelUp(id, m, CFG.growth.maxLv); } },
        MOB_PREV, MOB_NEXT,
      ],
    };
  },
  limit: function (p, m) {
    const need = shardNeed(m);
    return {
      title: "限界突破", note: need ? "★" + m.stars + " → ★" + (m.stars + 1) + "  欠片 " + m.shards + "/" + need : "★5 (最大)",
      items: [{ label: "限界突破する", run: function (id) { limitBreak(id, m); } }, MOB_PREV, MOB_NEXT],
    };
  },
  trait: function (p, m) {
    const items = Object.keys(CFG.traits).map(function (k) {
      return { label: CFG.traits[k].name + " " + CFG.traits[k].desc, on: m.traitId === k, run: function (id) { setMobChoice(id, m, "traitId", k); } };
    });
    items.push({ label: "[ランダム決定]", run: function (id) { setMobChoice(id, m, "traitId"); } }, MOB_PREV, MOB_NEXT);
    return { title: "特性の変更", note: "いつでも無料で変更できます", items: items };
  },
  stats: function (p, m) {
    const step = p.menu.step, amount = step || m.statPoints;
    const items = STAT_KEYS.map(function (k) {
      return { label: STAT_NAMES[k] + " +" + (step || "全部") + " (現在" + m.stats[k] + ")", run: function (id) { addStat(id, m, k, amount); } };
    });
    items.push(
      { label: "振る量: " + (step || "全部"), run: function (id, q) { q.menu.step = step === 1 ? 10 : step === 10 ? 0 : 1; } },
      { label: "[ランダム振り分け]", run: function (id) { randomStats(id, m); } },
      { label: "リセット", run: function (id) { resetStats(id, m); } },
      MOB_PREV, MOB_NEXT);
    return { title: "能力値ステ振り", note: "残りポイント " + m.statPoints, items: items };
  },
  skill: function (p, m) {
    const items = Object.keys(CFG.skills).map(function (k) {
      return { label: CFG.skills[k].name + " " + CFG.skills[k].desc, on: m.skillId === k, run: function (id) { setMobChoice(id, m, "skillId", k); } };
    });
    items.push({ label: "[ランダム決定]", run: function (id) { setMobChoice(id, m, "skillId"); } }, MOB_NEXT);
    return { title: "必殺技の変更", note: "いつでも無料で変更できます", items: items };
  },
};

function currentPage(p) {
  const m = selectedMob(p);
  if (!m && p.menu.page !== "home" && p.menu.page !== "mobs") p.menu.page = "home";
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

function openMenu(id) {
  const p = PL[id];
  if (!p || (BUILD && BUILD.by === id)) return;
  closeMenu(id);
  const pos = api.getPosition(id);
  const f = chooseFacing(pos, api.getPlayerFacingInfo(id).dir);
  p.menu = { page: "home", scroll: 0, step: 1, announce: true, anchor: pos, f: f, ui: null };
  api.setCameraDirection(id, [f[0], 0, f[1]]);
  p.menu.ui = safe("menuMeshes", function () { return createMenuMeshes(id, p.menu); }) || null;
  if (!p.menu.ui) {
    removeGroup("menu:" + id);
    tell(id, "今は3D表示が混み合っています。チャットの番号で操作してください。", COL.info);
  }
  sound(id, "rpgBookOpen");
  renderMenu(id);
}

function closeMenu(id) {
  const p = PL[id];
  if (p) p.menu = null;
  removeGroup("menu:" + id);
}

// パネル上の位置 (右, 上, 手前) をワールド座標に直す
function panelPos(menu, r, u, near) {
  const f = menu.f, a = menu.anchor, C = CFG.menu;
  const dist = C.dist - near;
  return [a[0] + f[0] * dist + f[1] * r, a[1] + C.centerY + u, a[2] + f[1] * dist - f[0] * r];
}
function panelSize(menu, w, h, d) { return menu.f[0] !== 0 ? [d, h, w] : [w, h, d]; }

const BTN_W = 0.34;
const BAR = { left: -2.2, width: 1.2, top: -0.35, gap: 0.27 };

// 失敗したら null (呼び出し側がグループごと削除する)
function createMenuMeshes(id, menu) {
  const C = CFG.menu, group = "menu:" + id;
  const NEEDED = 22;
  if (meshCount("menu:") + NEEDED > C.meshBudget) return null;
  let ok = true;
  const add = function (type, opts, r, u, near) {
    if (!ok) return null;
    const e = makeMesh(group, type, opts, panelPos(menu, r, u, near));
    if (e === null) { ok = false; return null; }
    // 先に全員 (後から来る人も含む) へ非表示にしてから、本人だけ表示に戻す
    api.setTargetedPlayerSettingForEveryone(e, "canSee", false, true);
    api.setOtherEntitySetting(id, e, "canSee", true);
    return e;
  };
  const block = function (name, r, u, near, w, h, d) {
    return add("BloxdBlock", { blockName: name, size: panelSize(menu, w, h, d) }, r, u, near);
  };
  const ui = { bars: {}, model: [], buttons: [], info: null };
  block("Black Concrete", 0, 0, 0, C.width, C.height, 0.06);                          // 背面
  block("Block of Gold", 0, C.height / 2, 0.04, C.width + 0.1, 0.08, 0.14);           // 枠 (上)
  block("Block of Gold", 0, -C.height / 2, 0.04, C.width + 0.1, 0.08, 0.14);          // 枠 (下)
  ui.info = block("Block of Gold", BAR.left + BAR.width / 2, 0.02, 0.08, BAR.width, 0.04, 0.06);
  STAT_KEYS.forEach(function (k, i) {
    ui.bars[k] = block(MENU_BLOCKS[k], BAR.left + 0.5, BAR.top - i * BAR.gap, 0.1, 1, 0.1, 0.08);
  });
  for (let i = 0; i < 4; i++) ui.model.push(add("Box", { width: 0.2, height: 0.2, depth: 0.2, diffuseColor: [128, 128, 128] }, 0, 0, 0.35));
  for (let i = 0; i < 10; i++) {    // 0〜8 = 番号1〜9、9 = 番号0 (戻る)
    const col = i < 5 ? 0 : 1, row = i % 5;
    ui.buttons.push(block(i === 9 ? "Red Concrete" : "Light Blue Concrete", 0.55 + col * 1.2, 0.95 - row * 0.5, 0.12, BTN_W, 0.12, 0.12));
  }
  return ok ? ui : null;
}

// モブの簡易模型: 体 / 頭 / 差し色 / 足元 の4個
const MODEL_SHAPES = {
  // [右, 上, 手前, 幅, 高さ, 奥行]
  beast: [[0, 0, 0, 0.62, 0.32, 0.3], [-0.38, 0.17, 0, 0.28, 0.28, 0.28], [-0.55, 0.12, 0, 0.1, 0.12, 0.14], [0, -0.24, 0, 0.5, 0.18, 0.22]],
  human: [[0, 0, 0, 0.32, 0.4, 0.18], [0, 0.34, 0, 0.27, 0.27, 0.27], [0, 0.03, 0, 0.56, 0.13, 0.13], [0, -0.32, 0, 0.26, 0.26, 0.16]],
  golem: [[0, 0.02, 0, 0.58, 0.46, 0.34], [0, 0.38, 0, 0.26, 0.24, 0.26], [0, 0, 0, 0.86, 0.2, 0.2], [0, -0.32, 0, 0.42, 0.22, 0.24]],
};

function renderModel(id, menu, m) {
  const def = m ? CFG.mobs[m.typeId] : null;
  menu.ui.model.forEach(function (e, i) {
    api.setOtherEntitySetting(id, e, "canSee", !!def);
    if (!def) return;
    const s = MODEL_SHAPES[def.shape][i];
    const size = panelSize(menu, s[3], s[4], s[5]);
    api.updateMeshEntity(e, "Box", { width: size[0], height: size[1], depth: size[2], diffuseColor: def.look[[0, 1, 2, 0][i]] });
    const pos = panelPos(menu, -0.45 + s[0] * 0.8, -0.72 + s[1], 0.35 + s[2]);
    api.setPosition(e, pos[0], pos[1], pos[2]);
  });
}

function tagInfo(text, color, bg) {
  return {
    backgroundColor: bg || "rgba(15, 18, 30, 0.75)",
    content: [{ str: text, style: { color: color, fontSize: "14px" } }],
    healthbar: { display: "never" },
  };
}

function renderMenu(id) {
  const p = PL[id];
  if (!p || !p.menu) return;
  const menu = p.menu, page = currentPage(p), m = selectedMob(p);
  if (menu.announce) {
    menu.announce = false;
    tell(id, "--- " + page.title + " ---\n" + page.items.map(function (it, i) { return (i + 1) + ": " + it.label; }).join("\n") +
      "\n0: " + (menu.page === "home" ? "閉じる" : "戻る"), COL.info);
  }
  if (!menu.ui) {   // メッシュなし: チャットで現在の状態だけ伝える
    tell(id, (m ? mobTitle(m) + " / " : "") + page.note, COL.dim);
    return;
  }
  safe("renderMenu", function () {
    const content = [{ str: page.title + "\n", style: { color: COL.gold, fontSize: "20px" } }];
    if (m) {
      const def = CFG.mobs[m.typeId], r = CFG.gacha.rarities[def.rarity];
      content.push({ icon: "Caught Mob " + def.type.replace(/ /g, "_") + " Default", style: { fontSize: "30px" } });
      content.push({ str: " " + mobTitle(m) + " [" + r.name + "]\n", style: { color: r.color, fontSize: "16px" } });
      content.push({ str: "特性 " + CFG.traits[m.traitId].name + " / 必殺技 " + CFG.skills[m.skillId].name + "\n", style: { color: COL.white, fontSize: "14px" } });
    } else {
      content.push({ str: "モブ未所持。中央のガチャで仲間を増やそう\n", style: { color: COL.white, fontSize: "14px" } });
    }
    content.push({ str: page.note, style: { color: COL.info, fontSize: "14px" } });
    api.setOtherEntitySetting(id, menu.ui.info, "multilineTextBox", {
      content: content, backgroundColor: "rgba(15, 18, 30, 0.85)", animateIn: false, visibleThroughWalls: true,
    });

    const stats = m ? getMobStats(m) : null;
    STAT_KEYS.forEach(function (k, i) {
      const e = menu.ui.bars[k];
      const w = Math.max(0.05, BAR.width * (stats ? clamp(stats[k] / CFG.growth.barMax[k], 0, 1) : 0));
      api.updateMeshEntity(e, "BloxdBlock", { blockName: MENU_BLOCKS[k], size: panelSize(menu, w, 0.1, 0.08) });
      const pos = panelPos(menu, BAR.left + w / 2, BAR.top - i * BAR.gap, 0.1);
      api.setPosition(e, pos[0], pos[1], pos[2]);
      api.setOtherEntitySettings(id, e, {
        canSee: !!stats, nameTagInfo: stats ? tagInfo(STAT_NAMES[k] + " " + stats[k], COL.white) : null,
      });
    });
    renderModel(id, menu, m);

    menu.ui.buttons.forEach(function (e, i) {
      const item = i === 9 ? { label: menu.page === "home" ? "閉じる" : "戻る" } : page.items[i];
      api.setOtherEntitySettings(id, e, item
        ? {
          canSee: true, interactable: true, interactionPrompt: item.label,
          nameTagInfo: tagInfo((i === 9 ? 0 : i + 1) + " " + item.label, item.on ? COL.ok : COL.white, item.on ? "rgba(20, 70, 40, 0.85)" : null),
        }
        : { canSee: false, interactable: false, interactionPrompt: null, nameTagInfo: null });
    });
  });
}

function pressMenu(id, number) {
  const p = PL[id];
  if (!p || !p.menu) return;
  if (number === 0) {
    if (p.menu.page === "home") {
      sound(id, "rpgBookClose");
      return closeMenu(id);
    }
    p.menu.page = "home";
    p.menu.announce = true;
    return renderMenu(id);
  }
  const page = currentPage(p), item = page.items[number - 1];
  if (!item) return tell(id, "その番号はありません", COL.bad);
  if (!selectedMob(p) && p.menu.page === "home" && number <= 7) {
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
  const where = p.mode ? CFG.modes[p.mode].name : p.area ? CFG.areas[p.area].name : "フィールド";
  const lines = [
    ["MOB PARTNER PVP", COL.gold],
    ["コイン " + d.coins + "  ガチャ石 " + d.gems, COL.white],
    ["武器 " + CFG.weapons[d.weaponTier].name + " (T" + d.weaponTier + ")", "#ffb066"],
    ["防具 " + CFG.armors[d.armorTier].name + " (T" + d.armorTier + ")", "#9fd8ff"],
    ["1体用 " + names(1), COL.ok],
    ["2体用 " + names(2), COL.ok],
    ["現在地 " + where, COL.dim],
  ];
  const sig = JSON.stringify(lines);
  if (sig === p.hudSig) return;
  safe("hud", function () {
    api.setClientOption(id, "RightInfoText", lines.map(function (l, i) {
      return { str: l[0] + (i < lines.length - 1 ? "\n" : ""), style: { color: l[1] } };
    }));
    p.hudSig = sig;
  });
}

// ============================================================
// 14. チャットコマンド
// ============================================================
const COMMANDS = {
  help: function (id) {
    tell(id, "!menu 育成メニュー / !close 閉じる / !gacha 1回 / !gacha10 10連 / !gear 装備強化 / !enchant エンチャント / !lobby ロビーへ", COL.info);
    if (isAdmin(id)) tell(id, "管理者: !buildworld [エリア名] / !addcoins 数 / !addgems 数", COL.dim);
  },
  menu: function (id) { openMenu(id); },
  close: function (id) { closeMenu(id); },
  gacha: function (id) { doGacha(id, 1, "coins"); },
  gacha10: function (id) { doGacha(id, 10, "coins"); },
  gear: function (id) { openShopAt(id, "mpp_gear"); },
  enchant: function (id) { openShopAt(id, "mpp_enchant"); },
  lobby: function (id) {
    if (!getBuilt().lobby) return tell(id, "ロビーはまだ建築されていません。", COL.bad);
    toLobby(id);
  },
};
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
    COMMANDS[name](id, parts[1]);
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
// 15. コールバック
// ============================================================
function setupPlayer(id, joined) {
  const p = loadPlayer(id);
  const admin = isAdmin(id);
  safe("options", function () {
    api.setClientOptions(id, {
      canChange: admin, canCraft: false, inventoryItemsMoveable: admin, fallDamage: false, showProgressBar: false,
    });
  });
  safe("gear", function () { givePlayerGear(id); });
  refreshShop(id);
  if (joined) {
    if (getBuilt().lobby) safe("spawn", function () { toLobby(id); });
    tell(id, "MOB PARTNER PVP へようこそ。本のアイテムか !menu で育成メニュー、!help で操作一覧。", COL.gold);
  }
  if (admin && !getBuilt().lobby) tell(id, "ロビーが未建築です。!buildworld で全エリアを自動建築します。", COL.info);
  p.area = safe("area", function () { return areaAt(api.getPosition(id)); }) || null;
  updateHud(id);
}

onPlayerJoin = (id) => { safe("join", function () { setupPlayer(id, true); }); };

onPlayerLeave = (id) => {
  leaveMode(id);
  savePlayer(id);
  closeMenu(id);
  delete PL[id];
};

function secondTick() {
  const now = api.now();
  // World Code を保存し直した直後は onPlayerJoin が来ないことがあるので、ここでも拾う
  for (const id of api.getPlayerIds()) if (!PL[id]) safe("late", function () { setupPlayer(id, false); });
  for (const id of Object.keys(PL)) {
    safe("second", function () {
      const p = PL[id];
      if (!api.playerIsInGame(id)) return onPlayerLeave(id);   // 退出処理の取りこぼし対策
      if (p.dirtyAt && now - p.dirtyAt >= CFG.save.debounceMs) savePlayer(id);
      const pos = api.getPosition(id);
      p.area = areaAt(pos);
      const floorY = CFG.areas.lobby.origin[1];
      if (!p.area && getBuilt().lobby && !isAdmin(id) && pos[1] < floorY - CFG.voidDepth) toLobby(id);
      if (p.menu) {
        const a = p.menu.anchor;
        if (Math.hypot(pos[0] - a[0], pos[1] - a[1], pos[2] - a[2]) > CFG.menu.closeDist) closeMenu(id);
      }
      updateHud(id);
    });
  }
  sweepMeshes();
  safe("fixtures", tryCreateFixtures);
}

tick = (ms) => {
  tickCount++;
  const now = api.now();
  for (let i = TIMERS.length - 1; i >= 0; i--) {
    if (TIMERS[i].at <= now) safe("timer", TIMERS.splice(i, 1)[0].fn);
  }
  if (BUILD) safe("build", buildTick);
  for (const k in MODE_HANDLERS) {
    if (MODE_HANDLERS[k].onTick) safe("mode " + k, function () { MODE_HANDLERS[k].onTick(ms); });
  }
  if (tickCount % 20 === 0) safe("secondTick", secondTick);
};

onPlayerChat = (id, message) => {
  if (safe("chat", function () { return handleChat(id, message); })) return false;
};

onPlayerAltAction = (id, x, y, z, block, targetEId) => {
  const p = PL[id];
  if (!p) return;
  // 押しっぱなしは 50〜150ms ごとに届くため、連続した入力は最初の1回だけ通す
  const now = api.now(), held = now - p.lastAlt < 220;
  p.lastAlt = now;
  if (held) return;
  safe("alt", function () {
    if (p.menu && p.menu.ui && targetEId) {
      const i = p.menu.ui.buttons.indexOf(targetEId);
      if (i >= 0) return pressMenu(id, i === 9 ? 0 : i + 1);
    }
    if ((targetEId && FIX.gacha[targetEId]) || (FIX.ready && !targetEId && isGachaBlock(x, y, z))) {
      return doGacha(id, api.isPlayerCrouching(id) ? 10 : 1, "coins");
    }
    if (targetEId && targetEId === FIX.npcGear) return openShopAt(id, "mpp_gear");
    if (targetEId && targetEId === FIX.npcEnchant) return openShopAt(id, "mpp_enchant");
    const item = api.getHeldItem(id);
    if (!item || item.name !== CFG.menuItem) return;
    if (!p.menu) return openMenu(id);
    // ボタンの隙間を押しただけで閉じないよう、パネルの方を向いている間は無視する
    const dir = api.getPlayerFacingInfo(id).dir;
    if (dir[0] * p.menu.f[0] + dir[2] * p.menu.f[1] < 0.5) closeMenu(id);
  });
};

onPlayerBoughtShopItem = (id, category, key) => {
  if (PL[id]) safe("shopBuy", function () { handleShopBuy(id, category, key); });
};

onBlockStandStart = (id, x, y, z) => {
  const p = PL[id];
  if (!p || p.mode || (BUILD && BUILD.by === id)) return;
  const gate = gateAt(x, y, z);
  if (!gate || api.now() < p.gateUntil) return;
  p.gateUntil = api.now() + 1500;
  safe("gate", function () { enterMode(id, gate.mode); });
};

onPlayerDamagingOtherPlayer = (attacker, victim) => {
  const h = playerMode(attacker);
  const ok = h && h.allowDamage && PL[victim] && PL[victim].mode === PL[attacker].mode &&
    safe("allowDamage", function () { return h.allowDamage(attacker, victim); });
  if (!ok) return "preventDamage";
};

onRespawnRequest = (id) => {
  const h = playerMode(id);
  later(300, function () { if (PL[id]) givePlayerGear(id); });
  const pos = h && h.onRespawn ? safe("onRespawn", function () { return h.onRespawn(id); }) : null;
  if (pos) return pos;
  if (getBuilt().lobby) return toWorld("lobby", CFG.areas.lobby.spawn);
};

onPlayerDropItem = () => "preventDrop";
onPlayerKilledOtherPlayer = () => "keepInventory";
onMobKilledPlayer = () => "keepInventory";
doPeriodicSave = () => { saveAll(); };
onClose = () => { saveAll(); };

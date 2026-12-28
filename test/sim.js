// Bloxd の api を模したシミュレーター。使い方: node test/sim.js <Bloxdy/code-api を clone したフォルダ>
// 公式ドキュメントにない API / ブロック / アイテム / 音 / 設定名を使うとエラーになる
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const DOC = process.argv[2];
if (!DOC) { console.error("usage: node test/sim.js <path to code-api>"); process.exit(2); }
const read = (f) => fs.readFileSync(path.join(DOC, f), "utf8");
const heads = (f) => new Set([...read(f).matchAll(/^## (\S+)\s*$/gm)].map((m) => m[1]));
const names = (f) => new Set(read(f).split("\n").filter((l) => l && l[0] !== "#").map((l) => l.replace(/ \[[^\]]*\]$/, "").trim()));
const ticks = (f) => new Set([...read(f).matchAll(/`([^`\n]+)`/g)].map((m) => m[1]));

const API = heads("API_REFERENCE.md");
// 見出しにはなく公式のサンプルコードにだけ出てくる関数 (api.log など) も実在扱いにする
for (const f of ["API_REFERENCE.md", "SNIPPETS.md"]) for (const m of read(f).matchAll(/\bapi\.(\w+)\(/g)) API.add(m[1]);
const CALLBACKS = heads("CALLBACKS.md");
const OPTIONS = heads("CLIENT_OPTIONS.md"), SETTINGS = heads("ENTITY_SETTINGS.md");
const BLOCKS = names("BLOCK_NAMES.txt"), ITEMS = names("ITEM_NAMES.txt");
const SOUNDS = ticks("SOUNDS_AND_MUSIC.md"), PARTICLES = ticks("PARTICLES.md");
const SKINS = read("SKINS_AND_POSES.md");
const ICONS = new Set(read("ICONS.md").split("\n").map((l) => l.trim()));
const MOB_SET = heads("MOB_SETTINGS.md"), AI_STATES = ticks("MOB_SETTINGS.md");
const EFFECTS = new Set([...read("CALLBACKS.md").match(/`("Damage" .*?)`/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]));
const MOBS = new Set([...read("MOB_SETTINGS.md").matchAll(/^([A-Z0-9][\w ]*): "default"/gm)].map((m) => m[1]));
const src = fs.readFileSync(path.join(__dirname, "..", "index.js"), "utf8");

const blockOk = (n) => { assert(n === "Air" || BLOCKS.has(n.split("|meta")[0]), "unknown block: " + n); return n; };
const itemOk = (n) => { assert(n === "Air" || ITEMS.has(n) || BLOCKS.has(n), "unknown item: " + n); return n; };
const iconOk = (n) => assert(ICONS.has(n) || ITEMS.has(n) || BLOCKS.has(n), "unknown icon: " + n);
const soundOk = (n) => assert([...SOUNDS].some((s) => s.startsWith(n)), "unknown sound: " + n);
function textOk(t) {
  for (const x of Array.isArray(t) ? t : [t]) {
    if (typeof x === "string") assert(!/\p{Emoji_Presentation}|\uFE0F/u.test(x), "emoji: " + x);
    else if (x && x.icon) iconOk(x.icon);
    else { assert(x && typeof x.str === "string", "bad text part"); textOk(x.str); }
  }
}

function makeWorld() {
  const w = {
    now: 1000, nextId: 1, players: {}, mesh: {}, blocks: new Map(), db: {}, lobbyDb: {}, chat: [], logs: [], calls: {},
    maxMesh: 0, maxSetPerTick: 0, setThisTick: 0, failDelete: false, throwLoad: false, alwaysLoaded: false, shopOpen: [], g: null, mobs: {}, mobCap: 999, effects: [], native: true, bigTexts: [],
  };
  const P = (id) => { assert(w.players[id], "no such player " + id); return w.players[id]; };
  const E = (id) => { const e = w.players[id] || w.mesh[id] || w.mobs[id]; assert(e, "no such entity " + id); return e; };
  const setting = (viewer, e, k, v) => {
    assert(SETTINGS.has(k), "unknown entity setting " + k);
    if (k === "nameTagInfo" && v && w.rejectTag && v.content[0].str === w.rejectTag) throw new Error("rejected");
    if (k === "nameTagInfo" && v) { for (const c of v.content) if (c.style) assert(!("fontWeight" in c.style), "名札の太さ指定は使わない"); for (const c of v.content) if (c.str) assert(/^(#|rgb)/.test(c.style.color), "文字色がない " + c.str); textOk(v.content); textOk(v.subtitle || []); }
    if (k === "multilineTextBox" && v) textOk(v.content);
    if (k === "interactionPrompt" && v) textOk(v);
    if (k === "lobbyLeaderboardValues") for (const c in v) assert(P(e).opts.lobbyLeaderboardInfo[c], "column " + c);
    const x = E(e); x.per = x.per || {}; (x.per[viewer] = x.per[viewer] || {})[k] = v;
  };
  const key = (x, y, z) => x + "," + y + "," + z;
  const loaded = (x, y, z) => w.alwaysLoaded || Object.values(w.players).some((p) => ["0", "1", "2"].every((i) =>
    Math.abs(Math.floor(p.pos[i] / 32) - Math.floor([x, y, z][i] / 32)) <= 2));
  const meshOpts = (type, o) => {
    if (type === "BloxdBlock") { blockOk(o.blockName); assert([].concat(o.size).every((n) => n > 0)); }
    else if (type === "Box") assert(o.width > 0 && o.height > 0 && o.depth > 0 && o.diffuseColor.length === 3);
    else if (type === "Person") for (const k in o.textures) assert(SKINS.includes(o.textures[k]) && !/_none$/.test(o.textures[k]));
    else assert.fail("mesh type " + type);
  };
  const L = (id) => { const l = w.players[id] || w.mobs[id]; assert(l, "no such lifeform " + id); return l; };
  const cb = (name, ...a) => (w.g[name] ? w.g[name](...a) : undefined);
  const maxHp = (id) => (w.players[id] ? w.players[id].opts.maxHealth || 100 : w.mobs[id].set.maxHealth || 100);
  // ダメージ -> コールバック -> 死亡 までの本家の流れをまねる。attacker は player か mob
  const damage = (attacker, victim, amount) => {
    const v = L(victim), byMob = !!w.mobs[attacker];
    if (v.hp <= 0) return false;
    const name = w.players[victim] ? (byMob ? "onMobDamagingPlayer" : "onPlayerDamagingOtherPlayer") : (byMob ? "onMobDamagingOtherMob" : "onPlayerDamagingMob");
    const r = cb(name, attacker, victim, amount, "x");
    if (r === "preventDamage") return false;
    if (typeof r === "number") amount = r;
    assert(Number.isFinite(amount) && amount > 0, "damage " + amount);
    v.hp -= amount; (w.hits = w.hits || []).push([attacker, victim, amount]);
    if (v.hp > 0) return true;
    v.hp = 0;
    if (w.players[victim]) {
      v.diedAt = w.now; if (w.killCallbacks !== false) assert.strictEqual(cb(byMob ? "onMobKilledPlayer" : "onPlayerKilledOtherPlayer", attacker, victim, amount, "x"), "keepInventory");
    } else {
      cb(byMob ? "onMobKilledOtherMob" : "onPlayerKilledMob", attacker, victim, amount, "x");
      delete w.mobs[victim]; cb("onMobDespawned", victim);
    }
    return true;
  };
  w.damage = damage; w.maxHp = maxHp;
  const impl = {
    isAlive: (id) => !!(w.players[id] || w.mobs[id]) && L(id).hp > 0,
    getHealth: (id) => L(id).hp,
    setHealth: (id, h, who, inc) => { assert(h > 0 && Number.isFinite(h)); assert(inc || h <= maxHp(id) || h === L(id).hp, "over max " + h); L(id).hp = h; return true; },
    applyHealthChange: (id, n) => { assert(Number.isInteger(n)); const l = L(id); if (l.hp > 0) l.hp = Math.min(maxHp(id), l.hp + n); return true; },
    forceRespawn: (id, pos) => { const p = P(id); p.hp = maxHp(id); p.pos = pos.slice(); },
    getMobIds: () => Object.keys(w.mobs),
    attemptSpawnMob: (type, x, y, z, o) => {
      assert(MOBS.has(type), "mob " + type); if (o.name !== undefined) textOk(o.name); assert([x, y, z].every(Number.isFinite));
      if (Object.keys(w.mobs).length >= w.mobCap || cb("onWorldAttemptSpawnMob", type, x, y, z) === "preventSpawn") return null;
      const id = "m" + w.nextId++; w.mobs[id] = { type, pos: [x, y, z], hp: 50, set: {}, per: {}, all: {}, ai: null }; w.maxMobs = Math.max(w.maxMobs || 0, Object.keys(w.mobs).length); return id;
    },
    despawnMob: (id) => { if (w.failDespawn) throw new Error("despawn failed"); if (w.mobs[id]) { delete w.mobs[id]; cb("onMobDespawned", id); } },
    setMobSetting: (id, k, v) => { assert(w.mobs[id]); assert(MOB_SET.has(k), "mob setting " + k); w.mobs[id].set[k] = v; },
    getMobSetting: (id, k) => { assert(MOB_SET.has(k)); return w.mobs[id].set[k]; },
    setMobAiState: (id, st, params, o) => { assert(AI_STATES.has(st)); assert(o.hold === true); if (params.pos) { assert(/ToPosition$/.test(st)); assert(params.pos.every(Number.isFinite)); } else L(params.targetId); w.mobs[id].ai = params.pos ? { st, pos: params.pos } : { st, t: params.targetId }; },
    setLifeformScale: (id, n) => { L(id).scale = n; assert(n > 0); },
    applyMeleeHit: (a, v, dir, part, o) => { L(a); assert(dir.length === 3 && dir.every(Number.isFinite)); assert(part === null); return damage(a, v, o.damage); },
    attemptApplyDamage: (o) => { P(o.eId); itemOk(o.withItem); return damage(o.eId, o.hitEId, o.attemptedDmgAmt); },
    applyImpulse: (id, x, y, z) => { L(id); assert([x, y, z].every(Number.isFinite)); (w.impulses = w.impulses || []).push(id); },
    applyEffect: (id, n, ms, info) => { L(id); assert(EFFECTS.has(n), "effect " + n); assert(ms > 0 && info.inbuiltLevel > 0); w.effects.push([id, n, ms, info.inbuiltLevel]); },
    removeEffect: (id, n) => { L(id); assert(EFFECTS.has(n)); },
    getClientOption: (id, k) => { assert(OPTIONS.has(k)); return k === "maxHealth" ? maxHp(id) : P(id).opts[k]; },
    setClientOptionToDefault: (id, k) => { assert(OPTIONS.has(k)); delete P(id).opts[k]; P(id).hp = Math.min(P(id).hp, maxHp(id)); },
    setSelectedInventorySlotI: (id, i) => { P(id).held = i; },
    queueMiddleTextUpper: (id, t, ms) => { P(id); textOk(t); assert(ms > 0); w.bigTexts.push([id, t[0].str]); }, queueMiddleTextLower: (id, t) => { P(id); textOk(t); w.chat.push([id, t]); },
    sendFlyingMiddleMessage: (id, t, d) => { P(id); textOk(t); assert(Number.isFinite(d)); },
    getPlayerCosmetic: (id, k) => { P(id); return k === "head" ? "head_1_2" : k === "body" ? "body_0_0" : k === "hat" ? "hat_none" : null; },
    ownerDbId: "db_owner",
    now: () => w.now, log: (...a) => w.logs.push(a.join(" ")), isNearInterrupt: () => !!w.nearInterrupt && w.nearInterrupt(),
    getPlayerIds: () => Object.keys(w.players), playerIsInGame: (id) => !!w.players[id],
    getEntityName: (id) => P(id).name, getPlayerDbId: (id) => "db_" + P(id).name,
    getPosition: (id) => E(id).pos.slice(), setPosition: (id, x, y, z) => { [x, y, z].forEach((n) => assert(Number.isFinite(n))); E(id).pos = [x, y, z]; },
    setVelocity: () => {}, setCameraDirection: (id, d) => { P(id).dir = d; }, setEntityRotation: (id, x, y, z) => { E(id); assert([x, y, z].every(Number.isFinite)); E(id).rot = y; E(id).tilt = z; if (w.noTilt && w.mesh[id]) throw new Error("cannot rotate"); },
    shakePlayerCamera: (id, n, ms) => { P(id); assert(n >= 0 && n <= 1 && ms > 0); w.shakes = (w.shakes || 0) + 1; },
    animateEntity: (id, a) => { L(id); if (w.noNodes) throw new Error("no such node"); for (const k in a.nodeAnimations) { assert(/^(TorsoNode|HeadMesh|Arm(Right|Left)Mesh|Leg(Right|Left)Mesh)$/.test(k)); assert(a.nodeAnimations[k].timeline.every((f) => f.timeFraction >= 0 && f.timeFraction <= 1)); } w.poses = (w.poses || 0) + 1; },
    getShieldAmount: (id) => L(id).shield || 0, setShieldAmount: (id, n) => { assert(Number.isInteger(n) && n >= 0); L(id).shield = n; },
    getPlayerFacingInfo: (id) => ({ dir: P(id).dir }), isPlayerCrouching: (id) => !!P(id).crouch,
    getHeldItem: (id) => P(id).slots[P(id).held] || null,
    getAuraInfo: (id) => ({ level: Math.floor((P(id).aura || 0) / 100), totalAura: P(id).aura || 0, auraPerLevel: 100 }),
    setTotalAura: (id, n) => { assert(Number.isInteger(n) && n >= 0); P(id).aura = Math.min(n, (P(id).opts.maxAuraLevel || 0) * 100); },
    getItemSlot: (id, i) => P(id).slots[i] || null,
    setItemSlot: (id, i, n, amt, attrs) => {
      itemOk(n); const s = P(id).slots;
      if (n === "Air") delete s[i]; else { s[i] = { name: n, attributes: attrs }; if (attrs) textOk(attrs.customDisplayName); }
    },
    setClientOption: (id, k, v) => { assert(OPTIONS.has(k), "option " + k); if (k === "RightInfoText") textOk(v); P(id).opts[k] = v; },
    setClientOptions: (id, o) => { for (const k in o) impl.setClientOption(id, k, o[k]); },
    getPlayerDbValue: (id, k) => { if (w.throwLoad) throw new Error("db down"); const d = w.db[P(id).name] || {}; return k in d ? d[k] : null; },
    setPlayerDbValue: (id, k, v) => { assert(["string", "number"].includes(typeof v)); (w.db[P(id).name] = w.db[P(id).name] || {})[k] = v; },
    getLobbyDbValue: (k) => { if (w.throwLobbyDb) throw new Error("lobby db down"); return k in w.lobbyDb ? w.lobbyDb[k] : null; }, setLobbyDbValue: (k, v) => { assert(["string", "number"].includes(typeof v)); w.lobbyDb[k] = v; },
    sendMessage: (id, t) => { P(id); textOk(t); w.chat.push([id, [].concat(t).map((x) => x.str || x).join("")]); },
    broadcastMessage: (t) => { textOk(t); w.chat.push(["*", t]); }, sendOverShopInfo: (id, t) => textOk(t),
    playSound: (id, n) => { P(id); soundOk(n); }, broadcastSound: (n) => soundOk(n),
    playParticleEffect: (o) => { assert(o.presetId ? PARTICLES.has(o.presetId) : PARTICLES.has(o.texture), o.presetId || o.texture); assert(o.pos1.every(Number.isFinite)); w.particles = (w.particles || 0) + 1; },
    attemptCreateMeshEntity: (type, o, name) => {
      if (Object.keys(w.mesh).length >= 400) return null;
      meshOpts(type, o); textOk(name || "");
      const id = "e" + w.nextId++; w.mesh[id] = { type, opts: o, pos: [0, 0, 0], per: {}, all: {} };
      w.maxMesh = Math.max(w.maxMesh, Object.keys(w.mesh).length); return id;
    },
    updateMeshEntity: (id, type, o) => { assert(w.mesh[id].type === type); meshOpts(type, o); w.mesh[id].opts = o; },
    deleteMeshEntity: (id) => { if (w.failDelete) throw new Error("delete failed"); const h = !!w.mesh[id]; delete w.mesh[id]; return h; },
    setTargetedPlayerSettingForEveryone: (e, k, v, inc) => { setting("*", e, k, v); assert(inc === true); E(e).all[k] = v; for (const id in w.players) setting(id, e, k, v); },
    setOtherEntitySetting: (id, e, k, v) => { P(id); setting(id, e, k, v); },
    setOtherEntitySettings: (id, e, o) => { P(id); for (const k in o) setting(id, e, k, o[k]); },
    getBlock: (x, y, z) => (loaded(x, y, z) ? w.blocks.get(key(x, y, z)) || "Air" : "Unloaded"),
    getBlockSolidity: (x, y, z) => (w.blocks.get(key(x, y, z)) || "Air") !== "Air",
    isBlockInLoadedChunk: loaded,
    setBlockRect: (a, b, n) => {
      const count = (b[0] - a[0] + 1) * (b[1] - a[1] + 1) * (b[2] - a[2] + 1), max = w.rectMax || 360;   // 実機で確認した上限
      if (count > max) { w.overs = (w.overs || 0) + 1; throw new Error("ApiError: setBlockRect rect contains " + count + " blocks, but " + max + " is the max"); }
      blockOk(n); w.setThisTick++; w.maxSetPerTick = Math.max(w.maxSetPerTick, w.setThisTick);
      for (let x = a[0]; x <= b[0]; x++) for (let y = a[1]; y <= b[1]; y++) for (let z = a[2]; z <= b[2]; z++) {
        assert(loaded(x, y, z), "write to unloaded chunk"); w.blocks.set(key(x, y, z), n);
      }
    },
    createShopItemForPlayer: (id, c, k, it) => {
      iconOk(it.image); textOk([it.customTitle, it.description, it.buyButtonText]); assert(c.length && k.length);
      const s = P(id).shop; (s[c] = s[c] || {})[k] = it;
    },
    configureShopCategoryForPlayer: (id, c) => { assert(P(id).shop[c]); }, openShop: (id, t, c) => { assert(P(id).shop[c]); w.shopOpen.push(c); },
    createEnchantmentAttributesForItem: (n) => { itemOk(n); return w.enchantResult || { customAttributes: { enchantmentTier: "Tier 5", enchantments: { Damage: 2, "Attack Speed": 1, Protection: 2 } } }; },
  };
  for (const k in impl) if (k !== "ownerDbId") assert(API.has(k), "mock has non-official api " + k);
  w.api = new Proxy(impl, { get: (t, k) => { if (!(k in t)) throw new Error("API not official or not mocked: " + String(k)); w.calls[k] = (w.calls[k] || 0) + 1;
    // 本家は読み込んだ地形が多すぎると、2秒間すべての API を止める
    if (typeof t[k] === "function" && w.blockedUntil > w.now) return () => { w.blockedCalls++; throw new Error("ApiError: " + k + " failed to run, too many chunks are loaded. You must wait 2s before using api."); };
    return t[k]; } });
  w.chunkStep = () => {
    if (!w.chunkMax) return; const c = w.chunks = w.chunks || new Map();
    for (const p of Object.values(w.players)) for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) for (let z = -2; z <= 2; z++) c.set([Math.floor(p.pos[0] / 32) + x, Math.floor(p.pos[1] / 32) + y, Math.floor(p.pos[2] / 32) + z].join(), w.now + w.chunkKeep);
    for (const [k, at] of c) if (at < w.now) c.delete(k);
    w.chunkPeak = Math.max(w.chunkPeak || 0, c.size); if (c.size > w.chunkMax && !(w.blockedUntil > w.now)) { w.blockedUntil = w.now + 2000; w.blocks2 = (w.blocks2 || 0) + 1; }
  };

  w.load = () => {
    const ctx = { api: w.api, console, Math };
    w.g = vm.createContext(ctx);
    w.g.seededRandom = seededRandom; vm.runInContext("Math.random = seededRandom; delete globalThis.seededRandom;", w.g);
    vm.runInContext(src + "\n;globalThis.T={CFG,PL,MESH,SCENE,TILT,TINTS,ART,artParts,SELF_AREA,ELEMENTS,SHAPES,ACTS,baseStats,moveText,mainAttack,startDemo,TIMERS,MODELS,LABELS,ROOMS,roomPlayers,ownedMoves,moveDef,moveType,building:()=>!!BUILD,CFG_M:CFG.menu,FIX,MODE_HANDLERS,PLANS,COMMANDS,UNITS,DUEL,CFG_B:CFG.battle,planner,getMobStats,getParty,registerMode,grantMob,rollRarity,rollMob,currentEvent,newData,packData,unpackData,findMob,doGacha,openMenu,renderMenu,mobPower,countKill,pressMenu,givePlayerGear,toWorld,areaAt,PAGES,levelCost,addCoins,limitBreak,savePlayer,toLobby,useSkill,updateRank,getRank,skillDamage,rawDamage,soloWaveList,xpNeed,giveMobXp,hostilesOf,SKILL_FX};", ctx);
    w.T = ctx.T; w.T.CFG.menu.jobsPerTick = w.menuJobs || 999; w.T.CFG.build.auto = !!w.autoBuild; w.T.CFG.gacha.moveShare = w.moveShare || 0; if (!w.slowBuild) w.T.CFG.build.restTicks = 2; return w;
  };
  // 本家AIの代わり: 指示された相手へ歩き、近ければ「本家の攻撃」も試みる (二重ダメージ防止の確認用)
  w.stepWorld = () => {
    for (const id in w.mobs) {
      const m = w.mobs[id], t = m.ai && m.ai.pos ? { pos: m.ai.pos } : m.ai && (w.players[m.ai.t] || w.mobs[m.ai.t]);
      if (!t || m.ai.st === "watching") continue;     // watching は立ち止まって見るだけ
      const dx = t.pos[0] - m.pos[0], dz = t.pos[2] - m.pos[2], d = Math.hypot(dx, dz), stop = m.ai.st === "following" ? 2.5 : 1.2;
      const v = Math.min(d, (m.set.baseRunningSpeed || 4) * (m.set.runningSpeedMultiplier || 1) * 0.05);
      if (d > stop) { m.pos[0] += dx / d * v; m.pos[2] += dz / d * v; m.pos[1] = t.pos[1]; }
      else if (w.native && m.ai.st === "chasing" && w.now % 1000 < 50) assert.strictEqual(damage(id, m.ai.t, 9), false, "本家の攻撃が通った");
    }
    for (const id in w.players) {
      const p = w.players[id];
      if (p.hp <= 0 && p.opts.autoRespawn && w.now - p.diedAt >= p.opts.secsToRespawn * 1000) { const r = cb("onRespawnRequest", id); p.hp = maxHp(id); p.pos = r ? [...r] : [0, 0, 0]; }
    }
  };
  w.tick = (n) => { for (let i = 0; i < n; i++) { w.now += 50; w.setThisTick = 0; w.chunkStep(); w.g.tick(50); w.stepWorld(); } };
  w.join = (name) => { const id = "p_" + name; w.players[id] = { name, hp: 100, all: {}, per: {}, pos: [500, 90, 500], dir: [0, 0, -1], slots: {}, opts: {}, shop: {}, held: 0 }; for (const e of Object.values(w.mesh).concat(Object.values(w.mobs), Object.values(w.players))) e.per[id] = Object.assign({}, e.all); w.g.onPlayerJoin(id); return id; };
  w.leave = (id) => { w.g.onPlayerLeave(id, false); delete w.players[id]; };
  w.say = (id, t) => w.g.onPlayerChat(id, t, "all");
  w.left = (id, target, xyz) => { w.now += 400; w.g.onPlayerClick(id, false, xyz && xyz[0], xyz && xyz[1], xyz && xyz[2], "Air", target || null); };
  w.click = (id, target, xyz) => { w.now += 400; w.g.onPlayerAltAction(id, xyz && xyz[0], xyz && xyz[1], xyz && xyz[2], "Air", target || null); };
  w.noErrors = () => assert.deepStrictEqual(w.logs, []);
  w.block = (x, y, z) => w.blocks.get(key(x, y, z)) || "Air";
  return w;
}

const tests = {
  "ソースの静的確認: api / コールバック / モブ名 / 絵文字": () => {
    for (const m of src.matchAll(/\bapi\.(\w+)/g)) assert(API.has(m[1]) || m[1] === "ownerDbId", "api." + m[1]);
    for (const m of src.matchAll(/^(\w+) = \(/gm)) assert(CALLBACKS.has(m[1]), "callback " + m[1]);
    assert(!/\p{Emoji_Presentation}|\uFE0F/u.test(src));
    const names = [...src.matchAll(/^(?:function|const|let|var) +([\w$]+)/gm)].map((m) => m[1]); assert.deepStrictEqual(names.filter((n, i) => names.indexOf(n) !== i), [], "同じ名前が2回"); assert(src.length < 500000, "長さ " + src.length);
    const w = makeWorld().load(), C = w.T.CFG;
    for (const k in C.mobs) { assert(MOBS.has(C.mobs[k].type), C.mobs[k].type); iconOk("Caught Mob " + C.mobs[k].type.replace(/ /g, "_") + " Default"); }
    assert.strictEqual(Object.values(C.gacha.rarities).reduce((s, r) => s + r.rate, 0), 100);
    for (const wp of C.weapons) assert(ITEMS.has(wp.item));
    for (const a of C.armors) if (a.set) for (const p of C.armorParts) assert(ITEMS.has(a.set + " " + p[1]), a.set + " " + p[1]);
    for (const kind of ["weapon", "armor"]) for (const e of C.enchants[kind]) iconOk(e.name + " Enchantment");
  },

  "建築: 全エリアが完成し、出現地点が空いていて床がある": () => {
    const w = makeWorld().load(), id = w.join("owner"), C = w.T.CFG;
    assert.strictEqual(w.say(id, "!buildworld"), false);
    let n = 0; while (w.T.building() && n++ < 9000) w.tick(1);
    w.noErrors();
    assert.deepStrictEqual(Object.keys(JSON.parse(w.lobbyDb[C.save.builtKey])).sort(), Object.keys(C.areas).sort());
    assert(w.maxSetPerTick >= 8 && w.maxSetPerTick <= 15, "ops/tick " + w.maxSetPerTick);
    console.log("    建築 " + n + "tick (" + (n / 20).toFixed(1) + "秒), 1tick最大 " + w.maxSetPerTick + "工程");
    const stand = (area, local) => {
      const p = w.T.toWorld(area, local);
      for (const dx of [-0.3, 0.3]) for (const dz of [-0.3, 0.3]) {
        const x = Math.floor(p[0] + dx), z = Math.floor(p[2] + dz);
        assert.strictEqual(w.block(x, p[1], z), "Air", area + " " + local + " feet: " + w.block(x, p[1], z));
        assert.strictEqual(w.block(x, p[1] + 1, z), "Air", area + " " + local + " head");
        assert.notStrictEqual(w.block(x, p[1] - 1, z), "Air", area + " " + local + " floor");
      }
      assert.strictEqual(w.T.areaAt(p), area);
    };
    const A = C.areas, C_R = (k) => w.T.ROOMS[k]; assert.deepStrictEqual(["ffa1", "ffa2", "duel", "solo"].map((k) => C_R(k).length), [3, 3, 10, 5]);
    for (const x in A) for (const y in A) if (x !== y) assert(Math.max(Math.abs(A[x].origin[0] - A[y].origin[0]), Math.abs(A[x].origin[2] - A[y].origin[2])) > A[x].half + A[y].half + 2 * C.areaMargin, "部屋が近すぎる " + x + "," + y);
    stand("lobby", A.lobby.spawn); stand("lobby", A.lobby.npcGear.pos); stand("lobby", A.lobby.npcEnchant.pos);
    A.lobby.podium.forEach((p) => stand("lobby", p));
    for (const k of C_R("ffa1").concat(C_R("ffa2"))) { A[k].spawns.forEach((s) => stand(k, s)); stand(k, A[k].entry); }
    A.duel.wait.concat([A.duel.entry]).forEach((s) => stand("duel", s)); for (const k of C_R("duel")) { stand(k, A.duel.red); stand(k, A.duel.blue); }
    for (const k of C_R("solo")) A.solo.mobSpawns.concat([A.solo.entry]).forEach((s) => stand(k, s));
    // 外周: 床から2段はどこも通り抜けられない
    for (const k in A) { const o = A[k].origin, h = A[k].half; for (let i = -h; i < h; i++) for (const y of [1, 2, A[k].top]) for (const [x, z] of [[i, -h], [i, h - 1], [-h, i], [h - 1, i]]) assert.notStrictEqual(w.block(o[0] + x, o[1] + y, o[2] + z), "Air", k + " wall hole " + [x, y, z]); }
    // 到達確認: 各出現地点から1段ジャンプで歩いて互いに届く
    const reach = (area, from, tos) => {
      const o = A[area].origin, solid = (x, y, z) => w.block(o[0] + x, o[1] + y, o[2] + z) !== "Air";
      const st = [from.map(Math.floor)], seen = new Set([st[0].join()]);
      while (st.length) { const [x, y, z] = st.pop(); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, nz = z + dz; let ny = null;
        if (!solid(nx, y, nz) && !solid(nx, y + 1, nz)) { ny = y; while (ny > 1 && !solid(nx, ny - 1, nz)) ny--; if (!solid(nx, ny - 1, nz)) ny = null; }
        else if (solid(nx, y, nz) && !solid(nx, y + 1, nz) && !solid(nx, y + 2, nz) && !solid(x, y + 2, z)) ny = y + 1;
        if (ny !== null) { const kk = [nx, ny, nz].join(); if (!seen.has(kk)) { seen.add(kk); st.push([nx, ny, nz]); } } } }
      for (const t of tos) assert(seen.has(t.map(Math.floor).join()), area + " unreachable " + t);
      return seen;
    };
    reach("ffa1", A.ffa1.spawns[0], A.ffa1.spawns.concat([A.ffa1.entry, [-18, 3, -18], [17, 3, 17]]));
    reach("ffa2", A.ffa2.spawns[0], A.ffa2.spawns.concat([A.ffa2.entry, [-21, 3, -21], [20, 3, 20]]));
    reach("duel", A.duel.red, [A.duel.blue]); reach("solo", A.solo.entry, A.solo.mobSpawns);
    reach("lobby", A.lobby.spawn, A.lobby.gates.map((g) => [g.x, 1, -13]).concat([A.lobby.npcGear.pos, A.lobby.npcEnchant.pos]));
    // 設置物
    w.tick(25); assert(w.T.FIX.ready); assert(w.T.FIX.npcGear && w.T.FIX.npcEnchant && w.T.FIX.podium.every(Boolean));
    assert(Object.keys(w.mesh).length < 110); console.log("    固定メッシュ " + Object.keys(w.mesh).length + "個");
    // ゲート (相棒を編成していれば出撃できる)
    w.T.grantMob(id, "wolf"); w.T.grantMob(id, "bear");
    for (const g of A.lobby.gates) { w.now += 2000; const o = A.lobby.origin; w.g.onBlockStandStart(id, o[0] + g.x, o[1], o[2] - 13, "x"); assert.strictEqual(w.T.areaAt(w.players[id].pos), C.modes[g.mode].area); w.say(id, "!lobby"); assert.strictEqual(w.T.areaAt(w.players[id].pos), "lobby"); }
    // 看板とゲートの壁の右クリックでも出撃できる
    w.now += 2000; w.click(id, Object.keys(w.T.FIX.gates)[1]); assert.strictEqual(w.T.PL[id].mode, "ffa2"); w.say(id, "!lobby"); w.now += 2000;
    w.click(id, null, [A.lobby.gates[0].x, 82, -15]); assert.strictEqual(w.T.PL[id].mode, "ffa1"); w.say(id, "!lobby"); assert.strictEqual(w.players[id].slots[8].name, "Stick");
    // ガチャ: メッシュ、当たり判定ブロック、しゃがみ10連、押しっぱなし
    const P = w.T.PL[id]; P.d.coins = 5000; const gid = Object.keys(w.T.FIX.gacha)[0];
    assert.deepStrictEqual([...new Set(Object.values(w.T.FIX.gacha))], ["single", "event", "move", "ten"]); w.click(id, gid); assert.strictEqual(P.d.coins, 4900);
    for (let i = 0; i < 40; i++) { w.now += 100; w.g.onPlayerAltAction(id, undefined, undefined, undefined, "Air", gid); }
    assert(P.d.coins >= 4800, "hold repeats: " + P.d.coins);
    w.tick(200); let c0 = P.d.coins; w.click(id, null, [-5, 81, 0]); assert.strictEqual(P.d.coins, c0 - 100); w.tick(200); c0 = P.d.coins; w.click(id, null, [0, 81, 0]); assert.strictEqual(P.d.coins, c0 - 150);
    P.d.coins = 9000; w.tick(200); c0 = P.d.coins; w.click(id, null, [5, 81, 0]); assert.strictEqual(P.d.coins, c0 - 900); w.tick(40); assert(Object.values(w.T.MESH).filter((g) => g === "capsule:" + id).length >= 10); w.tick(250); assert(!Object.values(w.T.MESH).some((g) => /capsule/.test(g))); assert.strictEqual(w.players[id].opts.cameraTint, undefined);
    c0 = P.d.coins; w.players[id].crouch = true; w.click(id, null, [0, 81, 0]); assert.strictEqual(P.d.coins, c0 - 1350); w.tick(250); w.players[id].crouch = false;
    w.click(id, w.T.FIX.npcGear); w.click(id, w.T.FIX.npcEnchant); assert.deepStrictEqual(w.shopOpen.slice(-2), ["mpp_gear", "mpp_enchant"]);
    // 再保存 (コード再読み込み) 後も入り直しなしで復旧する
    w.T.savePlayer(id); const mobs = P.d.mobs.length; w.mesh = {}; w.load(); w.tick(45); assert.strictEqual(w.T.PL[id].d.mobs.length, mobs); assert(w.T.FIX.ready);
    w.noErrors();
  },

  "建築: 権限、二重実行、未ロード時の復帰": () => {
    const w = makeWorld().load(), o = w.join("owner"), g = w.join("guest");
    w.say(g, "!buildworld"); w.tick(5); assert.strictEqual(w.calls.setBlockRect, undefined); assert(/管理者専用/.test(w.chat.at(-1)[1]));
    w.say(o, "!buildworld nowhere"); w.tick(2); assert.strictEqual(w.calls.setBlockRect, undefined);
    w.say(o, "!buildworld duel"); w.say(o, "!buildworld"); assert(/建築中/.test(w.chat.at(-1)[1])); w.tick(5);
    w.leave(o); w.tick(700); assert(!w.lobbyDb.mpp_built_v1 || !JSON.parse(w.lobbyDb.mpp_built_v1).duel, "建築者退出時は未完了のまま");
    const o2 = w.join("owner"); w.say(o2, "!buildworld duel"); w.tick(900); const bl = () => Object.keys(JSON.parse(w.lobbyDb.mpp_built_v1)); assert.strictEqual(bl().length, 10); assert(bl().includes("duel-10"));
    w.say(o2, "!buildworld solo-2"); w.tick(300); assert.strictEqual(bl().length, 11); const mark = w.T.toWorld("duel-2", [0, 1, 0]); w.blocks.set(mark.join(), "Dirt"); w.say(o2, "!buildworld new"); w.tick(4000); assert.strictEqual(bl().length, Object.keys(w.T.CFG.areas).length); assert.strictEqual(w.block(...mark), "Dirt", "建築済みの部屋は触らない"); w.say(o2, "!buildworld new"); assert(/ありません/.test(w.chat.at(-1)[1])); w.noErrors();
  },

  "建築: 管理者が入ると全部屋を自動で建て、途中で抜けても続きから建つ": () => {
    const w = makeWorld(); w.autoBuild = true; w.load(); const all = Object.keys(w.T.CFG.areas).length, bl = () => Object.keys(JSON.parse(w.lobbyDb.mpp_built_v1 || "{}")).length;
    const g = w.join("guest"); w.tick(100); assert(!w.T.building(), "管理者以外では始めない"); w.leave(g);
    const o = w.join("owner"); w.tick(20); assert(!w.T.building()); w.tick(150); assert(w.T.building()); assert(bl() > 0 && bl() < all, "途中 " + bl()); w.leave(o); w.tick(700); assert(!w.T.building()); const half = bl(); assert(half < all);
    const o2 = w.join("owner"); w.tick(60); assert(w.T.building()); w.load(); w.tick(80); assert(w.T.building(), "コードを保存し直しても続く"); let n = 0; while (w.T.building() && n++ < 5000) w.tick(1); assert.strictEqual(bl(), all); assert.strictEqual(w.T.areaAt(w.players[o2].pos), "lobby");
    w.leave(o2); w.join("owner"); w.tick(100); assert(!w.T.building(), "完成後は建て直さない"); w.noErrors();
  },

  "建築: 地形の読み込み上限で API が止まっても、待って続きから建つ": () => {
    // 前の地形が残る時間を変えて、余裕があるとき / 何度も止められるときの両方を確かめる
    for (const [keep, hit] of [[3000, false], [14000, true]]) {
      const w = makeWorld(); w.slowBuild = w.autoBuild = true; w.chunkMax = 260; w.chunkKeep = keep; w.blockedCalls = 0; w.load(); const o = w.join("owner"); w.tick(60); assert(w.T.building());
      let n = 0; while (w.T.building() && n++ < 15000) w.tick(1); assert(!w.T.building()); assert.strictEqual(Object.keys(JSON.parse(w.lobbyDb.mpp_built_v1)).length, 22); assert.strictEqual(!!w.blocks2, hit); assert(w.blockedCalls <= (w.blocks2 || 0) * 3, "止まっている間に呼びすぎ " + w.blockedCalls + "/" + w.blocks2);
      console.log("    全部屋 " + (n / 20).toFixed(0) + "秒, 停止 " + (w.blocks2 || 0) + "回, 地形の最大 " + w.chunkPeak); w.tick(40); assert.strictEqual(w.T.areaAt(w.players[o].pos), "lobby"); w.noErrors();
    }
  },

  "API停止中: 参加、退出、チャット、攻撃、右クリックで落ちず、あとで復帰する": () => {
    const w = arena(["a", "b"]), [a, b] = w.ids, T = w.T; w.blockedCalls = 0; w.say(a, "!play 1"); w.say(b, "!play 1"); w.tick(70); w.d(b).coins = 777; T.addCoins(b, 1);
    const p = w.join("pre"); w.d(p).coins = 4321; T.addCoins(p, 1); w.leave(p); assert.strictEqual(JSON.parse(w.db.pre.mpp_data_v1).coins, 4322);
    w.blockedUntil = w.now + 2000; const late = w.join("pre"); w.g.onPlayerAltAction(a, undefined, undefined, undefined, "Air", null); w.say(a, "!lobby"); assert.strictEqual(w.damage(a, b, 5), false); w.leave(b);
    w.tick(120); assert(T.PL[late], "止まっている間に来た人も準備される"); assert.strictEqual(w.d(late).coins, 4322, "データを失わない"); assert.strictEqual(T.areaAt(w.players[late].pos), "lobby"); assert(!T.PL[b]); const nb = w.join("b"); assert.strictEqual(w.d(nb).coins, 778, "停止中に抜けた人の進行も残る"); w.tick(40); assert.strictEqual(JSON.parse(w.db.b.mpp_data_v1).coins, 778); w.say(a, "!lobby"); assert.strictEqual(T.PL[a].mode, null); w.tick(120); assert.strictEqual(Object.keys(w.mobs).length, 0); w.consistent(); w.noErrors();
  },

  "技: 200種。名前も動きも重ならず、敵だけに効き、味方だけを助け、跡が残らない": () => {
    const w = arena(["a", "b"]), [a, b] = w.ids, T = w.T, M = T.CFG.moves, keys = Object.keys(M); w.native = false; T.CFG.battle.attackMs = 1e9; assert.strictEqual(keys.length, 200);
    const count = {}; for (const k of keys) { const q = M[k], n = q.type; count[n] = (count[n] || 0) + 1; assert(T.ELEMENTS[q.el] && q.shape.split("+").every((x) => T.SHAPES[x.split("*")[0]] && (!x.includes("*") || x.endsWith("*gym") || T.artParts(x.split("*")[1]).parts.length)) && T.ACTS[q.act] && T.CFG.gacha.rarities[q.rarity], k); assert(T.moveText(k).every((x) => x && !/NaN|undefined/.test(x)), k); }
    for (const q in T.SHAPES) assert(q === "arrows" || keys.some((k) => M[k].shape.split("+").some((x) => x.split("*")[0] === q)), "使われていない形 " + q); for (const q in T.ART) assert(/^(dragon|gym|flame)/.test(q) || keys.some((k) => M[k].shape.split(/[+*]/).includes(q)), "使われていない絵 " + q); assert.strictEqual(new Set(keys.map((k) => M[k].act + M[k].shape)).size, 200, "同じ組み合わせ"); for (const q in T.ACTS) assert(keys.some((k) => M[k].act === q)); assert.strictEqual(new Set(keys.map((k) => M[k].name)).size, 200); console.log("    " + JSON.stringify(count) + " 形" + Object.keys(T.SHAPES).length + " 動き" + Object.keys(T.ACTS).length);
    for (const id of w.ids) w.say(id, "!play 1"); w.tick(70); const u = w.allies(a)[0], u2 = w.allies(b)[0], ba = w.b(a), bb = w.b(b), s = ba.party[0], mob = w.mobs[u.id], looks = {}, dmg = {}, long = []; let peak = 0;
    const fx = () => Object.keys(T.MESH).filter((e) => T.MESH[e] === "fx:" + a);
    for (const k of keys) {
      const q = M[k]; w.players[a].pos = [100, 81, 12]; w.players[b].pos = [104, 81, 12]; mob.pos = [102, 81, 12]; w.mobs[u2.id].pos = [106.5, 81, 12]; w.mobs[u2.id].ai = null; u2.actUntil = 1e15; w.players[a].hp = 50; w.players[b].hp = 95; mob.hp = 20; w.mobs[u2.id].hp = 95; w.players[a].shield = 0; u.nextAtk = u2.nextAtk = 1e15;
      for (const x of [ba, bb]) { x.focus = null; x.up = {}; x.down = {}; x.safeUntil = 0; x.boostUntil = 0; } u.down = {}; u2.down = {}; u.slowUntil = u.stunUntil = u2.slowUntil = u2.stunUntil = 0; w.effects.length = 0; w.impulses = []; w.hits = []; bb.party[0].moves = []; s.cdUntil = w.now + 10000; s.moves = [{ key: k, mul: 1, cdUntil: 0 }]; s.moveAt = 0; s.lastMove = ""; const cd0 = s.cdUntil, o0 = { ...w.players[a].opts };
      let t = 0; const track = [], body = new Set(), seen = new Set(); let tag = "", most = 0, last = 0;
      for (; t < 170; t++) { w.tick(1); if (s.lastMove && !tag) { s.moves[0].cdUntil = 1e15; tag = JSON.stringify(w.mobs[u.id].all.nameTagInfo.subtitle || ""); } if (t < 50) { body.add([mob.pos.map((n) => n.toFixed(1)), (mob.scale || 1).toFixed(1), (mob.rot || 0).toFixed(1)].join()); } const now = fx(); most = Math.max(most, now.length); if (now.length) last = t; for (const e of now) { seen.add(e); if (t < 60) track.push(t + w.mesh[e].opts.blockName + w.mesh[e].pos.map((n) => n.toFixed(1))); } if (t > 30 && !now.length && !T.SCENE.length && t > 45 && !q.burn && !q.hot) break; }
      assert.strictEqual(s.lastMove, q.name, k + " が出ない"); assert(tag.includes(q.name), k + " 技名の表示"); assert(seen.size >= 5, k + " 部品が少ない " + seen.size); assert(most <= T.CFG.fx.perPlayer, k + " " + most); peak = Math.max(peak, most); assert(body.size >= 6, k + " 体が動かない " + body.size); assert(last < 90, k + " 長すぎる " + last);
      assert.strictEqual(fx().length, 0, k + " の跡"); assert.strictEqual(T.SCENE.length, 0, k); assert(Math.abs((mob.scale || 1) - 1) < 0.001, k + " 大きさが戻らない " + mob.scale); assert(mob.pos[1] < 81.2, k + " 浮いたまま"); assert(w.now >= u.actUntil);
      const look = track.join("|") + [...body].join("|"); assert(!looks[look], k + " と " + looks[look] + " が同じ"); looks[look] = k; long.push(last);
      const hurt = 95 - w.players[b].hp, hurt2 = 95 - w.mobs[u2.id].hp, on = (id, n) => w.effects.some((e) => e[0] === id && e[1] === n); assert(!w.hits.some((h) => h[1] === a || h[1] === u.id), k + " 味方に当たった"); assert(hurt <= 30, k + " " + hurt);
      if (q.power) { assert(hurt > 0, k + " 当たらない"); (dmg[q.rarity] = dmg[q.rarity] || []).push(hurt); if (q.r >= 3 && !(q.type === "phys" && w.mobs[u2.id].pos && T.SELF_AREA.includes(q.act))) assert(hurt2 > 0, k + " 範囲"); } else assert.strictEqual(hurt + hurt2, 0, k);
      if (q.push || q.lift || q.pull) assert(w.impulses.includes(b) && !w.impulses.includes(a) && !w.impulses.includes(u.id), k); if (q.slow || q.stun) assert(on(b, "Slowness") && !on(a, "Slowness"), k); if (q.blind) assert(on(b, "Blindness"), k); if (q.seal) assert(bb.party[0].moveAt > 0, k);
      if (q.type === "hinder") assert(Object.keys(bb.down).length || on(b, "Slowness") || on(b, "Blindness") || q.seal, k); assert.strictEqual(!!bb.down.weak, !!q.weak, k); assert.strictEqual(!!bb.down.soft, !!q.soft, k); assert(!ba.down.weak && !ba.down.soft);
      if (q.heal || q.hot) assert(w.players[a].hp > 50 && mob.hp > 20, k + " 回復"); if (q.drain) assert(w.players[a].hp > 50, k); for (const n of ["atk", "spa", "def", "spd"]) assert.strictEqual(!!ba.up[n], !!q[n], k + " " + n); if (q.spd) assert(on(a, "Speed"), k); if (q.jump) assert(on(a, "Jump Boost"), k); if (q.shield) assert.strictEqual(w.players[a].shield, q.shield); if (q.cdr) assert.strictEqual(s.cdUntil, cd0 - q.cdr); assert(!Object.keys(bb.up).length);
    }
    for (const r in dmg) console.log("    Lv1オオカミの技の対人ダメージ " + r + ": " + Math.min(...dmg[r]) + "〜" + Math.max(...dmg[r]) + " 平均" + (dmg[r].reduce((x, y) => x + y) / dmg[r].length).toFixed(1)); console.log("    演出の長さ 平均" + (long.reduce((x, y) => x + y) / 200 / 20).toFixed(1) + "秒 最長" + (Math.max(...long) / 20).toFixed(1) + "秒, 同時の部品は最大 " + peak); assert(w.poses > 20);
    for (const id of w.ids) w.say(id, "!lobby"); w.tick(20); w.consistent(); w.noErrors();
  },

  "技: 強化と弱体は時間で戻り、上限、空ぶり、退出、部位なしのモブ、メッシュ不足でも正しく動く": () => {
    const w = arena(["a", "b"]), [a, b] = w.ids, T = w.T, P = w.players; w.native = false; T.CFG.battle.attackMs = 1e9; for (const id of w.ids) w.say(id, "!play 1"); w.tick(70); const s = () => w.b(a).party[0], u = () => w.allies(a)[0], opt = (id, k) => P[id].opts[k];
    const cast = (k, mul) => { w.tick(1); P[a].pos = [100, 81, 12]; P[b].pos = [104, 81, 12]; w.mobs[u().id].pos = [102, 81, 12]; for (const v of w.allies(b)) w.mobs[v.id].pos = [104, 81, 20]; w.b(b).party[0].moves = []; u().nextAtk = 1e15; u().actUntil = 0; w.b(a).safeUntil = w.b(b).safeUntil = 0; s().moves = [{ key: k, mul: mul || 1, cdUntil: 0 }]; s().moveAt = 0; s().lastMove = ""; let n = 0; while (!s().lastMove && n++ < 12) w.tick(1); assert.strictEqual(s().lastMove, T.CFG.moves[k].name, k); };
    const take = opt(a, "receivingDamageMultiplier"), deal = opt(a, "dealingDamageMultiplier"), near = (x, y) => assert(Math.abs(x - y) < 1e-9, x + " " + y);
    P[a].hp = 90; cast("guard"); w.tick(20); near(opt(a, "receivingDamageMultiplier"), take * 0.75); assert(/上昇中: 防御/.test(w.hud(a))); w.tick(90); near(opt(a, "receivingDamageMultiplier"), take); assert(!/上昇中/.test(w.hud(a)));
    cast("cheer"); w.tick(20); near(opt(a, "dealingDamageMultiplier"), deal * 1.3); w.tick(130); near(opt(a, "dealingDamageMultiplier"), deal);
    const dealB = opt(b, "dealingDamageMultiplier"), takeB = opt(b, "receivingDamageMultiplier"); cast("curse"); w.tick(30); near(opt(b, "dealingDamageMultiplier"), dealB * 0.75); near(opt(b, "receivingDamageMultiplier"), takeB * 1.25); assert(/低下中: 攻撃 防御/.test(w.hud(b))); w.tick(90); near(opt(b, "dealingDamageMultiplier"), dealB); near(opt(b, "receivingDamageMultiplier"), takeB);
    // 足の速さは、遅くする効果が切れたら戻る。速くする技は相棒にもかかる
    const v = w.allies(b)[0], sp = () => w.mobs[v.id].set.runningSpeedMultiplier, n0 = sp(); { w.b(b).party[0].moves = []; P[b].pos = [104, 81, 12]; cast("abyss"); w.mobs[v.id].pos = [104, 81, 13]; w.tick(20); assert(sp() < n0 * 0.1, "動きを止める"); w.tick(60); assert.strictEqual(sp(), n0); } const m0 = w.mobs[u().id].set.runningSpeedMultiplier; cast("hayate"); w.tick(20); near(w.mobs[u().id].set.runningSpeedMultiplier, Math.round(m0 * 1500) / 1000); w.tick(140); near(w.mobs[u().id].set.runningSpeedMultiplier, m0);
    // 触れて戦う技は、当たる前に離れれば当たらない。範囲技は落ちる場所から動けば避けられる
    P[b].hp = 90; for (const k of ["mallet", "meteor"]) { cast(k); P[b].pos = [125, 81, 12]; w.tick(60); assert.strictEqual(P[b].hp, 90, k + " 避けられる"); }
    // 最大まで育てても、人への1回は上限まで
    const m = w.d(a).mobs[0]; m.lv = 100; m.stars = 5; for (const id of w.ids) w.say(id, "!lobby"); for (const id of w.ids) w.say(id, "!play 1"); w.tick(70); for (const k of ["giga", "nova", "senbon", "burn"]) { P[b].hp = 95; w.b(b).hitAt = 0; w.now += 3000; cast(k, 1.4); w.tick(110); assert(P[b].hp >= 65, k + " " + P[b].hp); }
    assert.strictEqual(P[b].hp, 65);
    // 技の途中で帰る、倒れる、抜ける
    for (const end of [() => w.say(a, "!lobby"), () => w.damage(b, a, 9999), () => { P[a].hp = 100; w.leave(a); }]) { if (!T.PL[a].mode) w.say(a, "!play 1"); w.tick(90); w.players[a].hp = 90; cast("prism"); w.tick(14); assert(Object.values(T.MESH).some((g) => g === "fx:" + a)); end(); w.tick(3); assert(!Object.values(T.MESH).some((g) => g === "fx:" + a)); assert.strictEqual(T.SCENE.length, 0); }
    w.consistent(); w.noErrors();
    // 部位のないモブでは体の部位の動きだけをやめる。記録も残さない
    { const w = arena(["a"]), [a] = w.ids; w.noNodes = true; w.say(a, "!try まっすぐレーザー"); w.tick(120); w.say(a, "!try らいこうざんまい"); w.tick(120); w.noErrors(); }
    // 1tickに少ししか動かせなくても、全部の部品が順番に動き、時間どおりに片付く
    { const w = arena(["a"]), [a] = w.ids, T = w.T; let left = 0, t = 0, most = 0, worst = 0; w.nearInterrupt = () => left-- <= 0; w.say(a, "!try とりでのまもり"); const last = new Map(), seen = new Set(), moved = new Set();
      for (; t < 90; t++) { most = Math.max(most, T.SCENE.length); for (const s of T.SCENE) if (s.path && !last.has(s)) { const f = s.path; last.set(s, null); s.path = (k) => { if (last.get(s) !== null) worst = Math.max(worst, t - last.get(s)); last.set(s, t); return f(k); }; } left = 4; w.tick(1); for (const e in T.MESH) if (T.MESH[e] === "demo:" + a) { const p = e + w.mesh[e].pos.join(); if (seen.has(e) && !seen.has(p)) moved.add(e); seen.add(e); seen.add(p); } }
      assert(moved.size >= 15, "動いた部品 " + moved.size); assert(worst <= Math.ceil(most / 4) + 2, "止まったままの部品 " + worst + " " + most); w.nearInterrupt = null; w.tick(60); assert(!Object.values(T.MESH).some((g) => g.startsWith("demo:"))); w.noErrors(); }
    // メッシュに空きがなくても、粒子だけで効果は出る
    { const w = arena(["a", "b"]), [a, b] = w.ids, T = w.T; w.native = false; T.CFG.battle.attackMs = 1e9; T.CFG.fx.maxTotal = 0; for (const id of w.ids) { w.say(id, "!play 1"); } w.tick(70); w.players[a].pos = [100, 81, 12]; w.players[b].pos = [104, 81, 12]; w.mobs[w.allies(a)[0].id].pos = [102, 81, 12]; const s = w.b(a).party[0], p0 = w.particles; w.players[b].hp = 95; s.moves = [{ key: "beam_", mul: 1, cdUntil: 0 }]; s.moves[0].key = "ray"; s.moveAt = 0; w.tick(40); assert(w.players[b].hp < 95); assert(w.particles > p0 + 10); assert(!Object.values(T.MESH).some((g) => g.startsWith("fx:"))); w.noErrors(); }
  },

  "演出: 当たると擬音と色と揺れが出て必ず元に戻り、回転できない環境や設定オフでも崩れない": () => {
    const setup = () => { const w = arena(["a", "b"]), [a, b] = w.ids, T = w.T; w.native = false; T.CFG.battle.attackMs = 1e9; for (const id of w.ids) w.say(id, "!play 1"); w.tick(70); w.b(b).party[0].moves = []; return { w, a, b, T, s: w.b(a).party[0], u: w.allies(a)[0], v: w.allies(b)[0] }; };
    const cast = (q, k) => { const { w, a, b, s, u, v } = q; w.players[a].pos = [100, 81, 12]; w.players[b].pos = [104, 81, 12]; w.mobs[u.id].pos = [102, 81, 12]; w.mobs[v.id].pos = [104, 81, 20]; w.players[b].hp = 95; w.b(b).safeUntil = 0; w.now += 3000; u.nextAtk = v.nextAtk = 1e15; u.actUntil = 0; s.moves = [{ key: k, mul: 1, cdUntil: 0 }]; s.moveAt = 0; s.lastMove = ""; let n = 0; while (!s.lastMove && n++ < 12) w.tick(1); assert.strictEqual(s.lastMove, q.T.CFG.moves[k].name); s.moves = []; };
    const words = (q) => Object.keys(q.T.MESH).filter((e) => q.T.MESH[e] === "fx:" + q.a && q.w.mesh[e].opts.width === 0.02).map((e) => q.w.mesh[e].all.nameTagInfo.content[0].str), colour = (q, id) => (q.w.mobs[id] || q.w.players[id]).all.overlayColour;
    { const q = setup(), { w, b, T } = q, M = T.CFG.moves; for (const k in M) { assert.strictEqual(!!M[k].w, M[k].type === "phys" || M[k].type === "spec", k + " 擬音"); if (M[k].w) assert(M[k].w.length <= 8, k); }
      for (const k of ["push", "giga", "burn", "curse", "thunder", "guard"].filter((x) => M[x])) { const c0 = w.shakes || 0; cast(q, k); let word = "", tinted = false; for (let i = 0; i < 90; i++) { w.tick(1); word = words(q)[0] || word; tinted = tinted || !!colour(q, b); } if (M[k].w) { assert.strictEqual(word, M[k].w, k); assert(tinted, k + " 色"); assert(w.shakes > c0, k + " 揺れ"); } else assert(word, k + " 効果の文字"); assert(!colour(q, b), k + " 色が残った"); assert.strictEqual(words(q).length, 0); }
      const c0 = w.shakes; T.CFG.fx.words = false; T.CFG.fx.shake = 0; cast(q, "giga"); for (let i = 0; i < 80; i++) { w.tick(1); assert.strictEqual(words(q).length, 0); } assert.strictEqual(w.shakes, c0); T.CFG.fx.words = true; cast(q, "giga"); w.tick(16); w.leave(b); w.tick(60); assert.strictEqual(Object.keys(T.TINTS).length, 0); w.noErrors(); }
    // 回転の命令が使えないときは、最初の失敗で回さない出し方に切り替わる。設定で切ってあるときは一度も呼ばない
    for (const off of [false, true]) { const w = arena(["a"]), [id] = w.ids, T = w.T; if (off) T.CFG.fx.tilt = T.TILT.on = false; w.noTilt = true; for (const k in T.CFG.moves) T.PL[id].d.moves[k] = 1; const keys = Object.keys(T.CFG.moves); let turned = 0; for (let i = 0; i < keys.length; i += 4) { w.say(id, "!try " + T.CFG.moves[keys[i]].name); assert(T.PL[id].demo, keys[i]); let n = 0; while (T.PL[id].demo && n++ < 200) { w.tick(1); for (const e in T.MESH) if (w.mesh[e] && T.MESH[e].startsWith("demo:") && w.mesh[e].rot !== undefined) turned++; } assert(n < 180); } assert.strictEqual(T.TILT.on, false); if (off) assert.strictEqual(turned, 0); assert(!Object.values(T.MESH).some((g) => g.startsWith("demo:"))); w.noErrors(); }
  },

  "技の実演: 本人にだけ見え、ダメージがなく、終わると元の画面に戻り、途中でやめても残らない": () => {
    const w = arena(["a", "b"]), [a, b] = w.ids, T = w.T, P = T.PL[a]; for (const k in T.CFG.moves) P.d.moves[k] = 1; const mine = () => Object.keys(T.MESH).filter((e) => T.MESH[e] === "demo:" + a), clean = () => { assert(!P.demo); assert.strictEqual(mine().length, 0); assert.strictEqual(Object.values(T.MODELS).filter((x) => x === a).length, P.menu ? 1 : 0); };
    w.say(a, "!menu"); w.tick(2); P.menu.page = "movedetail"; Object.assign(P.menu, { move: "meteor", moveType: "spec", slot: 2, scroll: 1 }); T.renderMenu(a); w.tick(2); w.click(a, P.menu.ui.buttons[0]); assert(P.demo && !P.menu); assert.strictEqual(mine().length, 2);
    const c0 = w.effects.length, h = (w.hits || []).length; let n = 0, most = 0; while (P.demo && n++ < 200) { w.tick(1); most = Math.max(most, mine().length); for (const e of mine()) { assert.strictEqual(w.mesh[e].per[b].canSee, false); assert.strictEqual(w.mesh[e].per[a].canSee, true); } if (n === 5) { const c = w.join("c"); for (const e of mine()) assert.strictEqual(w.mesh[e].per[c].canSee, false); for (const e in T.MODELS) assert.strictEqual(w.mobs[e].per[c].canSee, false); } }
    assert(most > 5); assert.strictEqual(w.effects.length, c0); assert.strictEqual((w.hits || []).length, h); assert(P.menu); assert.deepStrictEqual([P.menu.page, P.menu.move, P.menu.slot, P.menu.scroll], ["movedetail", "meteor", 2, 1]); w.tick(5); clean(); w.say(a, "!close");
    for (const k of Object.keys(T.CFG.moves).filter((x, i) => i % 7 === 0)) { w.say(a, "!try " + T.CFG.moves[k].name); assert(P.demo, k); let i = 0; while (P.demo && i++ < 200) w.tick(1); assert(i < 180, k + " " + i); clean(); assert(!P.menu); }
    w.say(a, "!try meteor"); w.tick(30); w.say(a, "!menu"); w.tick(3); assert(P.menu); clean(); w.say(a, "!close"); w.say(a, "!try meteor"); w.tick(30); w.say(a, "!play 1"); clean(); w.say(a, "!try meteor"); assert(!P.demo, "出撃中は使えない"); w.say(a, "!lobby"); w.say(a, "!try meteor"); w.tick(30); w.leave(a); w.tick(20); assert(!Object.values(T.MESH).some((g) => g.startsWith("demo:"))); assert(!Object.values(T.MODELS).includes(a));
    w.say(b, "!try なにそれ"); assert(/!try 技名/.test(w.chat.at(-1)[1])); w.say(b, "!allmoves"); assert.strictEqual(Object.keys(T.PL[b].d.moves).length, 5, "管理者だけ"); w.noErrors();
  },

  "能力値: 物攻と特攻、レベルで伸びる基礎値、基礎値からの配分、前のセーブの引き継ぎ": () => {
    const w = arena(["a"], ["skeleton"]), [a] = w.ids, T = w.T, P = T.PL[a], m = () => T.findMob(P.d, P.sel), one = (lv, st) => T.getMobStats({ ...m(), lv, stats: { hp: 0, atk: 0, spa: 0, def: 0, spd: 0, ...st } });
    for (const k in T.CFG.mobs) assert(T.CFG.mobs[k].base.spa > 0); m().traitId = "ironwall"; for (const k of ["hp", "atk", "spa", "def", "spd"]) { assert(one(100)[k] > one(1)[k], k); assert(one(1, { [k]: 40 })[k] > one(1)[k], k); assert(one(1, { [k]: -40 })[k] < one(1)[k] && one(1, { [k]: -40 })[k] > one(1)[k] * 0.5, k); }
    // 物理技は物攻、特殊技は特攻だけで変わる
    const hit = (k, st) => T.rawDamage(one(50, st), T.CFG.moves[k], false); assert(hit("push", { atk: 50 }) > hit("push")); assert.strictEqual(hit("push", { spa: 50 }), hit("push")); assert(hit("ray", { spa: 50 }) > hit("ray")); assert.strictEqual(hit("ray", { atk: 50 }), hit("ray"));
    m().moves = ["ray", "zap", null]; assert.strictEqual(T.mainAttack(m()), "spa"); m().moves = ["push", "rush", null]; assert.strictEqual(T.mainAttack(m()), "atk");
    // ポイントが0でも、ほかの能力を削って回せる。1つにつき40まで
    m().statPoints = 0; w.say(a, "!menu"); w.tick(2); P.menu.page = "stats"; T.renderMenu(a); w.tick(2); const btn = (i) => { w.click(a, P.menu.ui.buttons[i - 1]); w.tick(1); }, hp = m().stats.hp; btn(1); assert.strictEqual(m().stats.hp, hp); for (let i = 0; i < 4; i++) btn(6); assert.strictEqual(P.menu.step, -10); for (let i = 0; i < 6; i++) btn(5); assert.strictEqual(m().stats.spd, -40); assert.strictEqual(m().statPoints, 40); btn(6); btn(6); btn(6); btn(3); assert.strictEqual(m().stats.spa, 40); assert.strictEqual(m().statPoints, 0);
    const keep = JSON.stringify(m()); w.leave(a); w.join("a"); assert.strictEqual(JSON.stringify(T.PL[a].d.mobs[0]), keep, "削った分も保存される");
    // 前の形のセーブ: 特攻は0から、足りないポイントは足す。もう一度読んでも増えない
    const o = T.unpackData(JSON.stringify({ v: 1, moves: { push: 2 }, mobs: [["m_1", "wolf", 11, 2, 0, 3, [1, 2, 3, 4], "swift", "heal", 0, 0, 0, ["push", null, null]]] })); assert.deepStrictEqual({ ...o.mobs[0].stats }, { hp: 1, atk: 2, spa: 0, def: 3, spd: 4 }); assert.strictEqual(o.mobs[0].statPoints, 13); assert.strictEqual(o.moves.push, 2); const o2 = T.unpackData(T.packData(o)); assert.strictEqual(o2.mobs[0].statPoints, 13); assert.strictEqual(o2.moves.push, 2);
    const all = T.newData(); for (const k in T.CFG.moves) all.moves[k] = 5; for (const k in T.CFG.mobs) all.mobs.push(JSON.parse(JSON.stringify({ ...o.mobs[0], typeId: k }))); const size = T.packData(all).length; console.log("    全部そろえたセーブ " + size + "文字"); assert(size < 6000); assert.strictEqual(Object.keys(T.unpackData(T.packData(all)).moves).length, 202); w.noErrors();
  },

  "経験値: 試合が終わったときにまとめて入る。ログアウトでも失わない": () => {
    const w = arena(["a", "b"]), [a, b] = w.ids, T = w.T, xp = (id) => { const m = w.d(id).mobs[0]; let n = m.xp; for (let l = 1; l < m.lv; l++) n += T.xpNeed(l); return n; }; w.native = false; T.CFG.battle.attackMs = 1e9; w.say(a, "!play 1"); w.say(b, "!play 1");
    let kills = 0; for (let i = 0; i < 2; i++) { w.tick(70); w.damage(a, b, 999); kills++; w.tick(80); } assert.strictEqual(xp(a), 0, "試合中は入らない"); const g = w.b(a).gain.xp; assert(g > 0); assert(new RegExp("試合後の経験値 \\+" + g).test(w.hud(a))); assert.strictEqual(w.b(a).gain.kills, 2);
    w.chat.length = 0; w.say(a, "!lobby"); assert.strictEqual(xp(a), g); const msg = w.chat.find((c) => /試合結果/.test(c[1]))[1]; assert(/倒した数 2/.test(msg)); assert(/Lv1 → Lv\d+  基礎値 .*HP 95→.*ポイント\+/.test(msg), msg); const m = w.d(a).mobs[0]; assert.strictEqual(m.statPoints, 5 + (m.lv - 1) * 3);
    w.say(a, "!play 1"); w.tick(70); w.say(a, "!lobby"); assert.strictEqual(xp(a), g, "倒さなければ増えない");
    w.say(a, "!play 1"); w.tick(70); w.damage(a, b, 999); const g2 = w.b(a).gain.xp; w.tick(140); assert.strictEqual(w.damage(b, a, 999), true); assert.strictEqual(xp(a), g + g2, "倒れたらそこまでの分"); w.tick(140); w.damage(a, b, 999); const g3 = w.b(a).gain.xp; assert(g3 > 0); w.leave(a); w.join("a"); assert.strictEqual(xp(a), g + g2 + g3, "ログアウトでも入る");
    // ソロ: 敵モブを倒した分は、帰ったときに入る
    w.say(a, "!play solo"); w.tick(140); const x0 = xp(a); let n = 0; for (const id of Object.keys(w.mobs)) if (T.UNITS[id] && T.UNITS[id].kind === "foe") { w.damage(a, id, 9999); n++; } assert(n > 0); w.tick(5); assert.strictEqual(xp(a), x0); w.say(a, "!lobby"); assert(xp(a) > x0); w.noErrors();
  },

  "技: ガチャで増え、同じ技はLvが上がり、最大なら返却。構成を保存する": () => {
    const w = arena(["a"], ["wolf", "bear"]), [a] = w.ids, T = w.T, P = T.PL[a], d = () => T.PL[a].d; assert.strictEqual(Object.keys(d().moves).length, 5);
    d().coins = 99; w.now += 1000; w.say(a, "!move"); assert.strictEqual(d().coins, 99); d().coins = 100; w.now += 1000; const n0 = Object.values(d().moves).reduce((x, y) => x + y); w.say(a, "!move"); assert(d().coins < 60); assert(Object.values(d().moves).reduce((x, y) => x + y) > n0); assert(d().pityMove < 10); d().moves = T.newData().moves; w.tick(400); w.now += 3000; assert.strictEqual(Object.keys(d().moves).length, 5);
    let n = 0; const total = Object.keys(T.CFG.moves).length + Object.keys(T.CFG.skills).length; d().coins = 1e6;
    while (Object.keys(d().moves).length < total && n++ < 1500) { const e0 = d().pityMove; w.now += 20000; w.say(a, "!move"); assert(d().pityMove < 10); w.tick(2); w.now += 1000; w.say(a, "!move"); }
    console.log("    技の全種まで 10連 " + n + "回"); assert.strictEqual(Object.keys(d().moves).length, total); assert(Object.values(d().moves).every((v) => v >= 1 && v <= 5)); assert(w.chat.some((x) => /5コイン返却/.test(x[1])) || n < 5);
    w.tick(400); w.now += 3000; w.say(a, "!menu"); w.tick(2); const btn = (i) => w.left(a, P.menu.ui.buttons[i === 0 ? 9 : i - 1]), m = () => T.findMob(P.d, P.sel);
    btn(1); assert.strictEqual(P.menu.page, "grow", "左クリックで押せる"); btn(5); assert.strictEqual(P.menu.page, "moves"); btn(5); assert(m().moves.every((k) => T.moveType(k) === "phys"), "得意な攻撃でそろえる"); btn(6); assert(m().moves.every((k) => T.moveType(k) === "support")); btn(7); assert.deepStrictEqual([...m().moves.map(T.moveType)], ["phys", "phys", "support"]);
    const before = [...m().moves]; btn(1); assert.strictEqual(P.menu.page, "movepick"); const list = T.ownedMoves(P.d); assert.strictEqual(list.length, 200); const pg = (i) => btn(i), lab = (re) => T.PAGES[P.menu.page](P, m()).items.findIndex((x) => re.test(x.label)) + 1; pg({ phys: 1, spec: 2 }[T.moveType(before[1])]); assert.strictEqual(P.menu.page, "movelist"); const nm = T.CFG.moves[before[1]].name; for (let i = 0; i < 20 && !lab(new RegExp("^" + nm + "$")); i++) btn(lab(/^次ページ/)); btn(lab(new RegExp("^" + nm + "$"))); assert.strictEqual(P.menu.page, "movedetail"); btn(lab(/に付ける$/)); assert.strictEqual(P.menu.page, "moves"); assert.deepStrictEqual([...m().moves], [before[1], before[0], before[2]], "別の枠の技は入れ替え");
    // 種類 → 一覧 → 詳細。戻るで1つずつ戻り、未所持の技も見られるが付けられない
    btn(3); const it = () => T.PAGES[P.menu.page](P, m()).items; for (const [i, t] of [[1, "phys"], [2, "spec"], [3, "support"], [4, "hinder"]]) { btn(i); const seen = new Set(); for (let j = 0; j < 40; j++) { for (const x of it().slice(0, 6)) if (!/ページ|表示/.test(x.label)) seen.add(x.label); btn(lab(/^次ページ/)); if (P.menu.scroll === 0) break; } assert.strictEqual(seen.size, T.ownedMoves(P.d, t).length, t); btn(0); assert.strictEqual(P.menu.page, "movepick"); }
    delete P.d.moves.wind; btn(3); btn(lab(/^表示/)); for (let j = 0; j < 40 && !lab(/^未 /); j++) btn(lab(/^次ページ/)); btn(lab(/^未 /)); assert.strictEqual(P.menu.move, "wind"); assert(!lab(/付ける/)); btn(lab(/^次の技/)); assert.notStrictEqual(P.menu.move, "wind"); assert(lab(/付ける/)); btn(lab(/^前の技/)); assert.strictEqual(P.menu.move, "wind"); P.d.moves.wind = 1; btn(0); assert.strictEqual(P.menu.page, "movelist"); btn(0); btn(lab(/^外す/)); assert.strictEqual(m().moves[2], null);
    const flat = (x) => JSON.stringify({ ...x, moves: Object.entries(x.moves).sort() }), keep = flat(P.d); w.leave(a); w.join("a"); assert.strictEqual(flat(d()), keep, "技も保存される");
    // 技ガチャができる前のセーブと、壊れた値
    const o = T.unpackData(JSON.stringify({ mobs: [["m_1", "wolf", 5, 2, 0, 0, [1, 2, 3, 4], "swift", "thunder"]] })); assert.strictEqual(o.moves.thunder, 1); assert.deepStrictEqual([...o.mobs[0].moves], ["push", "rush", "song"]);
    const x = T.unpackData(JSON.stringify({ moves: { giga: 99, constructor: 1, zz: 1 }, mobs: [["m_1", "wolf", 5, 2, 0, 0, [], "swift", "heal", 0, 0, 0, ["giga", "giga", "meteor"]]] })); assert.deepStrictEqual({ ...x.moves }, { giga: 5, heal: 1 }); assert.deepStrictEqual([...x.mobs[0].moves], ["giga", null, null]); w.noErrors();
  },

  "ガチャ: 普通のガチャは技も出るが、技ガチャだけの技は出ない": () => {
    const w = makeWorld(); w.moveShare = 0.2; w.load(); const a = w.join("a"), T = w.T, d = T.PL[a].d; w.say(a, "!gacha"); assert.strictEqual(d.mobs.length, 1, "最初は必ずモブ"); let mv = 0; w.tick(100);
    for (let i = 0; i < 300; i++) { d.coins = 1000; const c = w.chat.length; w.now += 9000; w.say(a, "!gacha10"); w.now += 1000; w.say(a, "!gacha10"); mv += w.chat.slice(c).join("").split(/物理技|特殊技|妨害技|サポート技|必殺技/).length - 1; }
    console.log("    普通のガチャで技が出た割合 " + (mv / 30).toFixed(1) + "%"); assert(mv > 480 && mv < 720, String(mv)); const all = Object.keys(T.CFG.moves).concat(Object.keys(T.CFG.skills)), only = all.filter((k) => T.moveDef(k).only); assert(only.length > 40 && only.length < 80, String(only.length));
    for (const k of only) assert(!d.moves[k], k); assert(Object.keys(d.moves).length > 125, String(Object.keys(d.moves).length)); assert.strictEqual(d.pityMove, 0); w.noErrors();
  },

  "指示モード: 攻撃、移動、呼び戻し。指示のない敵は追わない": () => {
    const w = arena(["a", "b"]), [a, b] = w.ids, T = w.T; w.native = false; T.CFG.battle.attackMs = 1e9; w.say(a, "!play 1"); w.say(b, "!play 1"); w.tick(70); const P = w.players, u = () => w.allies(a)[0], pos = () => w.mobs[u().id].pos, ai = () => w.mobs[u().id].ai;
    assert(!P[a].slots[3], "自動のときは指示の道具を配らない"); P[a].pos = [90, 81, 12]; P[b].pos = [99, 81, 12]; w.tick(8); assert.strictEqual(ai().st, "chasing", "自動"); w.say(a, "!order"); assert.strictEqual(P[a].slots[3].name, "Iron Fragment"); w.tick(60); assert.strictEqual(ai().st, "following", "指示がなければ追わない"); assert(/指示: ついてくる/.test(w.hud(a)));
    P[a].dir = [1, 0, 0]; w.press(a, 3); w.tick(40); assert.deepStrictEqual([ai().st, ai().t], ["chasing", b]); assert(Math.hypot(pos()[0] - 99, pos()[2] - 12) < 3); assert(/指示: 攻撃/.test(w.hud(a)));
    P[a].dir = [0, -0.35, -0.94]; w.press(a, 3); assert.strictEqual(w.b(a).order.kind, "go"); const g = w.b(a).order.pos; w.tick(60); assert(Math.hypot(pos()[0] - g[0], pos()[2] - g[2]) < 2.5, "指示した場所へ行く"); assert.strictEqual(ai().st, "watching"); const at = [...pos()]; P[a].pos = [85, 81, 16]; w.tick(60); assert(Math.hypot(pos()[0] - at[0], pos()[2] - at[2]) < 0.5, "その場で待つ");
    P[a].crouch = true; w.press(a, 3); w.tick(60); assert.strictEqual(ai().st, "following"); assert(Math.hypot(pos()[0] - 85, pos()[2] - 16) < 6); P[a].crouch = false;
    // 相手が倒れたら追従に戻る。置いて遠くへ行っても戻る
    P[a].pos = [90, 81, 12]; w.tick(20); P[a].dir = [1, 0, 0]; w.press(a, 3); assert.strictEqual(w.b(a).order.kind, "attack"); w.damage(a, b, 9999); w.tick(8); assert.strictEqual(w.b(a).order.kind, "follow"); P[a].dir = [0, -0.35, -0.94]; w.press(a, 3); P[a].pos = [119, 81, -18]; w.tick(70); assert.strictEqual(w.b(a).order.kind, "follow"); assert(Math.hypot(pos()[0] - 119, pos()[2] + 18) < 8);
    w.say(a, "!lobby"); assert(!P[a].slots[3]); w.leave(a); w.join("a"); assert.strictEqual(w.d(a).manual, true, "設定が残る"); w.now += 1000; w.say(a, "!menu"); w.tick(3); w.say(a, "4"); w.say(a, "6"); assert.strictEqual(w.d(a).manual, false); w.say(a, "!close"); w.say(a, "!play 1"); w.tick(20); assert(!P[a].slots[3]); w.noErrors();
  },

  "操作: 左クリックでも使え、スマホのタップで二重に動かず、照準だけでも押せる": () => {
    const w = arena(["a", "b"]), [a, b] = w.ids, T = w.T, P = T.PL[a]; w.players[a].held = 8; w.left(a); assert(P.menu); w.tick(3);
    const e = P.menu.ui.buttons[0]; w.now += 1000; w.g.onPlayerClick(a, false, undefined, undefined, undefined, "Air", e); w.now += 60; w.g.onPlayerAltAction(a, undefined, undefined, undefined, "Air", e); assert.strictEqual(P.menu.page, "grow", "タップで2回押されない");
    w.now += 1000; w.g.onPlayerClick(a, true, undefined, undefined, undefined, "Air", P.menu.ui.buttons[9]); assert.strictEqual(P.menu.page, "grow", "右クリックは二重に数えない");
    // メッシュが対象として届かなくても、見ているボタンを押せる
    for (const f of [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]]) { T.PL[a].menu && w.say(a, "!close"); w.players[a].dir = f; w.say(a, "!menu"); w.tick(3);
      for (const [i, pg] of [[0, "grow"], [6, "record"], [2, "dex"]]) { P.menu.page = "home"; T.renderMenu(a); w.tick(2); const m = w.mesh[P.menu.ui.buttons[i]], o = w.players[a].pos, v = [m.pos[0] - o[0], m.pos[1] + m.opts.size[1] / 2 - o[1] - 1.6, m.pos[2] - o[2]], l = Math.hypot(...v); w.players[a].dir = v.map((c) => c / l); w.left(a); assert.strictEqual(P.menu.page, pg, f + " " + i); } }
    w.say(a, "!close"); w.players[a].held = 0; const gate = Object.keys(T.FIX.gates)[0]; w.now += 2000; w.left(a, gate); assert.strictEqual(P.mode, "ffa1"); w.tick(20); w.players[a].held = 8; w.left(a); assert.strictEqual(P.mode, "ffa1", "出撃中の左クリックは攻撃だけ"); w.say(a, "!lobby");
    w.say(b, "!play duel"); w.now += 1000; w.left(b, Object.keys(T.FIX.duel)[0]); assert.strictEqual(T.PL[b].queue, 1); w.now += 1000; w.players[b].held = 8; w.left(b); assert.strictEqual(T.PL[b].mode, "duel"); w.say(b, "!lobby"); w.noErrors();
  },

  "メニュー: チャットに一覧を出さず、効果はボタンの案内に出す": () => {
    const w = arena(["a"]), [a] = w.ids, T = w.T; w.chat.length = 0; w.say(a, "!menu"); T.PL[a].menu.page = "trait"; T.renderMenu(a); w.tick(3); assert(!w.chat.some((x) => /---|\d: /.test(x[1])), JSON.stringify(w.chat)); assert(/特攻/.test(w.mesh[T.PL[a].menu.ui.buttons[0]].per[a].interactionPrompt)); assert(/%/.test(w.mesh[T.PL[a].menu.ui.buttons[0]].per[a].interactionPrompt)); w.noErrors();
  },

  "建築: setBlockRect の上限を超えない。上限が下がっても割って完成する": () => {
    const build = (max) => { const w = makeWorld().load(); w.rectMax = max; const o = w.join("owner"); w.say(o, "!buildworld"); let n = 0; while (w.T.building() && n < 60000) { w.tick(1); n++; } assert.strictEqual(Object.keys(JSON.parse(w.lobbyDb.mpp_built_v1)).length, 22); w.noErrors(); return [w, n]; };
    const [a, n] = build(360), [b, m] = build(100); assert(!a.overs, "上限超過"); assert(b.overs > 0); console.log("    全エリア " + (n / 20).toFixed(1) + "秒, 上限100のとき " + (m / 20).toFixed(1) + "秒");
    assert.strictEqual(a.blocks.size, b.blocks.size); for (const [k, v] of a.blocks) assert.strictEqual(b.blocks.get(k), v);
  },

  "ガチャ: 排出率と天井": () => {
    const w = makeWorld().load(), T = w.T, d = T.newData(), count = {}, N = 300000; let sinceE = 0, sinceL = 0, maxE = 0, maxL = 0;
    for (let i = 0; i < N; i++) { const r = T.rollRarity(d), o = T.CFG.gacha.rarities[r].order; count[r] = (count[r] || 0) + 1; sinceE++; sinceL++; maxE = Math.max(maxE, sinceE); maxL = Math.max(maxL, sinceL); if (o >= 2) sinceE = 0; if (o >= 3) sinceL = 0; }
    assert.strictEqual(maxE, 30); assert.strictEqual(maxL, 100);
    const plain = {}; for (let i = 0; i < N; i++) { const r = T.rollRarity({ pity: 0, pityEpic: 0 }); plain[r] = (plain[r] || 0) + 1; }
    for (const k in T.CFG.gacha.rarities) assert(Math.abs(plain[k] / N * 100 - T.CFG.gacha.rarities[k].rate) < 0.4, k);
    console.log("    天井なし: " + Object.keys(plain).map((k) => k + " " + (plain[k] / N * 100).toFixed(2) + "%").join(", "));
  },

  "ガチャ: 残高不足、欠片変換、石払い、Mythic 演出": () => {
    const w = makeWorld().load(), id = w.join("a"), T = w.T, P = T.PL[id];
    assert.strictEqual(P.d.coins, 200); w.say(id, "!gacha10"); assert.strictEqual(P.d.coins, 200); assert.strictEqual(P.d.mobs.length, 0);
    w.now += 1000; w.say(id, "!gacha"); assert.strictEqual(P.d.coins, 100); assert.strictEqual(P.d.mobs.length, 1); assert.strictEqual(P.d.party1, P.d.mobs[0].uid);
    const m = P.d.mobs[0]; T.grantMob(id, m.typeId); assert.strictEqual(P.d.mobs.length, 1); assert.strictEqual(m.shards, 1);
    w.now += 1000; w.g.onPlayerBoughtShopItem(id, "mpp_gacha", "normal:1:gems"); assert.strictEqual(P.d.gems, 0);
    P.d.coins = 1e6; T.CFG.gacha.rarities.mythic.rate = 1e9; w.now += 1000; w.say(id, "!gacha"); assert(w.chat.some((c) => c[0] === "*" && /Mythic/.test(c[1]))); w.tick(70); w.noErrors();
  },

  "イベントガチャ: 確率、ピックアップ、天井、日替わり": () => {
    const w = arena(["a"]), [a] = w.ids, T = w.T, E = T.CFG.gacha.event, d = T.newData(), N = 60000, n = {}; let since = 0, max = 0, top = 0;
    assert.strictEqual(Object.values(E.rates).reduce((x, y) => x + y, 0), 100);
    for (const day of [0, 1, 2]) { w.now = (30000 + day) * E.periodMs; assert(E.list.includes(T.currentEvent())); n[T.currentEvent().name] = 1; w.tick(20); assert(w.mesh[T.FIX.eventSign].all.nameTagInfo.content[0].str.includes(T.currentEvent().name)); assert(w.players[a].shop.mpp_gacha["event:1:coins"].customTitle.includes(T.currentEvent().name)); }
    assert.strictEqual(Object.keys(n).length, 3); for (const e of E.list) for (const k of e.pickup) assert(T.CFG.mobs[k]);
    const best = T.currentEvent().pickup[0]; for (let i = 0; i < N; i++) { since++; const k = T.rollMob(d, "event"); max = Math.max(max, since); if (k === best) { top++; since = 0; } } assert(max <= E.pity, "天井 " + max); console.log("    目玉 " + best + " " + (top / N * 100).toFixed(2) + "%, 最長 " + max + "回");
    assert.strictEqual(T.unpackData(T.packData(Object.assign(T.newData(), { pityEvent: 33 }))).pityEvent, 33); w.noErrors();
  },

  "ガチャ演出: 結果は最後、全レア度、スキップ、途中退出、出撃、同時進行": () => {
    const w = arena(["a", "b"]), [a, b] = w.ids, T = w.T, P = T.PL[a], times = []; P.d.coins = 1e9; const caps = () => Object.values(T.MESH).filter((g) => /capsule/.test(g)).length, sent = () => w.chat.filter((c) => c[0] === a && /回の結果/.test(c[1])).length;
    for (const k in T.CFG.gacha.rarities) for (const n of [1, 10]) {
      for (const q in T.CFG.gacha.rarities) T.CFG.gacha.rarities[q].rate = q === k ? 1e9 : 1e-9; P.d.pity = P.d.pityEpic = 0; w.bigTexts.length = 0; const c0 = sent(), t0 = w.now; w.now += 1000; w.say(a, n === 1 ? "!gacha" : "!gacha10"); assert(P.show); assert.strictEqual(sent(), c0, "演出が終わるまで結果を出さない");
      let peak = 0; while (P.show && w.now - t0 < 30000) { w.tick(1); peak = Math.max(peak, caps()); } assert(peak >= n && peak <= 16, "peak " + peak); assert.strictEqual(sent(), c0 + 1); assert.strictEqual(caps(), 0); assert.strictEqual(w.players[a].opts.cameraTint, undefined); assert(w.bigTexts.some((x) => x[1] === k.toUpperCase())); times.push(k + n + " " + ((w.now - t0 - 1000) / 1000).toFixed(1)); w.tick(80);
    }
    console.log("    演出の秒数: " + times.join(", "));
    w.now += 1000; let c = P.d.coins, s0 = sent(); w.say(a, "!gacha10"); w.tick(30); w.say(a, "!gacha10"); assert.strictEqual(P.d.coins, c - 900, "スキップでは払わない"); assert(!P.show); assert.strictEqual(sent(), s0 + 1); assert.strictEqual(caps(), 0); w.tick(200); assert.strictEqual(sent(), s0 + 1);
    w.say(a, "!gacha10"); w.now += 20000; w.tick(1); w.tick(1); assert(!P.show && !caps(), "長い停止のあとも順番どおり終わる"); w.noErrors(); w.tick(40);
    w.say(a, "!gacha10"); w.tick(30); w.say(a, "!play 1"); assert(!P.show); assert.strictEqual(P.mode, "ffa1"); assert.strictEqual(caps(), 0); w.say(a, "!lobby"); w.tick(40);
    T.PL[b].d.coins = 1e6; w.say(a, "!event 10"); w.say(b, "!event 10"); w.tick(40); assert(caps() >= 20); const size = JSON.parse(w.db.a.mpp_data_v1).coins; assert.strictEqual(size, P.d.coins, "演出前に保存済み"); w.leave(a); assert.strictEqual(caps(), 10); w.tick(250); assert.strictEqual(caps(), 0); w.noErrors();
  },

  "装備: 強化、エンチャント、再配布で増えない": () => {
    const w = makeWorld().load(), id = w.join("a"), T = w.T, P = T.PL[id], S = w.players[id].slots, buy = (c, k) => w.g.onPlayerBoughtShopItem(id, c, k);
    assert.strictEqual(S[0].name, "Wood Sword"); assert.strictEqual(S[46].name, "Wood Helmet"); assert.strictEqual(S[8].name, "Stick");
    buy("mpp_gear", "weapon"); assert.strictEqual(P.d.weaponTier, 0); assert.strictEqual(P.d.coins, 200);
    P.d.coins = 1e6; for (let i = 0; i < 8; i++) { buy("mpp_gear", "weapon"); buy("mpp_gear", "armor"); }
    assert.strictEqual(P.d.weaponTier, 5); assert.strictEqual(P.d.armorTier, 5); assert.strictEqual(S[0].name, "Moonstone Sword"); assert.strictEqual(S[50].name, "Astral Boots");
    assert.strictEqual(w.players[id].opts.receivingDamageMultiplier, 0.9);
    let c = P.d.coins; buy("mpp_enchant", "weapon:Damage"); buy("mpp_enchant", "weapon:Damage"); assert.strictEqual(c - P.d.coins, 900);
    assert.strictEqual(JSON.stringify(P.d.weaponEnchants), '[{"name":"Damage","level":2}]');
    assert.strictEqual(JSON.stringify(S[0].attributes.customAttributes), '{"enchantments":{"Damage":2},"enchantmentTier":"Tier 2"}');
    buy("mpp_enchant", "armor:Protection"); assert.strictEqual(S[47].attributes.customAttributes.enchantments.Protection, 1);
    for (let i = 0; i < 9; i++) buy("mpp_enchant", "weapon:Damage"); assert.strictEqual(P.d.weaponEnchants.find((e) => e.name === "Damage").level, 5); c = P.d.coins; buy("mpp_enchant", "weapon:random"); assert.strictEqual(P.d.coins, c); assert(!Object.values(w.players[id].shop.mpp_enchant).some((x) => /おまかせ/.test(x.customTitle)));
    S[4] = { name: "Book" }; S[5] = { name: "Moonstone Sword" }; T.givePlayerGear(id); assert(!S[5] && !S[4], "以前の本を回収"); w.players[id].held = 8; w.click(id); assert(P.menu, "棒で開く"); w.say(id, "!close"); assert.strictEqual(Object.keys(S).length, 7);
    P.d.armorTier = 0; T.givePlayerGear(id); assert(!S[46]); w.noErrors();
  },

  "エンチャント台: 効果とAuraを保存し、再配布・出撃・入り直しで消えない": () => {
    const w = arena(["a", "b"]), [a] = w.ids, T = w.T, pl = w.players[a], S = pl.slots; w.native = false;
    const table = (i, e) => { S[i].attributes = { customAttributes: { enchantmentTier: "Tier 5", enchantments: e } }; }, en = (i) => ({ ...w.players[a].slots[i].attributes.customAttributes.enchantments });
    assert.strictEqual(pl.opts.maxAuraLevel, 100); assert.strictEqual(pl.opts.inventoryItemsMoveable, true);
    w.d(a).coins = 1e5; w.g.onPlayerBoughtShopItem(a, "mpp_enchant", "weapon:Damage"); w.g.onPlayerBoughtShopItem(a, "mpp_enchant", "weapon:Damage");
    pl.aura = 5000; w.tick(20); assert.strictEqual(w.d(a).aura, 5000); pl.aura = 700; table(0, { Damage: 1, "Attack Speed": 2 }); table(47, { Protection: 3, "Health Regen": 1 }); w.tick(20);
    assert.deepStrictEqual(en(0), { "Attack Speed": 2, Damage: 2 }); assert.deepStrictEqual(en(47), { Protection: 3, "Health Regen": 1 }); assert(!S[46].attributes.customAttributes, "ほかの部位には付かない"); assert.strictEqual(w.d(a).aura, 700);
    // 反映前にすぐ強化・出撃しても失わない。別の場所に動かした装備も戻る
    table(0, { "Critical Damage": 3 }); w.g.onPlayerBoughtShopItem(a, "mpp_gear", "weapon"); assert.strictEqual(en(0)["Critical Damage"], 3); table(0, { "Vertical Knockback": 1 }); S[5] = S[0]; delete S[0]; w.say(a, "!play 1"); assert(!S[5]); assert.strictEqual(en(0)["Vertical Knockback"], 1); assert.strictEqual(en(0).Damage, 2); assert.strictEqual(pl.opts.inventoryItemsMoveable, false);
    w.say(w.ids[1], "!play 1"); w.tick(60); w.damage(a, w.ids[1], 999); assert.strictEqual(w.d(a).aura, 700 + 35 * 8); w.damage(w.ids[1], a, 1); w.tick(80); pl.aura = 1; w.say(a, "!lobby"); assert.strictEqual(pl.aura, 980, "戦闘中に減ったAuraは戻す"); assert.strictEqual(pl.opts.inventoryItemsMoveable, true);
    w.leave(a); w.join("a"); assert.strictEqual(w.players[a].aura, 980); assert.strictEqual(en(0)["Critical Damage"], 3); assert.strictEqual(en(47).Protection, 3); w.click(a, null, [0, 81, 0]);
    w.players[a].held = 8; w.g.onPlayerAltAction(a, 5, 81, 5, "Diamond Enchanting Table", null); assert(!T.PL[a].menu); w.noErrors();
  },

  "メニュー: 本人のみ表示、全ページ操作、閉じると全削除": () => {
    const w = makeWorld().load(), a = w.join("a"), b = w.join("b"), T = w.T, P = T.PL[a];
    const mine = () => Object.keys(T.MESH).filter((e) => T.MESH[e] === "menu:" + a);
    w.say(a, "!menu"); assert(mine().length > 0); w.say(a, "1"); assert.strictEqual(P.menu.page, "home"); w.say(a, "6"); assert.strictEqual(w.shopOpen.at(-1), "mpp_gear"); w.say(a, "7"); assert.strictEqual(P.menu.page, "record"); w.say(a, "0"); w.say(a, "0"); assert.strictEqual(mine().length, 0);
    for (const k in T.CFG.mobs) T.grantMob(a, k); P.d.coins = 1e7;
    w.players[a].held = 8; w.click(a); const ids = mine(); assert.strictEqual(ids.length, 38);
    const c = w.join("c");
    for (const e of ids) { assert.strictEqual(w.mesh[e].per[b].canSee, false); assert.strictEqual(w.mesh[e].per[c].canSee, false); assert(!w.mesh[e].per[b].interactable); }
    assert(ids.filter((e) => w.mesh[e].per[a].canSee).length > 15);
    // パネルは正面にあり、全メッシュが 1.5〜6 の距離
    for (const e of ids) { const q = w.mesh[e].pos, o = w.players[a].pos, dist = Math.hypot(q[0] - o[0], q[1] - o[1] - 1.6, q[2] - o[2]); assert(dist > 1.5 && dist < 6, "dist " + dist); assert((q[2] - o[2]) * w.players[a].dir[2] > 0); }
    // 実機で測った「メッシュは下端基準、文字は下端+0.55」の規則で、文字がボタンの中央に重なり、はみ出さないこと
    const U = P.menu.ui, up = (e) => w.mesh[e].pos[1], hh = (e) => w.mesh[e].opts.size[1];
    const board = ids.find((e) => w.mesh[e].opts.blockName === "Black Concrete" && !U.buttons.includes(e)), lay = (tag) => {
      const on = U.buttons.map((e, i) => i).filter((i) => w.mesh[U.buttons[i]].per[a].canSee), box = (i) => { const e = U.buttons[i], x = w.mesh[e]; return [x.pos[0], up(e) + hh(e) / 2, x.opts.size[0] / 2, hh(e) / 2]; };
      for (const i of on) {
        const q = box(i); assert(Math.abs(q[1] - (up(U.labels[i]) + 0.55)) < 0.1, tag + " 文字とボタンのずれ");
        assert(q[1] + q[3] < up(board) + hh(board) - 0.6 && q[1] - q[3] > up(board), tag + " 板の外");
        for (const k of on) if (k !== i) { const z = box(k); assert(Math.abs(q[0] - z[0]) >= q[2] + z[2] || Math.abs(q[1] - z[1]) >= q[3] + z[3], tag + " ボタンの重なり " + i + "," + k); }
        const t = w.mesh[U.labels[i]].per[a].nameTagInfo.content.find((c) => c.str).style.fontSize; assert(parseInt(t) >= 26, tag + " 文字が小さい " + t);
      }
      return on.length;
    };
    for (const e of U.labels.concat(Object.values(U.lines))) { const y = up(e) + 0.55; assert(y > up(board) && y < up(board) + hh(board), "板の外"); }
    const btn = (n) => w.click(a, P.menu.ui.buttons[n === 0 ? 9 : n - 1]), page = (n) => assert.strictEqual(P.menu.page, n), m = () => T.findMob(P.d, P.sel);
    assert.strictEqual(lay("home"), 9); btn(1); page("grow"); btn(1); page("level");
    btn(1); assert.strictEqual(m().lv, 2); assert.strictEqual(m().statPoints, 8); btn(2); assert.strictEqual(m().lv, 12); btn(3); assert.strictEqual(m().lv, 100); assert.strictEqual(m().statPoints, 302); btn(1); assert.strictEqual(m().lv, 100);
    btn(0); page("grow"); btn(2); page("limit"); btn(1); assert.strictEqual(m().stars, 1); m().shards = 28; const s1 = T.getMobStats(m()); for (let i = 0; i < 5; i++) btn(1); assert.strictEqual(m().stars, 5); assert.strictEqual(m().shards, 0); assert(T.getMobStats(m()).atk > s1.atk * 1.35);
    btn(0); btn(4); page("trait"); btn(1); assert.strictEqual(m().traitId, "brave"); const at = T.getMobStats(m()).atk; btn(2); assert.strictEqual(m().traitId, "ironwall"); assert(at > T.getMobStats(m()).atk); btn(8); assert.notStrictEqual(m().traitId, "ironwall");
    const sum = () => Object.values(m().stats).reduce((x, y) => x + y);
    btn(0); btn(3); page("stats"); btn(1); btn(6); btn(2); assert.strictEqual(m().stats.hp, 1); assert.strictEqual(m().stats.atk, 10); btn(8); assert.strictEqual(m().statPoints, 0); assert.strictEqual(sum(), 302);
    // おすすめ振りは、1つの能力に全部振るどの方法よりも総合力が高い
    btn(9); assert.strictEqual(m().statPoints, 302); assert.strictEqual(sum(), 0); const p0 = T.mobPower(m()); btn(7); assert.strictEqual(sum(), 302); assert.strictEqual(m().statPoints, 0); const best = T.mobPower(m()); assert(best > p0);
    for (const k of ["hp", "atk", "spa", "def", "spd"]) { const z = { ...m(), stats: { hp: 0, atk: 0, spa: 0, def: 0, spd: 0, [k]: 302 } }; assert(T.mobPower(z) <= best, k); }
    btn(9); btn(6); btn(5); assert.strictEqual(m().stats.spd, 302); assert(T.getMobStats(m()).spd <= 1.8);
    btn(0); btn(6); page("skill"); btn(1 + T.ownedMoves(P.d, "ult").indexOf("heal")); assert.strictEqual(m().skillId, "heal"); btn(3); assert.strictEqual(m().skillId, "shockwave", "持っている2種から選び直す");
    for (const k in T.CFG.skills) P.d.moves[k] = 1; for (const k in T.CFG.moves) P.d.moves[k] = 5;
    btn(0); btn(0); page("home"); btn(2); page("mobs"); const pw = P.d.mobs.slice().sort((x, y) => T.mobPower(y) - T.mobPower(x)); assert.strictEqual(T.PAGES.mobs(P).items[0].label.split(" ")[0], T.CFG.mobs[pw[0].typeId].name);
    btn(3); assert.strictEqual(P.sel, pw[2].uid); btn(7); btn(1); assert.strictEqual(P.sel, pw[6].uid); btn(1); page("grow");
    btn(0); btn(4); page("party"); btn(5); assert.strictEqual(P.d.party1, pw[0].uid); assert.deepStrictEqual([...P.d.party2], [pw[0].uid, pw[1].uid]);
    btn(1); assert.strictEqual(P.d.party1, P.sel); btn(2); assert.strictEqual(P.d.party2.length, 2); assert(P.d.party2.includes(P.sel)); btn(2); assert(!P.d.party2.includes(P.sel)); btn(1); assert.strictEqual(P.d.party1, null);
    // 全ページで配置と文字の大きさを確認
    for (const g of Object.keys(T.PAGES)) for (const lv of [1, 100]) { m().lv = lv; P.menu.page = g; P.menu.scroll = 0; T.renderMenu(a); lay(g); }
    for (const page of Object.keys(T.PAGES)) { P.menu.page = page; T.renderMenu(a); for (let n = 1; n <= 9; n++) { if (/^(sortie|room|movegacha|movedetail)/.test(page)) break; btn(n); P.menu.page = page; } assert(T.PAGES[page](P, m()).items.length <= 9); }
    w.click(a); assert(P.menu, "パネルを向いて本を使っても閉じない"); w.players[a].dir = [0, 0, 1]; w.click(a); assert(!P.menu); assert.strictEqual(mine().length, 0);
    w.say(a, "!menu"); w.players[a].pos = [0, 90, 0]; w.tick(20); assert(!P.menu, "離れると閉じる"); assert.strictEqual(mine().length, 0);
    w.say(a, "!menu"); w.leave(a); assert.strictEqual(Object.keys(T.MESH).length, 0); assert.strictEqual(Object.keys(w.mesh).length, 0);
    // 削除に失敗しても次の巡回で必ず消える
    w.say(b, "!menu"); w.failDelete = true; w.leave(b); assert(Object.keys(w.mesh).length > 0); w.failDelete = false; w.tick(20); assert.strictEqual(Object.keys(w.mesh).length, 0); w.noErrors();
  },

  "メニュー: 選んだ本物のモブが本人にだけ見え、必ず片付く": () => {
    const w = arena(["a", "b"]), [a, b] = w.ids, T = w.T, P = T.PL[a], ids = () => Object.keys(w.mobs);
    P.d.mobs = []; P.d.party1 = null; P.d.party2 = []; P.sel = null; w.say(a, "!menu"); assert.strictEqual(ids().length, 0, "未所持"); w.say(a, "!close"); for (const k in T.CFG.mobs) T.grantMob(a, k);
    w.say(a, "!menu"); const c = w.join("c"); w.say(a, "2");
    for (const k in T.CFG.mobs) {
      P.sel = P.d.mobs.find((m) => m.typeId === k).uid; T.renderMenu(a); assert.strictEqual(ids().length, 1); const m = w.mobs[ids()[0]], o = P.menu.anchor;
      assert.strictEqual(m.type, T.CFG.mobs[k].type); assert.strictEqual(m.scale, T.CFG.mobs[k].view); assert.deepStrictEqual({ ...m.ai }, { st: "watching", t: a });
      assert.strictEqual(m.per[a].canSee, true); for (const q of [b, c]) assert.strictEqual((m.per[q] && "canSee" in m.per[q] ? m.per[q] : m.all).canSee, false); for (const q of [b, c]) assert.strictEqual(m.per[q].opacity, 0); assert.strictEqual(m.per[a].opacity, 1);
      const dist = Math.hypot(m.pos[0] - o[0], m.pos[2] - o[2]); assert(dist > 2 && dist < 3, "距離 " + dist); assert(Math.abs(m.pos[1] - o[1]) < 0.3, "床の上"); assert((m.pos[0] - o[0]) * P.menu.f[0] + (m.pos[2] - o[2]) * P.menu.f[1] < T.CFG_M.dist - 0.5, "板の手前");
    }
    let e = ids()[0]; T.renderMenu(a); w.tick(40); assert.deepStrictEqual(ids(), [e], "選び直さなければ出し直さない"); assert.strictEqual(w.damage(b, e, 5), false); assert.strictEqual(w.damage(e, a, 5), false);
    const home = w.mobs[e].pos.slice(); w.mobs[e].pos[0] += 2; w.tick(20); assert.deepStrictEqual(w.mobs[e].pos.slice(), home, "押されたら戻る");
    delete w.mobs[e]; w.g.onMobDespawned(e); w.tick(20); assert.strictEqual(ids().length, 1, "消えたら出し直す"); w.say(a, "!close"); assert.strictEqual(ids().length, 0);
    w.mobCap = 0; w.say(a, "!menu"); assert.strictEqual(ids().length, 0); w.mobCap = 100; w.tick(20); assert.strictEqual(ids().length, 1, "空きが出たら出す");
    w.say(a, "!solo 1"); w.tick(5); assert(!ids().some((i) => T.MODELS[i]), "出撃で消える"); w.say(a, "!lobby"); w.tick(5); w.say(a, "!menu"); assert.strictEqual(ids().length, 1);
    w.failDespawn = true; w.leave(a); w.failDespawn = false; w.tick(120); assert.strictEqual(ids().length, 0, "退出、削除失敗でも残らない"); assert.strictEqual(Object.keys(T.MODELS).length, 0); w.noErrors();
  },

  "図鑑: 持っているモブだけ載り、記録が残る。メニューから出撃できる": () => {
    const w = arena(["a"]), [a] = w.ids, T = w.T, P = T.PL[a]; P.d.mobs = []; P.d.party1 = null; P.d.party2 = []; P.sel = null;
    w.say(a, "!dex"); assert(!P.menu, "未所持では開かない"); w.say(a, "!menu"); w.say(a, "3"); assert.strictEqual(P.menu.page, "home"); w.say(a, "!close");
    for (const k of ["pig", "frostgolem", "wolf", "sheep"]) T.grantMob(a, k); w.say(a, "!dex"); assert.strictEqual(P.menu.page, "dex");
    const names = () => T.PAGES.dex(P).items.map((i) => i.label); assert.deepStrictEqual([...names()], ["フロストゴーレム", "オオカミ", "ブタ", "ヒツジ"], "レア度順、所持のみ");
    w.say(a, "2"); assert.strictEqual(P.menu.page, "dexmob"); assert.strictEqual(T.findMob(P.d, P.sel).typeId, "wolf"); const line = (k) => w.mesh[P.menu.ui.lines[k]].per[a].nameTagInfo.content[0].str;
    const now = line("power"); w.say(a, "3"); assert.notStrictEqual(line("power"), now); assert(line("rank").includes("Lv100")); assert.strictEqual(T.findMob(P.d, P.sel).lv, 1, "予想を見ても育たない"); w.say(a, "3"); assert.strictEqual(line("power"), now);
    w.say(a, "5"); assert.strictEqual(T.findMob(P.d, P.sel).typeId, "pig"); w.say(a, "4"); w.say(a, "2"); assert.strictEqual(P.d.party1, P.sel); w.say(a, "6"); assert.strictEqual(P.menu.page, "dexmob", "表示だけの項目");
    w.say(a, "0"); assert.strictEqual(P.menu.page, "dex"); w.say(a, "0"); w.say(a, "5"); w.say(a, "3"); assert.strictEqual(P.mode, "solo"); assert(!P.menu);
    const wolf = P.d.mobs.find((m) => m.typeId === "wolf"); assert.strictEqual(wolf.sorties, 1); T.countKill(a); assert.strictEqual(wolf.kills, 1); assert.strictEqual(P.d.mobs[0].kills, 0);
    w.say(a, "!lobby"); w.leave(a); w.join("a"); const again = T.PL[a].d.mobs.find((m) => m.typeId === "wolf"); assert.strictEqual(again.kills, 1); assert.strictEqual(again.sorties, 1);
    const old = JSON.parse(w.db.a.mpp_data_v1); old.mobs = old.mobs.map((m) => m.slice(0, 10)); assert.strictEqual(T.unpackData(JSON.stringify(old)).mobs[2].kills, 0, "記録のない以前のデータ"); w.noErrors();
  },

  "メニュー: 処理時間が足りなくても、途中で失敗しても、最後まで描く": () => {
    const ok = (w, a) => { const U = w.T.PL[a].menu.ui; return w.T.PL[a].menu.jobs.length === 0 && U.buttons.length === 10 && U.buttons.every((e, i) => { const see = w.mesh[e].per[a]; return !see.canSee || (w.mesh[U.labels[i]].per[a].nameTagInfo && w.mesh[e].opts.blockName !== undefined && see.interactable !== undefined); }) && w.mesh[U.buttons[9]].opts.blockName === "Red Concrete" && w.mesh[U.lines.title].per[a].nameTagInfo; };
    const w = arena(["a"]), [a] = w.ids, T = w.T; T.CFG.menu.jobsPerTick = 12; w.say(a, "!menu"); assert(!T.PL[a].menu.ready); w.tick(12); assert(ok(w, a), "分割して完成"); w.say(a, "1"); w.tick(4); assert.strictEqual(T.PL[a].menu.page, "grow"); assert(ok(w, a)); w.say(a, "!close");
    let n = 0; w.nearInterrupt = () => true; w.say(a, "!menu"); w.tick(150); assert(ok(w, a), "毎回途中で時間切れ"); w.say(a, "!close"); assert(!Object.values(T.MESH).some((g) => /^menu/.test(g))); w.nearInterrupt = null;
    // 作成中に閉じる / 抜ける
    w.say(a, "!menu"); w.say(a, "!close"); w.tick(5); assert(!Object.values(T.MESH).some((g) => /^menu/.test(g))); w.noErrors();
    // 文字1つの設定が拒否されても、ボタンは並ぶ
    w.rejectTag = "メニュー"; w.say(a, "!menu"); w.tick(14); w.rejectTag = null; assert.strictEqual(w.mesh[T.PL[a].menu.ui.buttons[9]].opts.blockName, "Red Concrete"); assert(w.chat.some((x) => /不具合の記録/.test(x[1])) || w.logs.length === 1);
  },

  "部屋: 乱闘は選べて定員があり、ソロ稼ぎは専用、部屋が違えば攻撃できない": () => {
    const names = []; for (let i = 0; i < 12; i++) names.push("r" + i); const w = arena(names), I = w.ids, T = w.T, room = (id) => T.PL[id].room; w.native = false;
    for (const id of I.slice(0, 8)) w.say(id, "!play 1"); assert(I.slice(0, 8).every((id) => room(id) === "ffa1"), "人がいる部屋へ集まる"); w.say(I[8], "!play 1"); assert.strictEqual(room(I[8]), "ffa1-2", "満員なら次の部屋");
    w.say(I[9], "!play 1 1"); assert.strictEqual(T.PL[I[9]].mode, null, "満員の部屋は選べない"); w.say(I[9], "!play 1 9"); assert.strictEqual(T.PL[I[9]].mode, null); w.say(I[9], "!play 1 3"); assert.strictEqual(room(I[9]), "ffa1-3"); assert.strictEqual(T.areaAt(w.players[I[9]].pos), "ffa1-3"); assert(/ルーム3/.test(w.hud(I[9])));
    w.tick(70); assert.strictEqual(w.damage(I[8], I[9], 5), false); assert.strictEqual(w.damage(I[8], I[0], 5), false); assert.strictEqual(w.damage(I[1], I[0], 5), true); w.damage(I[8], I[9], 1);
    w.players[I[9]].hp = 0; w.players[I[9]].diedAt = w.now; w.tick(80); assert.strictEqual(T.areaAt(w.players[I[9]].pos), "ffa1-3", "同じ部屋で復活"); assert.strictEqual(T.PL[I[9]].mode, "ffa1");
    // メニューから部屋を選ぶ
    w.say(I[10], "!menu"); w.say(I[10], "5"); w.say(I[10], "1"); assert.strictEqual(T.PL[I[10]].menu.page, "roomffa1"); assert(T.PAGES.roomffa1().items[1].label.includes("8人")); w.say(I[10], "4"); assert.strictEqual(room(I[10]), "ffa1-3");
    for (const id of I) w.say(id, "!lobby"); for (const id of I.slice(0, 6)) w.say(id, "!solo 1"); assert.deepStrictEqual(I.slice(0, 5).map(room), [...T.ROOMS.solo]); assert.strictEqual(T.PL[I[5]].mode, null, "5部屋で満員");
    w.tick(160); for (const id of I.slice(0, 5)) { assert(w.foes(id).length > 0); for (const u of w.foes(id)) assert.strictEqual(T.areaAt(w.mobs[u.id].pos), room(id), "敵は自分の部屋にだけ出る"); }
    w.say(I[2], "!lobby"); w.say(I[5], "!solo 1"); assert.strictEqual(room(I[5]), "solo-3", "空いた部屋に入る"); for (const id of I) w.say(id, "!lobby"); w.consistent(); w.noErrors();
  },

  "1vs1: 10試合を同時に進め、あふれた組は空くまで待つ": () => {
    const names = []; for (let i = 0; i < 22; i++) names.push("v" + i); const w = arena(names), I = w.ids, T = w.T, D = T.DUEL; w.native = false; T.CFG.battle.attackMs = 1e9;
    for (const id of I) w.say(id, "!duel 1"); w.tick(70); assert.strictEqual(D.matches.length, 10); assert.strictEqual(new Set(D.matches.map((m) => m.room)).size, 10); assert.strictEqual(D.queues[1].length, 2);
    for (const m of D.matches) for (const id of m.ids) { assert.strictEqual(T.areaAt(w.players[id].pos), m.room); assert.strictEqual(T.PL[id].room, m.room); } w.tick(100); assert(D.matches.every((m) => m.phase === "fight"), "場外扱いにならない");
    const [m1, m2] = D.matches; assert.strictEqual(w.damage(m1.ids[0], m2.ids[0], 5), false, "別の試合には干渉しない"); w.damage(m2.ids[0], m2.ids[1], 9999); assert.strictEqual(m2.phase, "end"); assert.strictEqual(m1.phase, "fight"); assert.strictEqual(w.d(m2.ids[0]).wins, 1); assert.strictEqual(w.d(m1.ids[0]).wins, 0);
    w.tick(150); assert.strictEqual(D.matches.length, 10); assert.strictEqual(D.queues[1].length, 0); assert.strictEqual(D.matches.at(-1).room, m2.room, "空いた部屋を使う"); for (const id of I) w.say(id, "!lobby"); w.tick(80); assert.strictEqual(D.matches.length, 0); w.consistent(); w.noErrors();
  },

  "メニュー: 開いている間は本人だけ看板の文字を消し、閉じると戻す": () => {
    const w = arena(["a", "b"]), [a, b] = w.ids, T = w.T, tag = (id, e) => { const t = w.mesh[e].per[id].nameTagInfo; return t ? t.content[0].str : " "; }, L = Object.keys(T.LABELS); assert(L.length > 8);
    const before = L.map((e) => tag(a, e)); w.say(a, "!menu"); for (const e of L) { assert.strictEqual(tag(a, e), " "); assert.notStrictEqual(tag(b, e), " "); }
    w.d(b).kills = 5; T.updateRank(b); for (const e in T.LABELS) assert.strictEqual(tag(a, e), " ", "開いている間に更新された看板"); w.say(a, "!close"); for (const e in T.LABELS) assert.notStrictEqual(tag(a, e), " "); assert.strictEqual(tag(a, L[0]), before[0]); w.noErrors();
  },

  "メニュー: 40人同時でもメッシュ上限を超えず、あふれた人はチャット操作": () => {
    const w = makeWorld().load(); const ids = []; for (let i = 0; i < 40; i++) ids.push(w.join("u" + i));
    ids.forEach((id) => { w.T.grantMob(id, "wolf"); w.say(id, "!menu"); }); console.log("    最大メッシュ " + w.maxMesh + "個 (3D表示 " + ids.filter((i) => w.T.PL[i].menu.ui).length + "人)");
    assert(w.maxMesh <= w.T.CFG.menu.meshBudget); const last = ids.at(-1); assert(!w.T.PL[last].menu.ui); w.T.PL[last].d.coins = 1000; w.say(last, "1"); w.say(last, "1"); w.say(last, "1"); assert.strictEqual(w.T.PL[last].d.mobs[0].lv, 2); w.noErrors();
  },

  "保存: 往復、壊れたデータ、読み込み失敗、退出時保存": () => {
    const w = makeWorld().load(), id = w.join("a"), T = w.T, P = T.PL[id];
    for (const k in T.CFG.mobs) T.grantMob(id, k); P.d.coins = 1234; P.d.wins = 7; P.d.mobs[3].lv = 50; P.d.weaponEnchants = [{ name: "Damage", level: 3 }];
    const before = JSON.stringify(P.d); console.log("    全13種所持時の保存サイズ " + T.packData(P.d).length + "文字");
    w.leave(id); w.join("a"); assert.strictEqual(JSON.stringify(T.PL[id].d), before);
    w.db.a.mpp_data_v1 = "{broken"; w.logs.length = 0; w.leave(id); w.db.a.mpp_data_v1 = "{broken"; w.join("a"); assert.strictEqual(T.PL[id].d.coins, 200); assert.strictEqual(w.db.a.mpp_data_v1_bak, "{broken");
    w.leave(id); w.db.a.mpp_data_v1 = before2(T); w.throwLoad = true; w.join("a"); w.throwLoad = false; T.addCoins(id, 5); w.tick(60); w.leave(id); assert.strictEqual(w.db.a.mpp_data_v1, before2(T), "読み込み失敗時は上書きしない");
    w.db.a.mpp_data_v1 = JSON.stringify({ coins: "x", weaponTier: 99, mobs: [["m_4", "ghost", 1], ["m_9", "wolf", 999, 9, -4, 3, null, "zz", "zz"], 5], party1: "m_4", party2: ["m_9", "m_9"], weaponEnchants: [{ name: "Damage", level: 99 }] });
    w.join("a"); const d = T.PL[id].d; assert.strictEqual(d.coins, 200); assert.strictEqual(d.weaponTier, 5); assert.strictEqual(d.mobs.length, 1); assert.strictEqual(d.mobs[0].lv, 100); assert.strictEqual(d.party1, null); assert.strictEqual(d.party2.length, 1); assert.strictEqual(d.nextUid, 10); assert.strictEqual(d.weaponEnchants[0].level, 5);
    d.coins = 200; T.addCoins(id, 50); w.tick(45); assert.strictEqual(JSON.parse(w.db.a.mpp_data_v1).coins, 250, "数秒以内に自動保存");
    function before2(t) { const x = t.newData(); x.coins = 777; return t.packData(x); }
  },

  "第2回の接続口: registerMode": () => {
    const w = makeWorld().load(), a = w.join("a"), b = w.join("b"), T = w.T, ev = [];
    w.lobbyDb.mpp_built_v1 = JSON.stringify({ lobby: 1, ffa1: 1 }); w.load(); w.tick(20); const U = w.T; const o = U.CFG.areas.lobby.origin, gate = (id) => { w.now += 2000; w.g.onBlockStandStart(id, o[0] - 12, o[1], o[2] - 13, "Red Concrete"); };
    assert.strictEqual(w.g.onPlayerDamagingOtherPlayer(a, b), "preventDamage");
    U.registerMode("ffa1", { onEnter: (id) => ev.push("in " + id), onLeave: (id) => ev.push("out " + id), onTick: () => ev.push("t"), onRespawn: () => [1, 2, 3], allowDamage: () => true });
    gate(a); assert.strictEqual(U.PL[a].mode, null, "未編成では入れない"); U.grantMob(a, "wolf"); U.grantMob(b, "bear"); gate(a); assert.strictEqual(U.PL[a].mode, "ffa1");
    assert.strictEqual(w.g.onPlayerDamagingOtherPlayer(a, b), "preventDamage"); gate(b); assert.strictEqual(w.g.onPlayerDamagingOtherPlayer(a, b), undefined);
    assert.deepStrictEqual([...w.g.onRespawnRequest(a)], [1, 2, 3]); w.tick(1); w.say(a, "!lobby"); assert.strictEqual(U.PL[a].mode, null); w.leave(b);
    assert.deepStrictEqual(ev.filter((e) => e !== "t"), ["in " + a, "in " + b, "out " + a, "out " + b]); assert(ev.includes("t")); w.noErrors();
  },
};

// 乱数を固定して毎回同じ結果にする。SEED=数字 で別の並びを試せる
let rndState = (Number(process.env.SEED) || 1) * 48271 % 2147483647;
function seededRandom() { return (rndState = (rndState * 16807) % 2147483647) / 2147483647; }

// 全エリア建築済みの戦闘用ワールド。床だけ置いた簡易地形を使う
function arena(names, mobs, mixed) {
  const w = makeWorld(); w.alwaysLoaded = true; w.load();
  w.lobbyDb.mpp_built_v1 = JSON.stringify(Object.fromEntries(Object.keys(w.T.CFG.areas).map((k) => [k, 1])));
  const A = w.T.CFG.areas;
  for (const k in A) for (let x = -A[k].half; x < A[k].half; x++) for (let z = -A[k].half; z < A[k].half; z++) w.blocks.set([A[k].origin[0] + x, 80, A[k].origin[2] + z].join(), "Grass Block");
  w.blocks.set("0,80,0", "Block of Moonstone");
  w.load(); w.ids = names.map((n) => w.join(n)); w.tick(21);
  for (const id of w.ids) { for (const m of mobs || ["wolf", "bear"]) w.T.grantMob(id, m); if (!mixed) for (const m of w.T.PL[id].d.mobs) Object.assign(m, { traitId: "brave", skillId: "shockwave", moves: [null, null, null] }); w.now += 100; }
  w.b = (id) => w.T.PL[id].b; w.d = (id) => w.T.PL[id].d;
  w.allies = (id) => Object.values(w.T.UNITS).filter((u) => u.owner === id && u.kind === "ally");
  w.foes = (id) => Object.values(w.T.UNITS).filter((u) => u.owner === id && u.kind === "foe");
  w.press = (id, slot) => { w.players[id].held = slot; w.click(id); };
  w.hud = (id) => w.players[id].opts.RightInfoText.map((l) => l.str).join("");
  w.consistent = () => { assert.deepStrictEqual(Object.keys(w.mobs).sort(), Object.keys(w.T.UNITS).sort(), "管理外のモブが残っている"); assert.deepStrictEqual(Object.keys(w.mesh).sort(), Object.keys(w.T.MESH).sort(), "管理外のメッシュが残っている"); };
  return w;
}

Object.assign(tests, {
  "相棒: 召喚、名札、性能反映、追従、ワープ、帰還で回収": () => {
    const w = arena(["a"]), [a] = w.ids, T = w.T; const m = w.d(a).mobs[0]; m.lv = 20; m.stars = 3; m.traitId = "ironwall"; m.stats.hp = 10;
    w.say(a, "!play 1"); w.tick(12); assert.strictEqual(w.allies(a).length, 1); const u = w.allies(a)[0], mob = w.mobs[u.id], st = T.getMobStats(m);
    assert.strictEqual(mob.type, "Wolf"); assert.strictEqual(mob.hp, st.hp); assert.strictEqual(mob.set.runningSpeedMultiplier, st.spd);
    assert.strictEqual(mob.all.nameTagInfo.content[0].str, "[a] オオカミ Lv.20 ★3"); assert.strictEqual(mob.all.nameTagInfo.content[0].style.color, T.CFG.gacha.rarities.rare.color);
    assert.strictEqual(mob.per[a].canAttack, false);
    const S = w.players[a].slots; assert.strictEqual(S[0].name, "Wood Sword"); assert.strictEqual(S[1].name, "Moonstone Fragment"); assert(!S[2]); assert.strictEqual(S[8].name, "Wooden Key");
    assert.strictEqual(w.players[a].opts.maxHealth, 100 + st.passive.hp); assert.strictEqual(w.players[a].hp, 100 + st.passive.hp);
    assert(Math.abs(w.players[a].opts.receivingDamageMultiplier - (1 - st.passive.take)) < 1e-9);
    w.players[a].pos = [90, 81, 5]; w.tick(40); assert(Math.hypot(mob.pos[0] - 90, mob.pos[2] - 5) < 6, "追従");
    w.players[a].pos = [118, 81, -18]; w.tick(5); assert(Math.hypot(mob.pos[0] - 118, mob.pos[2] + 18) < 4, "ワープ");
    w.say(a, "!menu"); assert(!T.PL[a].menu, "出撃中はメニューを開けない");
    w.press(a, 8); assert.strictEqual(T.PL[a].mode, null); assert.strictEqual(T.areaAt(w.players[a].pos), "lobby"); assert.strictEqual(Object.keys(w.mobs).length, 0); assert.strictEqual(S[8].name, "Stick"); assert(!S[1]); assert.strictEqual(w.players[a].opts.maxHealth, undefined); assert.strictEqual(w.players[a].hp, 100);
    w.say(a, "!play 2"); w.tick(12); assert.strictEqual(w.allies(a).length, 2); assert.strictEqual(S[2].name, "Diamond Fragment"); w.leave(a); assert.strictEqual(Object.keys(w.mobs).length, 0); w.consistent(); w.noErrors();
  },

  "特性: 6種の効果": () => {
    const w = arena(["a", "b"]), [a, b] = w.ids, T = w.T, m = w.d(a).mobs[0];
    const st = (t) => { m.traitId = t; return T.getMobStats(m); }; const base = st("spirit");
    assert(Math.abs(st("brave").atk / base.atk - 1.15) < 0.02); assert(Math.abs(st("brave").skillMul / base.skillMul - 1.15) < 1e-9); assert(Math.abs(st("ironwall").damageTakenMul / base.damageTakenMul - 0.8) < 1e-9);
    assert.strictEqual(base.skillCdMs, Math.round(st("brave").skillCdMs * 0.8)); assert(st("swift").spd > base.spd);
    const go = (t) => { m.traitId = t; w.say(a, "!lobby"); w.effects.length = 0; w.say(a, "!play 1"); w.tick(14); };
    go("swift"); assert(w.effects.some((e) => e[0] === a && e[1] === "Speed")); w.effects.length = 0; w.tick(110); assert(w.effects.some((e) => e[1] === "Speed"), "掛け直し");
    go("regen"); w.players[a].hp = 50; w.mobs[w.allies(a)[0].id].hp = 20; w.tick(61); assert.strictEqual(w.players[a].hp, 53); assert(w.mobs[w.allies(a)[0].id].hp > 20);
    go("vampire"); w.say(b, "!play 1"); w.tick(60); w.players[b].pos = w.players[a].pos.map((v, i) => v + (i === 0 ? 3 : 0)); w.players[a].hp = 50; w.native = false; w.tick(40); assert(w.players[a].hp > 50, "吸血"); w.noErrors();
  },

  "AI: 敵だけを攻撃し、主人と味方には当てない。相棒は15秒で復帰": () => {
    const w = arena(["a", "b"]), [a, b] = w.ids, T = w.T; w.say(a, "!play 2"); w.say(b, "!play 2"); w.tick(60);
    w.players[a].pos = [100, 81, 12]; w.players[b].pos = [105, 81, 12]; for (const id of w.ids) for (const u of w.allies(id)) w.mobs[u.id].pos = w.players[id].pos.slice();
    w.players[a].pos = [-100, 81, 14]; w.players[b].pos = [-95, 81, 14]; w.hits = []; w.tick(120);
    const owner = (id) => (T.UNITS[id] ? T.UNITS[id].owner : id); assert(w.hits.length > 5, "攻撃した " + w.hits.length);
    for (const [x, y] of w.hits) if (T.UNITS[x] && (T.UNITS[y] || w.players[y])) assert.notStrictEqual(owner(x), owner(y), "味方を攻撃");
    for (const [x, y, n] of w.hits) if (w.mobs[x] && w.players[y]) assert(n < 18);
    w.say(b, "!lobby"); w.tick(5); const u = w.allies(a)[0]; const dmg0 = w.mobs[u.id].hp;
    assert.strictEqual(w.damage(a, u.id, 10), false, "主人は自分の相棒を殴れない"); assert.strictEqual(w.mobs[u.id].hp, dmg0);
    w.say(a, "!lobby"); w.say(a, "!play 2"); w.say(b, "!play 2"); w.tick(60); w.players[a].pos = [-120, 81, 14]; w.players[b].pos = [-80, 81, -14]; w.tick(5); const u2 = w.allies(a)[0]; assert.strictEqual(w.damage(b, u2.id, 9999), true); assert.strictEqual(w.allies(a).length, 1); assert(/復帰まで 1[45]秒/.test((w.tick(10), w.hud(a))));
    w.say(b, "!lobby"); w.tick(270); assert.strictEqual(w.allies(a).length, 1); w.tick(40); assert.strictEqual(w.allies(a).length, 2, "再召喚"); w.consistent(); w.noErrors();
  },

  "必殺技: 7種の効果、クールタイム、ゲージ、味方非対象": () => {
    const w = arena(["a", "b", "c"]), [a, b, c] = w.ids, T = w.T, m = w.d(a).mobs[0]; w.native = false; m.traitId = "vampire"; T.CFG.battle.attackMs = 1e9;
    const pos = [100, 81, 12];
    const cast = (skill) => {
      for (const id of w.ids) w.say(id, "!lobby"); m.skillId = skill; w.now += 3000; for (const id of w.ids) w.say(id, "!play 1"); w.tick(60);
      w.players[a].pos = pos.slice(); w.players[b].pos = [104, 81, 12]; w.players[c].pos = [100, 81, -15]; w.players[a].dir = [1, 0, 0]; w.tick(4);
      for (const x of [b, c]) for (const u of w.allies(x)) w.mobs[u.id].pos = w.players[x].pos.slice();
      w.tick(4); for (const id of w.ids) w.players[id].hp = 60; w.mobs[w.allies(a)[0].id].hp = 30; w.effects.length = 0; w.impulses = []; w.press(a, 1);
    };
    const info = [];
    for (const s of ["shockwave", "freeze", "thunder"]) { cast(s); assert(w.players[b].hp < 60, s); assert.strictEqual(w.players[c].hp, 60, s + " 範囲外"); assert(w.players[a].hp >= 60); assert.strictEqual(w.mobs[w.allies(a)[0].id].hp, 30, s + " 自分の相棒"); info.push(s + " " + (60 - w.players[b].hp)); if (s === "shockwave") assert(w.impulses.includes(b) && !w.impulses.includes(a)); if (s === "freeze") assert(w.effects.some((e) => e[0] === b && e[1] === "Slowness" && e[2] === 2500)); if (s === "thunder") { assert(Object.values(T.MESH).some((g) => g === "fx:" + a)); w.tick(45); assert(!Object.values(T.MESH).some((g) => g.startsWith("fx:"))); } }
    cast("heal"); assert(w.players[a].hp > 60 && w.players[b].hp === 60); assert(w.mobs[w.allies(a)[0].id].hp > 30);
    cast("speed"); assert(w.effects.some((e) => e[0] === a && e[1] === "Speed" && e[2] === 4000)); assert(w.effects.some((e) => e[1] === "Jump Boost"));
    cast("power"); assert(w.effects.some((e) => e[0] === a && e[1] === "Damage" && e[2] === 5000));
    cast("poison"); w.players[c].hp = 60; w.tick(110); const pd = 60 - w.players[b].hp; assert(pd >= 10, "poison " + pd); info.push("poison計 " + pd); assert.strictEqual(w.players[c].hp, 60); console.log("    Lv1オオカミの対人ダメージ: " + info.join(", "));
    // クールタイム中は使えない。ゲージは4段階で戻る
    cast("shockwave"); const hp = w.players[b].hp; assert.strictEqual(w.players[a].slots[1].attributes.customAttributes.bar.fraction, 0); w.press(a, 1); assert.strictEqual(w.players[b].hp, hp); assert(/あと\d+秒/.test(w.chat.at(-1)[1])); assert(/必殺技1 衝撃波: あと/.test((w.tick(10), w.hud(a))));
    w.tick(290); assert.strictEqual(w.players[a].slots[1].attributes.customAttributes.bar.fraction, 1); w.press(a, 1); assert(w.players[b].hp <= 60);
    // 毒は帰還で止まる
    cast("poison"); w.tick(2); w.say(a, "!lobby"); const h2 = w.players[b].hp; w.tick(100); assert(w.players[b].hp >= h2); w.noErrors();
  },

  "FFA: 撃破報酬、連勝と賞金首、3秒復活、相棒による撃破": () => {
    const w = arena(["a", "b", "c"]), [a, b, c] = w.ids, T = w.T; w.native = false; T.CFG.battle.attackMs = 1e9;
    assert.strictEqual(w.damage(a, b, 5), false, "ロビーでは無効"); for (const id of w.ids) w.say(id, "!play 1");
    assert.strictEqual(w.damage(a, b, 5), false, "出現直後は保護"); w.tick(60); const c0 = w.d(a).coins, g0 = w.d(a).gems, x0 = w.d(a).mobs[0].xp;
    assert.strictEqual(w.damage(a, b, 999), true); assert.strictEqual(w.d(a).coins - c0, 35); assert.strictEqual(w.d(a).gems - g0, 10); assert.strictEqual(w.d(a).kills, 1); assert.strictEqual(w.d(b).deaths, 1); assert.strictEqual(w.d(a).mobs[0].xp, x0); assert(w.b(a).gain.xp > 0);
    assert.strictEqual(w.allies(b).length, 0, "死亡時に回収"); w.tick(55); assert.strictEqual(w.players[b].hp, 0); w.tick(25); assert(w.players[b].hp > 0); assert.strictEqual(T.areaAt(w.players[b].pos), "ffa1"); assert.strictEqual(w.allies(b).length, 1, "復活時に再召喚"); assert.strictEqual(w.d(b).deaths, 1); assert.strictEqual(w.players[b].slots[1].name, "Moonstone Fragment");
    for (let i = 0; i < 2; i++) { w.tick(60); w.damage(a, c, 999); w.tick(80); } assert.strictEqual(w.b(a).streak, 3); assert(/賞金首 3連勝/.test(w.players[a].all.nameTagInfo.subtitle[0].str)); assert(/連勝 3/.test(w.hud(a)));
    // 相棒の攻撃での撃破は主人の手柄。賞金首ボーナスも入る
    T.CFG.battle.attackMs = 1200; w.tick(60); for (const id of w.ids) for (const u of w.allies(id)) u.nextAtk = 0; const cb0 = w.d(b).coins; w.players[b].pos = [100, 81, 12]; w.players[a].pos = [103, 81, 12]; w.players[c].pos = [84, 81, -16]; w.tick(3); for (const u of w.allies(a)) w.damage(b, u.id, 9999); w.players[a].hp = 1; w.tick(80);
    assert.strictEqual(w.d(b).kills, 1); assert.strictEqual(w.d(b).coins - cb0, 35 + 60); assert.strictEqual(w.players[a].all.nameTagInfo, null);
    // キルのコールバックが来なくても監視で処理し、直前の攻撃者に付ける
    w.tick(140); T.CFG.battle.attackMs = 1e9; const k0 = w.d(a).kills; w.damage(a, c, 1); w.players[c].hp = 0; w.players[c].diedAt = w.now; w.tick(5); assert.strictEqual(w.d(a).kills, k0 + 1); w.tick(80); assert(w.players[c].hp > 0);
    // 相棒の攻撃でも同じ
    w.say(b, "!lobby"); w.killCallbacks = false; T.CFG.battle.attackMs = 1200; for (const u of w.allies(a)) u.nextAtk = 0; const k1 = w.d(a).kills; w.tick(60); w.players[a].pos = [100, 81, 12]; w.players[c].pos = [103, 81, 12]; for (const u of w.allies(a)) w.mobs[u.id].pos = [101, 81, 12];
    for (const u of w.allies(c)) w.damage(a, u.id, 9999); w.players[c].hp = 1; w.tick(50); assert.strictEqual(w.d(a).kills, k1 + 1, "相棒の撃破の手柄"); w.killCallbacks = true;
    // 2体モードの報酬は1体以上
    assert(T.CFG.ffa.ffa2.coins >= T.CFG.ffa.ffa1.coins && T.CFG.ffa.ffa2.gems >= T.CFG.ffa.ffa1.gems); w.consistent(); w.noErrors();
  },

  "1vs1: 待機列、秒読み、勝敗、最低レート、棄権、時間切れ、連戦": () => {
    const w = arena(["a", "b", "c", "d"]), [a, b, c, d] = w.ids, T = w.T, D = T.DUEL; w.native = false; T.CFG.battle.attackMs = 1e9;
    w.say(a, "!play duel"); assert.strictEqual(T.areaAt(w.players[a].pos), "duel"); assert(!w.b(a)); assert(/選んでください/.test(w.hud(a)));
    w.click(a, Object.keys(T.FIX.duel)[0]); assert.strictEqual(T.PL[a].queue, 1); w.say(b, "!duel 2"); w.tick(20); assert(!D.matches.length, "形式が違えば組まない"); w.say(b, "!duel 1"); w.tick(2); assert.strictEqual(D.matches[0].phase, "count");
    assert.strictEqual(w.damage(a, b, 5), false); w.tick(65); assert.strictEqual(D.matches[0].phase, "fight"); assert.deepStrictEqual(w.bigTexts.filter((t) => t[0] === a && /^\d$|FIGHT/.test(t[1])).map((t) => t[1]), ["3", "2", "1", "FIGHT!"]);
    assert(w.players[a].pos[0] * w.players[b].pos[0] < 0, "左右の角"); w.tick(12); assert.strictEqual(w.allies(a).length, 1); assert(/残り 1[12]\d秒/.test(w.hud(a)));
    // 待っている組は次の試合になる
    w.say(c, "!duel 2"); w.say(d, "!duel 2"); w.tick(5); assert.strictEqual(D.matches.length, 2, "別の部屋で同時に始まる"); assert.strictEqual(D.matches[1].room, "duel-2");
    const ca = w.d(a).coins, cb = w.d(b).coins, ga = w.d(a).gems; w.damage(a, b, 9999); assert.deepStrictEqual([w.d(a).rating, w.d(b).rating, w.d(a).wins, w.d(a).coins - ca, w.d(b).coins - cb, w.d(a).gems - ga], [1025, 985, 1, 80, 15, 25]);
    w.tick(75); assert.strictEqual(T.areaAt(w.players[a].pos), "lobby"); assert.strictEqual(T.areaAt(w.players[b].pos), "lobby"); assert.strictEqual(T.PL[b].mode, null); assert.strictEqual(w.allies(a).length + w.allies(b).length, 0);
    assert.deepStrictEqual([...D.matches[0].ids], [c, d]); assert.strictEqual(D.matches[0].count, 2); assert.strictEqual(w.allies(c).length, 2);
    // 帰還アイテムは2回押しで棄権
    w.d(d).rating = 805; w.press(d, 8); assert.strictEqual(T.PL[d].mode, "duel"); w.press(d, 8); assert.strictEqual(T.PL[d].mode, null); assert.strictEqual(w.d(d).rating, 800); assert.strictEqual(w.d(c).rating, 1025); w.tick(80); assert(!D.matches.length); assert.strictEqual(T.PL[c].mode, null);
    // 退出も敗北として保存される
    w.say(a, "!duel 1"); w.say(b, "!duel 1"); w.tick(70); w.leave(b); assert.strictEqual(JSON.parse(w.db.b.mpp_data_v1).rating, 970); assert.strictEqual(w.d(a).rating, 1050); w.tick(80);
    // 秒読み中に抜けたら相手は待機列に戻る
    w.say(a, "!duel 1"); w.say(c, "!duel 1"); w.tick(10); w.say(c, "!lobby"); assert(!D.matches.length); assert.strictEqual(T.PL[a].queue, 1); w.say(c, "!duel 1"); w.tick(75); assert.strictEqual(D.matches[0].phase, "fight");
    // 時間切れは残りHP、同じなら引き分け
    w.players[c].hp = 50; w.tick(2400); assert.strictEqual(w.d(a).rating, 1075); assert.strictEqual(w.d(c).rating, 1010); w.tick(80); w.say(a, "!duel 1"); w.say(c, "!duel 1"); w.tick(2480); assert.strictEqual(w.d(a).rating, 1075); w.tick(80); assert(!D.matches.length); w.consistent(); w.noErrors();
  },

  "ソロ: ウェーブ進行、報酬、ボス、PvP無効、死亡で終了": () => {
    const w = arena(["a", "b"]), [a, b] = w.ids, T = w.T; w.say(a, "!play solo"); w.say(b, "!solo 1"); assert.strictEqual(w.b(a).party.length, 2); assert.strictEqual(w.b(b).party.length, 1); w.tick(70); assert.strictEqual(w.damage(a, b, 5), false);
    w.tick(30); assert(w.foes(a).length > 0); const f = w.foes(a)[0]; assert.strictEqual(w.mobs[f.id].per[b].canAttack, false); assert.strictEqual(w.mobs[f.id].per[a].canAttack, true); assert.strictEqual(w.damage(b, f.id, 5), false, "他人の敵は殴れない");
    const c0 = w.d(a).coins; let boss = 0, maxFoes = 0; w.hits = [];
    for (let i = 0; i < 6000 && T.PL[a].solo.wave < 11; i++) { w.players[a].hp = 100; w.players[b].hp = 100; w.tick(1); maxFoes = Math.max(maxFoes, w.foes(a).length); if (i % 10 === 0) for (const u of w.foes(a)) { if (u.boss) { boss++; assert.strictEqual(w.mobs[u.id].scale, 1.6); } w.damage(a, u.id, 60); } }
    assert.strictEqual(T.PL[a].solo.wave, 11); assert(boss > 0); assert(maxFoes <= 5); assert(w.d(a).coins - c0 > 500); assert.strictEqual(w.d(a).bestWave, 10); assert(/Wave 11/.test(w.hud(a)) || /Wave 11/.test((w.tick(10), w.hud(a)))); console.log("    Wave10までの獲得 " + (w.d(a).coins - c0) + "コイン, 同時モブ最大 " + w.maxMobs + "体");
    assert(w.hits.some(([x, y]) => x[0] === "m" && (y === a || y === b)), "敵モブが攻撃する"); assert(w.hits.some(([x, y]) => x[0] === "m" && y[0] === "m"), "相棒と敵モブが戦う");
    w.tick(80); for (const u of w.foes(a)) w.mobs[u.id].pos = [500, 20, 500]; w.tick(5); for (const u of w.foes(a)) assert.strictEqual(T.areaAt(w.mobs[u.id].pos), "solo", "落ちた敵は戻る");
    w.players[a].hp = 1; const id0 = w.foes(a)[0].id; w.mobs[id0].pos = w.players[a].pos.slice(); for (let i = 0; i < 100 && w.players[a].hp > 0; i++) w.tick(1); assert.strictEqual(w.players[a].hp, 0); assert.strictEqual(w.foes(a).length, 0); assert(w.chat.some((x) => /ソロ結果: Wave 11/.test(x[1]))); w.tick(80); assert.strictEqual(T.PL[a].mode, null); assert.strictEqual(T.areaAt(w.players[a].pos), "lobby"); assert.strictEqual(w.allies(a).length, 0);
    for (let n = 1; n <= 60; n++) { const l = T.soloWaveList(n); assert(l.length >= 1 && l.length <= 10); assert.strictEqual(!!l[0].boss, n % 5 === 0); for (const x of l) assert(MOBS.has(x.type)); } w.say(b, "!lobby"); assert.strictEqual(Object.keys(w.mobs).length, 0); w.consistent(); w.noErrors();
  },

  "展示台とリーダーボード: 並び順、更新、再読み込みで重複しない": () => {
    const w = arena(["a", "b", "c", "d"]), [a, b, c, d] = w.ids, T = w.T; w.throwLobbyDb = false;
    const group = (i) => Object.keys(T.MESH).filter((e) => T.MESH[e] === "podium:" + i), tag = (i) => { const e = group(i).find((x) => w.mesh[x].type === "Person"); return e && w.mesh[e].all.nameTagInfo.content[0].str; };
    assert.strictEqual(tag(1), undefined); w.d(a).kills = 5; w.d(b).rating = 1100; w.d(c).kills = 9; [a, b, c, d].forEach(T.updateRank);
    assert.strictEqual(tag(1), "1位: b (Rate: 1100 / Kills: 0)"); assert.strictEqual(tag(2), "2位: c (Rate: 1000 / Kills: 9)"); assert.strictEqual(tag(3), "3位: a (Rate: 1000 / Kills: 5)"); assert.strictEqual(T.getRank().length, 3, "未プレイの人は載せない");
    assert.strictEqual(group(1).length, 5); assert.strictEqual(w.mesh[group(1)[0]].opts.textures.head, "head_1_2"); const keep = group(1).join(); w.d(a).kills = 20; T.updateRank(a); assert.strictEqual(tag(2), "2位: a (Rate: 1000 / Kills: 20)"); assert.strictEqual(group(1).join(), keep, "変わらない順位は作り直さない"); assert.strictEqual(group(2).length, 5);
    const lb = w.players[a]; assert.deepStrictEqual(Object.keys(lb.opts.lobbyLeaderboardInfo), ["name", "mode", "rating", "kills", "wins", "coins"]); w.say(a, "!play 1"); w.tick(20); assert.deepStrictEqual({ ...lb.per[b].lobbyLeaderboardValues }, { mode: "FFA 1体", rating: 1000, kills: 20, wins: 0, coins: w.d(a).coins });
    // エンジン側にメッシュとモブが残ったままコードだけ再読み込みされた場合
    w.tick(100); T.savePlayer(a); const n = Object.keys(w.mesh).length; assert(Object.keys(w.mobs).length === 1); w.load(); w.tick(45); assert.strictEqual(Object.keys(w.mesh).length, n, "メッシュ重複"); assert.strictEqual(Object.keys(w.mobs).length, 0, "残りモブ"); assert.strictEqual(w.T.areaAt(w.players[a].pos), "lobby"); assert.strictEqual(w.T.getRank().length, 3); assert.deepStrictEqual(Object.keys(w.mesh).sort(), Object.keys(w.T.MESH).sort());
    // ロビーDBが読めない間は上書きしない
    const saved = w.lobbyDb.mpp_rank_v1; w.load(); w.throwLobbyDb = true; w.T.PL; w.tick(25); assert.strictEqual(w.lobbyDb.mpp_rank_v1, saved);
  },

  "後始末: モブ上限、削除失敗、場外、出撃の制限、全員退出": () => {
    const w = arena(["a", "b"]), [a, b] = w.ids, T = w.T; const e = w.join("e"); w.say(e, "!play 1"); assert.strictEqual(T.PL[e].mode, null, "相棒なしでは出撃できない"); w.say(a, "!play 9"); assert.strictEqual(T.PL[a].mode, null);
    w.mobCap = 0; w.say(a, "!play 1"); w.tick(30); assert.strictEqual(w.allies(a).length, 0); w.mobCap = 999; w.tick(50); assert.strictEqual(w.allies(a).length, 1, "空きができたら召喚"); w.say(a, "!play 2"); assert.strictEqual(T.PL[a].mode, "ffa1", "出撃中は別モードへ入れない");
    w.failDespawn = true; w.say(a, "!lobby"); assert.strictEqual(Object.keys(w.mobs).length, 1); w.failDespawn = false; w.tick(105); assert.strictEqual(Object.keys(w.mobs).length, 0, "削除の再試行");
    w.say(a, "!play 1"); w.tick(12); w.players[a].pos = [300, 90, 300]; w.tick(100); assert.strictEqual(T.PL[a].mode, null, "場外に出たら帰還"); assert.strictEqual(Object.keys(w.mobs).length, 0);
    assert.strictEqual(w.g.onWorldAttemptSpawnMob("Pig", 100, 81, 0), "preventSpawn"); assert.strictEqual(w.g.onWorldAttemptSpawnMob("Pig", 900, 81, 0), undefined);
    w.say(a, "!play solo"); w.say(b, "!play 2"); w.tick(200); w.leave(a); w.leave(b); w.leave(e); w.tick(25); assert.strictEqual(Object.keys(w.mobs).length, 0); assert.strictEqual(Object.values(T.MESH).filter((g) => /^(fx|menu)/.test(g)).length, 0);
    w.g.onClose(false); assert.strictEqual(Object.keys(w.mesh).length, 0);
    // 第1回の必殺技名と経験値なしのセーブも読める
    const d = T.unpackData(JSON.stringify({ mobs: [["m_1", "wolf", 5, 2, 0, 0, [1, 2, 3, 4], "swift", "speedboost"]] })); assert.strictEqual(d.mobs[0].skillId, "speed"); assert.strictEqual(d.mobs[0].xp, 0);
    w.logs = w.logs.filter((l) => !/despawn/.test(l)); w.noErrors();
  },

  "負荷: FFA2体に16人とソロ5人で2分間": () => {
    const names = []; for (let i = 0; i < 21; i++) names.push("u" + i); const w = arena(names, null, true), T = w.T, all = Object.keys(T.CFG.moves); w.ids.forEach((id, i) => { w.d(id).mobs.forEach((m, j) => { for (const k of (m.moves = [0, 1, 2].map((q) => all[(i * 37 + j * 13 + q * 71) % 200]))) w.d(id).moves[k] = 1; }); w.say(id, i < 16 ? "!play 2" : "!play solo"); });
    const t0 = Date.now(); let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 2400; i++) { for (const id of w.ids) { const p = w.players[id]; if (p.hp <= 0 || !w.b(id)) continue; p.pos[0] += rnd() - 0.5; p.pos[2] += rnd() - 0.5; if (i % 40 === 0) { p.held = 1; w.g.onPlayerAltAction(id, undefined, undefined, undefined, "Air", null); } } w.tick(1); if (i % 200 === 0) w.consistent(); assert(Object.keys(w.mesh).length <= 400); }
    console.log("    1tick平均 " + ((Date.now() - t0) / 2400).toFixed(2) + "ms (模擬環境込み), モブ最大 " + w.maxMobs + "体, メッシュ最大 " + w.maxMesh + "個, 撃破 " + w.ids.reduce((s, id) => s + w.d(id).kills, 0)); w.ids.forEach((id) => w.say(id, "!lobby")); assert.strictEqual(Object.keys(w.mobs).length, 0); w.consistent(); w.noErrors();
  },
});

// メニューの見た目を確認するための座標を書き出す: DUMP=ファイル名 ONLY=なし node test/sim.js ...
if (process.env.DUMP) {
  const w = arena(["a"]), [a] = w.ids, T = w.T, out = {}; for (const k in T.CFG.mobs) T.grantMob(a, k); w.say(a, "!menu");
  for (const page of Object.keys(T.PAGES)) { T.PL[a].menu.page = "home"; T.PL[a].menu.page = page; T.pressMenu(a, 99); T.renderMenu(a); out[page] = Object.keys(T.MESH).filter((e) => T.MESH[e] === "menu:" + a).map((e) => ({ type: w.mesh[e].type, opts: w.mesh[e].opts, pos: w.mesh[e].pos, see: { ...w.mesh[e].per[a] } })).map((x) => JSON.parse(JSON.stringify(x))); }
  if (w.logs.length) console.log(w.logs); out.mob = Object.values(w.mobs)[0].pos; out.eye = w.players[a].pos; out.f = T.PL[a].menu.f;
  out.machine = Object.keys(T.MESH).filter((e) => T.MESH[e] === "fixture" && Math.abs(w.mesh[e].pos[0]) < 7 && Math.abs(w.mesh[e].pos[2]) < 3).map((e) => ({ type: w.mesh[e].type, opts: w.mesh[e].opts, pos: w.mesh[e].pos }));
  require("fs").writeFileSync(process.env.DUMP, JSON.stringify(out));
}

let bad = 0;
for (const name in tests) {
  if (process.env.ONLY && !name.includes(process.env.ONLY)) continue;
  try { tests[name](); console.log("OK   " + name); } catch (e) { bad++; console.log("FAIL " + name + "\n" + e.stack.split("\n").slice(0, 6).join("\n")); }
}
process.exit(bad ? 1 : 0);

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
    maxMesh: 0, maxSetPerTick: 0, setThisTick: 0, failDelete: false, throwLoad: false, alwaysLoaded: false, shopOpen: [], g: null,
  };
  const P = (id) => { assert(w.players[id], "no such player " + id); return w.players[id]; };
  const E = (id) => { const e = w.players[id] || w.mesh[id]; assert(e, "no such entity " + id); return e; };
  const setting = (viewer, e, k, v) => {
    assert(SETTINGS.has(k), "unknown entity setting " + k);
    if (k === "nameTagInfo" && v) { textOk(v.content); textOk(v.subtitle || []); }
    if (k === "multilineTextBox" && v) textOk(v.content);
    if (k === "interactionPrompt" && v) textOk(v);
    const x = E(e); x.per = x.per || {}; (x.per[viewer] = x.per[viewer] || {})[k] = v;
  };
  const key = (x, y, z) => x + "," + y + "," + z;
  const loaded = (x, y, z) => w.alwaysLoaded || Object.values(w.players).some((p) => ["0", "1", "2"].every((i) =>
    Math.abs(Math.floor(p.pos[i] / 32) - Math.floor([x, y, z][i] / 32)) <= 2));
  const meshOpts = (type, o) => {
    if (type === "BloxdBlock") { blockOk(o.blockName); assert([].concat(o.size).every((n) => n > 0)); }
    else if (type === "Box") assert(o.width > 0 && o.height > 0 && o.depth > 0 && o.diffuseColor.length === 3);
    else if (type === "Person") assert(SKINS.includes(o.textures.head));
    else assert.fail("mesh type " + type);
  };
  const impl = {
    ownerDbId: "db_owner",
    now: () => w.now, log: (...a) => w.logs.push(a.join(" ")), isNearInterrupt: () => false,
    getPlayerIds: () => Object.keys(w.players), playerIsInGame: (id) => !!w.players[id],
    getEntityName: (id) => P(id).name, getPlayerDbId: (id) => "db_" + P(id).name,
    getPosition: (id) => E(id).pos.slice(), setPosition: (id, x, y, z) => { [x, y, z].forEach((n) => assert(Number.isFinite(n))); E(id).pos = [x, y, z]; },
    setVelocity: () => {}, setCameraDirection: (id, d) => { P(id).dir = d; }, setEntityRotation: (id) => { E(id); },
    getPlayerFacingInfo: (id) => ({ dir: P(id).dir }), isPlayerCrouching: (id) => !!P(id).crouch,
    getHeldItem: (id) => P(id).slots[P(id).held] || null,
    getItemSlot: (id, i) => P(id).slots[i] || null,
    setItemSlot: (id, i, n, amt, attrs) => {
      itemOk(n); const s = P(id).slots;
      if (n === "Air") delete s[i]; else { s[i] = { name: n, attributes: attrs }; if (attrs) textOk(attrs.customDisplayName); }
    },
    setClientOption: (id, k, v) => { assert(OPTIONS.has(k), "option " + k); if (k === "RightInfoText") textOk(v); P(id).opts[k] = v; },
    setClientOptions: (id, o) => { for (const k in o) impl.setClientOption(id, k, o[k]); },
    getPlayerDbValue: (id, k) => { if (w.throwLoad) throw new Error("db down"); const d = w.db[P(id).name] || {}; return k in d ? d[k] : null; },
    setPlayerDbValue: (id, k, v) => { assert(["string", "number"].includes(typeof v)); (w.db[P(id).name] = w.db[P(id).name] || {})[k] = v; },
    getLobbyDbValue: (k) => (k in w.lobbyDb ? w.lobbyDb[k] : null), setLobbyDbValue: (k, v) => { w.lobbyDb[k] = v; },
    sendMessage: (id, t) => { P(id); textOk(t); w.chat.push([id, [].concat(t).map((x) => x.str || x).join("")]); },
    broadcastMessage: (t) => { textOk(t); w.chat.push(["*", t]); }, sendOverShopInfo: (id, t) => textOk(t),
    playSound: (id, n) => { P(id); soundOk(n); }, broadcastSound: (n) => soundOk(n),
    playParticleEffect: (o) => { assert(PARTICLES.has(o.texture)); assert(o.pos1.every(Number.isFinite)); w.particles = (w.particles || 0) + 1; },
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
  w.api = new Proxy(impl, { get: (t, k) => { if (!(k in t)) throw new Error("API not official or not mocked: " + String(k)); w.calls[k] = (w.calls[k] || 0) + 1; return t[k]; } });

  w.load = () => {
    const ctx = { api: w.api, console, Math };
    w.g = vm.createContext(ctx);
    vm.runInContext(src + "\n;globalThis.T={CFG,PL,MESH,FIX,MODE_HANDLERS,PLANS,COMMANDS,planner,getMobStats,getParty,registerMode,grantMob,rollRarity,newData,packData,unpackData,findMob,doGacha,openMenu,pressMenu,givePlayerGear,toWorld,areaAt,PAGES,levelCost,addCoins,limitBreak,savePlayer};", ctx);
    w.T = ctx.T; return w;
  };
  w.tick = (n) => { for (let i = 0; i < n; i++) { w.now += 50; w.setThisTick = 0; w.g.tick(50); } };
  w.join = (name) => { const id = "p_" + name; w.players[id] = { name, pos: [500, 90, 500], dir: [0, 0, -1], slots: {}, opts: {}, shop: {}, held: 0 }; for (const e of Object.values(w.mesh)) e.per[id] = Object.assign({}, e.all); w.g.onPlayerJoin(id); return id; };
  w.leave = (id) => { w.g.onPlayerLeave(id, false); delete w.players[id]; };
  w.say = (id, t) => w.g.onPlayerChat(id, t, "all");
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
    let n = 0; while (!w.lobbyDb[C.save.builtKey] && n++ < 3000) w.tick(1);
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
    const A = C.areas;
    stand("lobby", A.lobby.spawn); stand("lobby", A.lobby.npcGear.pos); stand("lobby", A.lobby.npcEnchant.pos);
    A.lobby.podium.forEach((p) => stand("lobby", p));
    for (const k of ["ffa1", "ffa2"]) { A[k].spawns.forEach((s) => stand(k, s)); stand(k, A[k].entry); }
    A.duel.wait.concat([A.duel.entry, A.duel.red, A.duel.blue]).forEach((s) => stand("duel", s));
    A.solo.mobSpawns.concat([A.solo.entry]).forEach((s) => stand("solo", s));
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
    assert(Object.keys(w.mesh).length < 60); console.log("    固定メッシュ " + Object.keys(w.mesh).length + "個");
    // ゲート
    for (const g of A.lobby.gates) { w.now += 2000; const o = A.lobby.origin; w.g.onBlockStandStart(id, o[0] + g.x, o[1], o[2] - 13, "x"); assert.strictEqual(w.T.areaAt(w.players[id].pos), C.modes[g.mode].area); w.say(id, "!lobby"); assert.strictEqual(w.T.areaAt(w.players[id].pos), "lobby"); }
    // ガチャ: メッシュ、当たり判定ブロック、しゃがみ10連、押しっぱなし
    const P = w.T.PL[id]; P.d.coins = 5000; const gid = Object.keys(w.T.FIX.gacha)[0];
    w.click(id, gid); assert.strictEqual(P.d.coins, 4900);
    for (let i = 0; i < 40; i++) { w.now += 100; w.g.onPlayerAltAction(id, undefined, undefined, undefined, "Air", gid); }
    assert(P.d.coins >= 4800, "hold repeats: " + P.d.coins);
    w.tick(30); let c0 = P.d.coins; w.click(id, null, [0, 81, 0]); assert.strictEqual(P.d.coins, c0 - 100);
    w.tick(30); c0 = P.d.coins; w.players[id].crouch = true; w.click(id, gid); assert.strictEqual(P.d.coins, c0 - 900);
    assert(Object.values(w.T.MESH).filter((g) => g === "capsule").length >= 0); w.tick(10); assert(Object.values(w.T.MESH).includes("capsule")); w.tick(80); assert(!Object.values(w.T.MESH).includes("capsule"));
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
    const o2 = w.join("owner"); w.say(o2, "!buildworld duel"); w.tick(300); assert.strictEqual(JSON.parse(w.lobbyDb.mpp_built_v1).duel, 1); w.noErrors();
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
    w.now += 1000; w.g.onPlayerBoughtShopItem(id, "mpp_gacha", "gems1"); assert.strictEqual(P.d.gems, 0);
    P.d.coins = 1e6; T.CFG.gacha.rarities.mythic.rate = 1e9; w.now += 1000; const n = w.particles || 0; w.say(id, "!gacha"); assert(w.chat.some((c) => c[0] === "*" && /Mythic/.test(c[1]))); w.tick(70); assert(w.particles >= n + 8); w.noErrors();
  },

  "装備: 強化、エンチャント、再配布で増えない": () => {
    const w = makeWorld().load(), id = w.join("a"), T = w.T, P = T.PL[id], S = w.players[id].slots, buy = (c, k) => w.g.onPlayerBoughtShopItem(id, c, k);
    assert.strictEqual(S[0].name, "Wood Sword"); assert.strictEqual(S[46].name, "Wood Helmet"); assert.strictEqual(S[8].name, "Book");
    buy("mpp_gear", "weapon"); assert.strictEqual(P.d.weaponTier, 0); assert.strictEqual(P.d.coins, 200);
    P.d.coins = 1e6; for (let i = 0; i < 8; i++) { buy("mpp_gear", "weapon"); buy("mpp_gear", "armor"); }
    assert.strictEqual(P.d.weaponTier, 5); assert.strictEqual(P.d.armorTier, 5); assert.strictEqual(S[0].name, "Moonstone Sword"); assert.strictEqual(S[50].name, "Astral Boots");
    assert.strictEqual(w.players[id].opts.receivingDamageMultiplier, 0.9);
    let c = P.d.coins; buy("mpp_enchant", "weapon:Damage"); buy("mpp_enchant", "weapon:Damage"); assert.strictEqual(c - P.d.coins, 900);
    assert.strictEqual(JSON.stringify(P.d.weaponEnchants), '[{"name":"Damage","level":2}]');
    assert.strictEqual(JSON.stringify(S[0].attributes.customAttributes), '{"enchantments":{"Damage":2},"enchantmentTier":"Tier 2"}');
    buy("mpp_enchant", "armor:Protection"); assert.strictEqual(S[47].attributes.customAttributes.enchantments.Protection, 1);
    for (let i = 0; i < 9; i++) buy("mpp_enchant", "weapon:Damage"); buy("mpp_enchant", "weapon:random"); assert.strictEqual(P.d.weaponEnchants.find((e) => e.name === "Damage").level, 5, "おまかせで下がらない");
    for (const res of [{ enchantments: { Protection: 3 } }, {}, null]) { w.enchantResult = res; buy("mpp_enchant", "armor:random"); }
    for (let i = 0; i < 60; i++) buy("mpp_enchant", "armor:random"); c = P.d.coins; buy("mpp_enchant", "armor:random"); assert.strictEqual(P.d.coins, c, "全部最大なら払わない");
    S[5] = { name: "Moonstone Sword" }; T.givePlayerGear(id); assert(!S[5]); assert.strictEqual(Object.keys(S).length, 7);
    P.d.armorTier = 0; T.givePlayerGear(id); assert(!S[46]); w.noErrors();
  },

  "メニュー: 本人のみ表示、全ページ操作、閉じると全削除": () => {
    const w = makeWorld().load(), a = w.join("a"), b = w.join("b"), T = w.T, P = T.PL[a];
    const mine = () => Object.keys(T.MESH).filter((e) => T.MESH[e] === "menu:" + a);
    w.say(a, "!menu"); assert(mine().length > 0); w.say(a, "1"); assert.strictEqual(P.menu.page, "home"); w.say(a, "8"); assert.strictEqual(w.shopOpen.at(-1), "mpp_gear"); w.say(a, "0"); assert.strictEqual(mine().length, 0);
    for (const k in T.CFG.mobs) T.grantMob(a, k); P.d.coins = 1e7;
    w.players[a].held = 8; w.click(a); const ids = mine(); assert.strictEqual(ids.length, 22);
    const c = w.join("c");
    for (const e of ids) { assert.strictEqual(w.mesh[e].per[b].canSee, false); assert.strictEqual(w.mesh[e].per[c].canSee, false); assert(!w.mesh[e].per[b].interactable); }
    assert(ids.filter((e) => w.mesh[e].per[a].canSee).length > 15);
    // パネルは正面にあり、全メッシュが 1.5〜6 の距離
    for (const e of ids) { const q = w.mesh[e].pos, o = w.players[a].pos, dist = Math.hypot(q[0] - o[0], q[1] - o[1] - 1.6, q[2] - o[2]); assert(dist > 1.5 && dist < 6, "dist " + dist); assert((q[2] - o[2]) * w.players[a].dir[2] > 0); }
    const btn = (n) => w.click(a, P.menu.ui.buttons[n === 0 ? 9 : n - 1]);
    btn(3); assert.strictEqual(P.menu.page, "level"); const m = () => T.findMob(P.d, P.sel);
    btn(1); assert.strictEqual(m().lv, 2); assert.strictEqual(m().statPoints, 7); btn(2); assert.strictEqual(m().lv, 12); btn(3); assert.strictEqual(m().lv, 100); assert.strictEqual(m().statPoints, 203); btn(1); assert.strictEqual(m().lv, 100);
    btn(0); btn(4); btn(1); assert.strictEqual(m().stars, 1); m().shards = 28; const s1 = T.getMobStats(m()); for (let i = 0; i < 5; i++) btn(1); assert.strictEqual(m().stars, 5); assert.strictEqual(m().shards, 0); assert(T.getMobStats(m()).atk > s1.atk * 1.35);
    btn(0); btn(5); btn(1); assert.strictEqual(m().traitId, "brave"); const at = T.getMobStats(m()).atk; btn(2); assert.strictEqual(m().traitId, "ironwall"); assert(at > T.getMobStats(m()).atk); btn(7); assert.notStrictEqual(m().traitId, "ironwall");
    btn(0); btn(6); btn(1); btn(5); btn(2); assert.strictEqual(m().stats.hp, 1); assert.strictEqual(m().stats.atk, 10); btn(6); assert.strictEqual(m().statPoints, 0); const sum = () => Object.values(m().stats).reduce((x, y) => x + y); assert.strictEqual(sum(), 203); btn(7); assert.strictEqual(m().statPoints, 203); assert.strictEqual(sum(), 0); btn(5); btn(4); assert.strictEqual(m().stats.spd, 203); assert(T.getMobStats(m()).spd <= 1.8);
    btn(0); btn(7); btn(3); assert.strictEqual(m().skillId, "heal"); btn(8); assert.notStrictEqual(m().skillId, "heal");
    btn(0); btn(1); btn(3); assert.strictEqual(P.sel, P.d.mobs[2].uid); btn(8); btn(1); assert.strictEqual(P.sel, P.d.mobs[7].uid);
    btn(0); btn(2); btn(1); assert.strictEqual(P.d.party1, P.sel); btn(3); assert.strictEqual(P.d.party2.length, 2); assert(P.d.party2.includes(P.sel)); btn(4); assert(!P.d.party2.includes(P.sel)); btn(2); assert.strictEqual(P.d.party1, null);
    for (const page of Object.keys(T.PAGES)) { P.menu.page = page; for (let n = 1; n <= 9; n++) { btn(n); P.menu.page = page; } assert(T.PAGES[page](P, m()).items.length <= 9); }
    w.click(a); assert(P.menu, "パネルを向いて本を使っても閉じない"); w.players[a].dir = [0, 0, 1]; w.click(a); assert(!P.menu); assert.strictEqual(mine().length, 0);
    w.say(a, "!menu"); w.players[a].pos = [0, 90, 0]; w.tick(20); assert(!P.menu, "離れると閉じる"); assert.strictEqual(mine().length, 0);
    w.say(a, "!menu"); w.leave(a); assert.strictEqual(Object.keys(T.MESH).length, 0); assert.strictEqual(Object.keys(w.mesh).length, 0);
    // 削除に失敗しても次の巡回で必ず消える
    w.say(b, "!menu"); w.failDelete = true; w.leave(b); assert(Object.keys(w.mesh).length > 0); w.failDelete = false; w.tick(20); assert.strictEqual(Object.keys(w.mesh).length, 0); w.noErrors();
  },

  "メニュー: 40人同時でもメッシュ上限を超えず、あふれた人はチャット操作": () => {
    const w = makeWorld().load(); const ids = []; for (let i = 0; i < 40; i++) ids.push(w.join("u" + i));
    ids.forEach((id) => { w.T.grantMob(id, "wolf"); w.say(id, "!menu"); }); console.log("    最大メッシュ " + w.maxMesh + "個 (3D表示 " + ids.filter((i) => w.T.PL[i].menu.ui).length + "人)");
    assert(w.maxMesh <= w.T.CFG.menu.meshBudget); const last = ids.at(-1); assert(!w.T.PL[last].menu.ui); w.T.PL[last].d.coins = 1000; w.say(last, "3"); w.say(last, "1"); assert.strictEqual(w.T.PL[last].d.mobs[0].lv, 2); w.noErrors();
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

let bad = 0;
for (const name in tests) {
  try { tests[name](); console.log("OK   " + name); } catch (e) { bad++; console.log("FAIL " + name + "\n" + e.stack.split("\n").slice(0, 6).join("\n")); }
}
process.exit(bad ? 1 : 0);

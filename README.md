# MOB PARTNER PVP (Bloxd.io World Code)

第1回: データ保存、自動建築、装備、ガチャ、3D育成メニュー。バトルモードは第2回で接続する。

## 導入

1. ワールドで F8 を押してコードエディタを開き、`index.js` の全文を貼り付けて保存する。
2. ワールド所有者は自動で管理者になる。ほかの人を管理者にするときは `CFG.admins` に名前を書く。
3. `!buildworld` を実行する。建築中は各エリアの上空へ自動で移動する。終わるとロビーに戻る。
   座標 (`CFG.areas`) にある既存の建物は上書きされる。
4. 一部だけ作り直すときは `!buildworld lobby` のようにエリア名を付ける (`lobby` `ffa1` `ffa2` `duel` `solo`)。

## コマンド

| コマンド | 内容 |
| --- | --- |
| `!menu` / `!close` | 3D育成メニューを開く / 閉じる |
| `!gacha` / `!gacha10` | ガチャ 1回 / 10連 |
| `!gear` / `!enchant` | 装備強化 / エンチャントのショップ |
| `!lobby` | ロビーへ戻る |
| `!help` | 一覧 |
| `!buildworld [エリア名]` | 管理者: 自動建築 |
| `!addcoins 数` / `!addgems 数` | 管理者: 動作確認用の付与 |

## バトルモードの接続 (第2回)

```js
registerMode("ffa1", {              // ffa1 / ffa2 / duel / solo
  onEnter(id) {},                   // ゲートに乗ったとき。出現位置への移動もここで行う
  onLeave(id) {},                   // ロビーへ戻る / 退出するとき
  onTick(ms) {},
  onRespawn(id) { return [x, y, z]; },
  allowDamage(attacker, victim) { return true; },  // 同じモードにいる2人だけに呼ばれる
});
```

| 名前 | 内容 |
| --- | --- |
| `PL[id].d` | セーブデータ。書き換えたら `markDirty(id)` を呼ぶ |
| `getParty(id, 1 または 2)` | 編成中のモブデータの配列 |
| `getMobStats(mob)` | 育成込みの `type` `hp` `atk` `def` `spd` `damageTakenMul` `lifesteal` `regenPerSec` `skillId` `skillCdMs` |
| `CFG.skills[skillId]` | 必殺技の範囲、威力、時間 |
| `toWorld(エリア名, 相対座標)` | `CFG.areas` の出現地点をワールド座標に変換 |
| `addCoins` / `addGems` / `spend` | 通貨の増減 |
| `givePlayerGear(id)` | 装備の再配布 |
| `toLobby(id)` | モードを抜けてロビーへ |
| `setPodiumLabel(順位, 名前, 説明)` | 展示台の表示 |
| `makeMesh` / `removeGroup` | 上限管理つきのメッシュ作成 / 一括削除 |

## 検査

```bash
node -c index.js
git clone https://github.com/Bloxdy/code-api ../code-api
node test/sim.js ../code-api
```

`test/sim.js` は公式ドキュメントと名前を突き合わせ、模擬の `api` で建築から保存までを動かす。実機の見た目は対象外。

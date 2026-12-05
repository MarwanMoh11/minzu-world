# 民族 · ستة شعوب — minzu-world

A mobile-first Three.js (r170) world for a class presentation on six ethnic groups of China — 维吾尔 Uyghur, 蒙古 Mongol, 汉 Han,
回 Hui, 藏 Tibetan, 满 Manchu — around a shared market (集市). The audience opens it on their phones via a QR code; the 盛典
ceremony then runs live and in sync on every phone in the room. Visible text is only simplified Chinese + pinyin and Arabic.

一个面向手机的三维小世界：六个民族的家园围绕一个共同的集市。观众扫码打开，主持人按「开幕」后，盛典在每台手机上同步上演。

## Run locally / 本地运行

No build step, no dependencies (three.js comes from a CDN via the import map).

```sh
cd minzu-world
python3 -m http.server 8000
# open http://localhost:8000/
```

Deploy = copy the folder to any static host (GitHub Pages: push, enable Pages; `.nojekyll` is included). `time.txt` must be
served from the same origin — its HTTP `Date` header is the clock reference for the ceremony sync.

## Presenter: host mode / 主持人：开幕

1. **Before the class (once per deploy)** — in `src/contracts.js` set `SYNC.TOPIC` to `mz-` + 24 random `[a-z0-9]`, choose a host
   secret and set `SYNC.HOST_HASH` to its SHA-256 hex (`printf %s 'my-secret' | shasum -a 256`). Never commit the secret itself.
2. **On the projector laptop** open `https://<site>/?host=<secret>`. The 盛典 button in the dock now reads **开幕**, and a small
   status chip shows ✓ (connected) with the clock accuracy, or ✕. A wrong secret shows a key warning on the chip.
3. Let everyone open the site (QR code) and wait on any screen. Phones need one tap anywhere so the browser allows sound.
4. Press **开幕**. The start is scheduled ~8 s ahead on a whole server second, so every phone starts together (late joiners
   seek into the running show for up to 90 s). The ceremony lasts 90 s: countdown → six processions → finale ring → close.
5. To abort everywhere: long-press (1 s) the 开幕 button or the ✕.

主持人：投影电脑打开 `?host=<密钥>`，等大家扫码进入后按「开幕」；长按一秒可全体停止。没有网络时，任何人按「盛典」都能在本机单独播放。

Without network (or without `?host`), pressing 盛典 plays the ceremony locally on that device only.
The sync uses ntfy.sh (SSE + one POST per start); `?room=<topic>` and `?ntfy=<base>` override topic/server for tests.

## URL parameters

| Param | Effect |
|---|---|
| `host=<secret>` | presenter mode (开幕 publishes the synced start) |
| `room=<topic>`, `ntfy=<base>` | override the sync topic / server |
| `skip` | skip the intro flight |
| `region=<id>` | start at a region (`weiwuer menggu han hui zang man market`) |
| `solo=<id>` | build only that region (dev) |
| `night` | start at night |
| `q=low` | force the phone path (tier 0, DPR 1) |
| `noadapt` | disable adaptive DPR / tier |
| `mode=compare&theme=<t>` | open comparison mode on a theme |
| `journey` | start the traveller journey |
| `ceremony=local&t=<s>` | run the ceremony locally from second `t` |
| `troupe=<id>` | loop one troupe's performance at the market (dev) |
| `debug` | dev HUD + `window.__dbg` (draw calls, tris, tier) |
| `test` | headless-test timing (large dt allowed, no idle throttling) |

## Performance

Low-end phones are the baseline: phones start at tier 0 (no shadows/post, thinner cover) at DPR 1.0 and climb only if fast;
budget ≤ 90 draw calls / 250k triangles per frame. Regions load lazily by distance; at most one full region + the market on phones.

## Tests (`../tools/world`, playwright-core + system Chrome, software GL)

```sh
cd ../tools/world
./with-lock.sh node shots.mjs http://localhost:8000/ --vp all     # screenshots → ../../.shots/world/core/
./with-lock.sh node taptest.mjs http://localhost:8000/ han [--phone]
./with-lock.sh node perf.mjs http://localhost:8000/ --tiers low,desk
./with-lock.sh node ceremony-sync.mjs http://localhost:8000/
./with-lock.sh node journey.mjs http://localhost:8000/
```

## Layout

`src/contracts.js` (shared numbers/ids) · `src/main.js` (boot + frame loop) · `src/engine/*` (world, sky, camera, picking, UI,
region loader, perf) · `src/kit/*` (procedural people, costumes, horses, props, materials) · `src/regions/<id>.js` (+ helpers) ·
`src/content/<id>.js` (all card text) · `src/features/*` (ceremony + sync, traveller, compare, music, fireworks) · `css/*`.

# Say More

Say More is a free conversation-card game with 2,164 cards across 50 packs. Search **Getting to know each other** for *An Ordinary Tuesday* (everyday life) and *What I Wish You'd Ask* (player-led questions). Each contains 50 cards.

Eight new 8-card pilot packs are also playable: Petty Hills; Same Day, Two Stories; Catch Me Up; Show & Tell; The Fan & the Maker; Before You Move In; Firsts at Any Age; and The Group Chat.

## Browser Game

Open `site/index.html` in a browser. Quick play deals a card, or choose a pack to draw from that pack. Run `node scripts/build_site_data.mjs` to rebuild the browser catalog from the original library and the packs in `content/`.

## Card Library

**Play with a friend online** offers two modes. In a live room either player can advance or pass. The room holds two seats for two hours; reloading on the same browser restores the current turn. Deal by message instead to share six cards in a fixed order without any backend. Neither mode records answers.

The [release notes](ROADMAP.md) list the 16 new packs and the six picker and table improvements.

The original collection lives in:

- `outputs/say-more-1050-online-game/say_more_1050_card_library.xlsx`
- `outputs/say-more-1050-online-game/say_more_1050_card_library.json`
- `outputs/say-more-1050-online-game/say_more_1050_card_library.csv`

## Vercel

The free project serves static files from `site/` and the serverless handler at `/api/rooms`. Keep the Vercel project root at the repository root, not `site/`.

For production live rooms, connect an Upstash Redis database to the **free game's** Vercel project. Configure the server-only `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (or the integration's `KV_REST_API_URL` and `KV_REST_API_TOKEN`) and redeploy. Never put the token in browser code. A GET to `/api/rooms` reports whether both settings exist; verify actual connectivity by hosting and joining a room. With no store, message play stays available. No Stripe setup is needed.

For local live-room testing: `npm run dev` starts a loopback server on port 3033 with temporary in-memory rooms. Run `npm test` for room rules and `node scripts/test-browser.mjs` with the server running for two-profile browser smoke tests. Set `CHROME_BIN` to the Chrome executable outside macOS, or `TEST_ORIGIN` to a different local preview.

Deploy options:

- Connect this repository through the Vercel Git integration.
- Or run `vercel deploy` from the project root.

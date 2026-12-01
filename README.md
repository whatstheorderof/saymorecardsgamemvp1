# Say More

Say More is a conversation-card game for closing social distance. The browser game includes the original 1,050-card library and a 50-card Actor Interviews pack.

## Browser Game

Open `site/index.html` in a browser. Select Actor Interviews under Sets to play the new pack. Run `node scripts/build_site_data.mjs` to rebuild the browser catalog from the original library and `content/actor-interviews.json`.

## Card Library

The original collection lives in:

- `outputs/say-more-1050-online-game/say_more_1050_card_library.xlsx`
- `outputs/say-more-1050-online-game/say_more_1050_card_library.json`
- `outputs/say-more-1050-online-game/say_more_1050_card_library.csv`

## Vercel

The root `vercel.json` is configured with `outputDirectory: "site"`, so Vercel can serve the browser game as a static site.

Deploy options:

- Connect this repository through the Vercel Git integration.
- Or run `vercel deploy` from the project root.

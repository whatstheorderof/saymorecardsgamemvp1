# Say More

Say More is a conversation-card game for closing social distance. The browser game includes 1,200 cards across 24 packs, including Actor Interviews, Potential Partners, and Personal Feedback.

## Browser Game

Open `site/index.html` in a browser. Quick play deals a card, or choose a pack to draw from that pack. Run `node scripts/build_site_data.mjs` to rebuild the browser catalog from the original library and the packs in `content/`.

## Card Library

For two-device play, choose **Play with a friend online** on the hosted site. Deal a six-card hand and share the turn link. Both devices get the same card order; they advance independently. No accounts or backend setup are required.

See the [UI priorities and 2,000-card roadmap](ROADMAP.md) for planned improvements and pack concepts.

The original collection lives in:

- `outputs/say-more-1050-online-game/say_more_1050_card_library.xlsx`
- `outputs/say-more-1050-online-game/say_more_1050_card_library.json`
- `outputs/say-more-1050-online-game/say_more_1050_card_library.csv`

## Vercel

The root `vercel.json` is configured with `outputDirectory: "site"`, so Vercel can serve the browser game as a static site.

Deploy options:

- Connect this repository through the Vercel Git integration.
- Or run `vercel deploy` from the project root.

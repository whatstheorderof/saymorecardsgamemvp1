# Say More: the 2,000-card release

## Implemented UI changes in the free game

| Priority | Original friction | Implementation and acceptance check |
| --- | --- | --- |
| 1 | The pack picker, guided setup and roulette each have their own pack selector. | Reuse one searchable chooser, mark the active pack and pin the last three played. Switching packs should take two taps from the table. |
| 2 | Search checks the pack name and theme, but not what a pair wants to talk about. | Add short descriptors and search aliases. Searching "compatibility" should find Potential Partners; "colleagues" should find Teams. |
| 3 | Next, Shuffle, Pass and Softer Card compete at the table; some are above the prompt, others below. | Give Next and Pass a consistent position below the card; keep Softer nearby and group sharing and shuffle under secondary actions. Test with a thumb on a small phone and at 200% zoom. |
| 4 | The picker focuses search immediately, even when someone wants to browse on a phone. | Open with recent packs visible and the software keyboard closed on touch devices; keep keyboard search and visible focus on desktop. |
| 5 | The empty session panel asks for players even in solo or casual play. | Hide inactive session details. During a guided game show one concise cue: whose turn, pack and progress. |
| 6 | Copy Card and Copy Link sound similar, and a single-card link is not a shared game. | Name each outcome: Copy question, Share this card, Play with a friend. Test whether a first-time player can invite someone without opening the tutorial. |

## Playable catalogue

The original 1,200 cards remain in place. All 16 packs below now contain 50 playable prompts each: 2,000 cards across 40 packs.

| Release | Pack | Sample question |
| --- | --- | --- |
| 1: Everyday pairs | Long-Distance Rituals | What ordinary part of your week would you like me to dial in for? |
| 1 | Roommates | What does a welcoming kitchen look like on a busy Tuesday? |
| 1 | Travel Companions | If one of us wants a plan and the other wants to wander, how should we spend a day? |
| 1 | Neighbours | Which small favour would you feel comfortable asking someone on your street? |
| 2: Where we come from | Grandparents & Grandfriends | What did a night out cost you at my age, and what made it worth it? |
| 2 | Food & Heritage | Which recipe in your family has a measurement nobody writes down? |
| 2 | Languages & Belonging | Which word feels different when you say it in another language? |
| 2 | Hometowns | Which corner of your hometown would you show me first, even if it looks ordinary? |
| 3: Work worth talking about | Mentors & Mentees | Which decision would you like to hear me think through rather than solve for me? |
| 3 | Co-founders | What decision should neither of us make without waking the other? |
| 3 | Backstage Crew | What would an audience never guess had to happen for that one moment to work? |
| 3 | Career Switchers | Which skill from your old work turned out to belong in your new work too? |
| 4: Shared interests | Music & Memories | What song takes you straight back to a particular room? |
| 4 | Book Club, Beyond the Plot | Which small choice by a character would you have made differently? |
| 4 | Sport & Team Spirit | When did a teammate make you feel useful on a day you didn't play well? |
| 4 | Making Things by Hand | Which mistake in something you made would you now refuse to fix? |

Next editorial check: playtest a six-card hand from each pack with its intended pair. The build already rejects duplicate new prompts and card IDs.

## Online play

The first release is a shared six-card hand. The invitation encodes only the six card IDs and the current turn, not answers or player identities. Guests can join without an account. Recipients of the same link can play on a call by advancing together, or exchange updated turn links in chat.

Live rooms are now implemented alongside shared links. Either player can advance or pass; the server keeps a single turn index, rejects a third seat, and expires rooms after two hours. See README.md for local testing and production storage configuration.

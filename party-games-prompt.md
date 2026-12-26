# Jumbify Party Games: one-shot prompt

Build a set of eight browser party games at `/partygames` on a static site. A TV or laptop hosts, and everyone joins from a phone with a QR code or a 5-character room code and a nickname. No accounts or installs. Plain HTML, CSS and JavaScript with no framework, on Cloudflare Workers with static assets and one SQLite Durable Object per room (WebSockets and alarms).

## Hub and rooms

- `/partygames` lists every game with bold cover art, player count, a short description, Host game and How to play, plus a join form. Each game also has its own page (`/partygames/<slug>`) built from the same source.
- The hub is neutral and playful with a Lobster "Jumbify" wordmark. Every game has its own theme: Doodle Dash is a comic book, Knockout a neon arena, Signal Lost a dark radio console, Most Likely pink stripes, Punchline a red stage curtain, Mind Meld purple space, Bluff Bowl a teal quiz show, Short Fuse a plum backdrop with gold controls and a red burst.
- The TV lobby shows the QR code, room code, players, options and Start. Phones show "You're in".
- The server owns timers, scores, validation and secrets, and sends each device only what it may see. Rooms expire after two hours.
- Phones reconnect automatically to their seat. A closed tab reclaims its seat, even mid-game, by joining with the same nickname. A connected seat can't be taken. After 12 seconds away, a player no longer holds up a round.
- Keep screens awake during a room. Submit typed but unsent text just before a writing timer ends (Punchline saves drafts).
- The host advances rounds, can return to the lobby, and can play again with scores reset.

## Screen rules

- The TV never scrolls. Type grows or shrinks to fill the screen, from 720p to 4K, even with a full room, 16-character names and 100-character answers.
- The TV ticks off names as players lock in, except during anonymous votes in Punchline and Bluff Bowl.
- Results lead with the answer or winner, beside ranked standings where ties share a place. Phones also show your own place and points.
- Phones work from 320px portrait to landscape. A teammate's action never steals focus or closes the keyboard.

## Games

1. **Knockout** (2–8): real-time sumo arena on the TV. Phones have a thumb stick and a Dash button (1.6 s cooldown). The ring shrinks after 4 seconds, last one inside wins the round, a double knockout scores nothing. First to 3 wins, or the highest score after 7 rounds. 120 Hz simulation on the TV, inputs over direct WebRTC with a WebSocket fallback, simple sound effects with mute.
2. **Doodle Dash** (2–10): the artist has 12 seconds to choose an Easy, Medium or Hard word (Easy at timeout), then 60 seconds to draw on their phone with 6 colors, eraser, 3 sizes, undo and clear. Others type guesses, with a first-letter hint halfway. For a spoken answer the artist taps "Someone got it" and picks the player, which pauses the timer. The first correct guess earns 100, 200 or 300 and the artist earns 75, 150 or 225. Each scorer earns 25 extra per full 150 points behind the leader, capped at 100 for guessing and 75 for drawing. Accept plurals, articles and spelling variants. Ten combinable word packs, custom words (up to 50), 1–3 rounds.
3. **Signal Lost** (4–10): everyone sees a 9-word themed board. The crew gets one secret word. One interceptor gets three candidates including it. Each sends a one-word clue in 45 seconds (not a board word), clues appear together, then 60 seconds to discuss while the crew votes for the interceptor and the interceptor picks the word. Vote buttons include each player's clue. One point for a correct vote or decode. Crew who sent clues earn another if the interceptor is the sole top vote, otherwise an interceptor who sent a clue earns it. Three rounds, or one per player. 48 boards.
4. **Most Likely** (3–16, 8 rounds): 30-second secret vote on "Who's most likely to…". Picking the top person earns a point (needs at least two votes). The winner gets a funny award written for that prompt. Never show vote counts, and hide scores until the end. Packs: Family, Friends, Savage, Couples, After Dark (32 prompts each, playful and fun to win), or up to 12 custom prompts.
5. **Punchline** (3–10, 2 rounds): each player writes two answers in 90 seconds, sharing each prompt with one other player. Anonymous head-to-heads, 20-second votes from everyone else, then reveal the authors. One point per vote. An unopposed answer earns half the available votes, rounded up. About 100 prompts.
6. **Mind Meld** (3–12, 6 rounds): everyone answers the same prompt in 30 seconds. One point per matching player, plus one each if the whole room matches. Ignore case, accents, spacing, punctuation, articles and common plurals. About 70 prompts.
7. **Bluff Bowl** (3–12, 5 rounds): write a fake answer to a trivia question in 45 seconds, then find the truth in 25. Two points for finding or writing the truth, one per person your bluff fools. You can't pick your own bluff. Add house bluffs so there are at least two. Show choices in capitals so style gives nothing away. Use sourced, verified trivia.
8. **Short Fuse** (3–12): Three lives each. On the holder’s phone, match ink by color or symbol, tap numbers in order, hit moving targets, spot an odd emoji or repeat a pattern. A wrong tap locks controls for 750 ms or replays the pattern. Increase difficulty as players are eliminated. Choose a recipient without immediate returns except in a duel. Keep the hidden 15–40 second fuse across passes. Show lives and the bomb on TV with accelerating ticks and a blast that costs the holder one life. Players remain targetable during the 12-second reconnect grace. Deal new rounds only to connected players. A forfeit transfers the bomb to a connected survivor with at least eight seconds left. Pause when all survivors disconnect and return to the lobby if all grace periods expire. Last connected survivor after eliminations wins.

# Online matches: technical design

Status: proposal for [#21](https://github.com/jalamprea/gorillas.bas/issues/21), with a working local server in [`server/`](../../server/README.md). There is no browser client yet and nothing is deployed.

**Summary.** One Cloudflare Durable Object per match runs `src/core` and decides everything. Browsers send throws and receive throws. It fits the free tier up to about 2,000 matches a day. Two things need work before any public ranking: a small change in the core so rounds cannot be predicted, and accepting that nobody can detect a computer that aims perfectly.

## Goals

- Find another connected player and play a full match against them.
- The server decides the result with the same rules as the browser.
- Survive short disconnections, and always end abandoned matches.
- Cost nothing at the expected size. If the free quota runs out, solo and local matches keep working.

## Not in the first version

Accounts, friends or private rooms, ranking, chat, rematch, spectators, and detection of players helped by a program.

## Architecture

```text
Browser ── static files ─────────────▶ Worker assets (free, never run code)
   │
   ├── WebSocket /api/online/queue ──▶ Worker ──▶ Matchmaker (one object)
   │                                                 │ creates the match
   └── WebSocket /api/online/match/ID ▶ Worker ──▶ MatchRoom (one object per match)
                                                     └── src/core
```

| Piece      | Responsibility                                                                             |
| ---------- | ------------------------------------------------------------------------------------------ |
| Worker     | Routes `/api/online/*`, rejects other sites by `Origin`. Everything else is a static file  |
| Matchmaker | Keeps the queue in the connections themselves, without storage                             |
| MatchRoom  | Validates, applies and saves each throw, runs the timers, tells both players what happened |

- **Hibernation.** Both objects use the WebSocket Hibernation API, so waiting for a player costs nothing [1][2]. Nothing may use `setTimeout`: it prevents hibernation. Timers are alarms.
- **State.** `MatchRoom` saves one value: seats, match record, deadline and result. When it wakes up it replays the record. Replaying 200 throws, the maximum, took 8 ms on a laptop.
- **Order.** The room saves first and sends later. The platform holds messages until the write is confirmed [3], so a player never sees a throw that could be lost.

## Protocol

Typed in [`server/src/protocol.ts`](../../server/src/protocol.ts), which has no server APIs, so the browser can import it. JSON text, at most 512 characters from the client.

| From    | Message                              | Meaning                                                         |
| ------- | ------------------------------------ | --------------------------------------------------------------- |
| Browser | `join` name, gorilla                 | Enter the queue                                                 |
| Server  | `waiting`, `matched` id, token       | Go to the match with this private token                         |
| Browser | `hello` token                        | Enter or return to the match                                    |
| Browser | `throw` turn number, angle, velocity | Throw. The turn number stops late and repeated messages         |
| Browser | `leave`                              | Give up                                                         |
| Server  | `sync`                               | Everything needed to draw the match. At the start and on return |
| Server  | `thrown`                             | A valid throw, the scores and, if someone scored, the new round |
| Server  | `rejected` reason                    | The throw was not valid. Nothing changed                        |
| Server  | `presence`                           | The opponent disconnected or came back                          |
| Server  | `end` reason, winner, record         | Official result                                                 |

- The browser simulates each flight with its own core. Only throws travel, never positions.
- Times travel as milliseconds left, so a wrong clock on the device does not matter.
- `join` and `hello` carry the protocol version. A mismatch closes with code 4003 and the client must ask to reload. **Any change in the rules of the core also increases the version**, because both sides must simulate the same flight.
- Matches saved by another version are discarded. A deploy that changes the version cancels the matches being played.

## Matchmaking

Order of arrival, with no skill levels. Chance decides who throws first. If the opponent never enters, the match ends after 15 seconds without a winner and the client joins the queue again.

One object handles the whole queue. An object has a soft limit of 1,000 requests per second [4], far above what this game needs. With few players online the wait can be long, so the client should offer a match against the computer after about 30 seconds.

## Time limit and abandonment

One rule covers slow, disconnected and absent players: **the turn timer never stops**.

1. Each turn has 45 seconds, including the animation of the previous throw.
2. When time runs out, the server throws backwards at full speed for the player. The turn passes and nobody can score. A test checks this on 500 cities, for both players.
3. The second timeout in a row by the same player ends the match. The opponent wins, unless they also stopped playing.
4. Leaving with the button ends the match at once.

Why a real throw instead of skipping the turn: the current match record can only pass the turn with a throw. This way `replayMatch` needs no changes.

**Reconnection.** The client keeps the match id and the token in `sessionStorage`, reconnects and sends `hello`. The new connection replaces the old one. There is no separate grace period: a player can be away during the opponent's turn at no cost, and has 45 seconds in their own. The result can be read for 5 minutes, then everything is deleted.

Every status has an alarm, so every match ends. Alarms run at least once and are retried [5], so the handler checks the deadline before acting. Two players who never hit each other stop at 200 throws, and the higher score wins.

## The seed and future rounds

**Today, whoever knows the seed knows every city and every wind of the match**, because the core derives each round from `deriveSeed(seed, index)`.

| Option                                  | Does it stop a modified client?                                                                    |
| --------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Send the match seed at the start        | No. It can compute every round at once                                                             |
| Send one derived seed per round         | No. `deriveSeed` can be inverted, which returns the match seed                                     |
| Send only the city and wind (prototype) | Barely. The seed has 32 bits. A script recovered it from a visible city in **9.5 s** on one thread |
| Independent random seed for each round  | **Yes.** The current round says nothing about the next one                                         |

The prototype uses the third option because it needs no change in the core. The seed only appears in the final record.

**Proposal:** the server creates all the round seeds at random when the match starts. There are at most `2 × pointsToWin − 1`, five in a normal match. In the core:

- `MatchConfig` gets an optional `roundSeeds`, and `createRound` uses `roundSeeds[index]` when it exists.
- Records with `roundSeeds` are version 2. Version 1 records still work.

The protocol already sends rounds as data, so only the final record changes.

**How much it matters.** Little for casual play: knowing the next city early gives almost nothing to someone who can already compute the perfect throw for the current one. It is still worth doing before the first public version, because old records are harder to change later.

## What a modified client can still do

- **Aim perfectly.** The city and the wind must be visible to play. Trying all 129,960 possible throws took 3 seconds in one thread. The server cannot tell this from a good player.
- **Play against itself** in two tabs to win matches.
- It cannot throw out of turn, change a throw, choose the city, see the opponent's token or invent a result.

**For the leaderboard:** the server can prove that a match followed the rules, not that a person played it. Online wins should not feed a public ranking until there are accounts and limits per opponent. Until then, show them only in the player's own history.

## Abuse limits

| Limit                       | Prototype                                      |
| --------------------------- | ---------------------------------------------- |
| Message size and shape      | Over 512 characters or malformed: closed       |
| Rejected throws             | More than 20 in a connection: closed           |
| Connections                 | 1,000 in the queue, 6 in a match               |
| Match access                | Random 128-bit token for each player and match |
| Match length                | 200 throws                                     |
| New connections per visitor | **Missing.** Needed before the launch          |

Without the last one, a single script can use up the daily quota. The Workers rate limit binding is the simplest option, but it counts per location, and its documentation advises against using the IP address as the key because many people can share one [6]. With no accounts there is no better key, so the limit must be generous, for example 20 connections per minute. If that is not enough, the next step is Turnstile before joining the queue.

## Capacity and cost

Assumptions for one match: 20 throws, one connection per player to the queue and one to the match, no reconnections.

| Free resource per day [2][7]  | Used by one match                                                 | Matches per day |
| ----------------------------- | ----------------------------------------------------------------- | --------------- |
| 100,000 SQLite rows written   | Create 2 + start 2 + 20 throws × 2 + delete about 2 = **46**      | **2,173**       |
| 100,000 object requests       | 4 connections + 1 creation + 24 messages ÷ 20 + 1 alarm = **7.2** | 13,888          |
| 100,000 Worker requests       | 4 connections = **4**                                             | 25,000          |
| 13,000 GB-s of active objects | 34 events × 0.1 s (high estimate) × 0.128 GB = **0.44**           | 29,545          |

- **Rows written are the limit**, because each throw saves the match and moves the alarm. If needed, moving the alarm only when it fires would save almost half.
- Hibernation is essential. A 5 minute match that stayed active would use 300 s × 0.128 GB = 38.4 GB-s, which allows only 338 matches per day.
- Auto-answered `ping` messages do not add active time [2].
- When a free limit is exceeded, objects return errors until 00:00 UTC [2]. Static files are free and unlimited [8], so the rest of the game keeps working and the client must say that online play is not available.
- The paid plan costs 5 USD per month and includes 50 million rows, about 1 million matches a month by the same arithmetic. Object requests beyond the included million, about 138,000 matches, cost 0.15 USD per million [2].

These are estimates. Check them against the Cloudflare dashboard after the first real matches.

## Privacy

- Names are written by users and shown to strangers. The server removes invisible and direction-changing characters and limits them to 20, but does not filter offensive words.
- A match stores names, gorillas, tokens and throws, and deletes them 5 minutes after the end. No accounts, no IP addresses in our storage and no names in logs. Cloudflare processes the IP address as the host.
- The first version needs a short notice before the first online match: your name will be seen by your opponent.

## How the browser client connects

`ThrowSource` works without changes. **One online source serves both seats:** `requestThrow(state, player, signal)` resolves with the `thrown` message whose turn number is `state.throws.length`.

- For the local seat, it first waits for the person, sends the throw and then waits for the server. A throw made by the timer arrives through the same path.
- For the opponent, it only waits for the server.

The rest of the application needs these changes:

| Need                                                             | Where                     |
| ---------------------------------------------------------------- | ------------------------- |
| Replace the new round with the one from the server after a score | Match session             |
| End a match for reasons other than points                        | Match session and results |
| Show the time left and whether the opponent is connected         | Match screen              |
| Add an `online` mode                                             | `GameMode`                |
| Save which side the owner played. Today it is always player 0    | `HistoryEntry`            |

[`server/test/client.ts`](../../server/test/client.ts) already follows a match this way, using only the core and the public messages.

## Rollout

1. Decide the open questions below.
2. Core: `roundSeeds` and record version 2.
3. Server: rate limit, and add its checks to CI.
4. Merge the configuration into the root `wrangler.jsonc`: `main`, the two objects, their migration and `run_worker_first: ["/api/*"]`. The current deploy workflow then publishes both parts together.
5. Browser client, hidden behind a URL parameter. Test it with two real phones, including switching networks.
6. Show the button to everyone and check the usage every day of the first week.

To turn it off, hide the button. The rest of the game does not depend on the server.

## Decisions for the owner

| #   | Question                                      | Recommended default                                                                         |
| --- | --------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 1   | Fix the predictable rounds before the launch? | Yes, with `roundSeeds` in the core                                                          |
| 2   | Which names do strangers see?                 | Only names from the random generator, until there is a word filter and a way to report      |
| 3   | How long is a turn?                           | 45 seconds with the animation. Adjust after testing on phones                               |
| 4   | What happens when time runs out?              | One forgiven turn, defeat on the second in a row                                            |
| 5   | Do online wins count for the leaderboard?     | No, only for the player's own history                                                       |
| 6   | Free or paid plan?                            | Free. Move to paid at about 1,500 matches a day                                             |
| 7   | How are new connections limited?              | Rate limit by IP address with a generous limit. Turnstile only if there is abuse            |
| 8   | What if nobody is waiting?                    | Offer a match against the computer after 30 seconds. Never present the computer as a person |

## Sources

Read on 2026-12-31.

1. WebSocket hibernation: <https://developers.cloudflare.com/durable-objects/best-practices/websockets/> and <https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/>
2. Durable Objects pricing and free limits: <https://developers.cloudflare.com/durable-objects/platform/pricing/>
3. SQLite storage: <https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/>
4. Durable Objects limits: <https://developers.cloudflare.com/durable-objects/platform/limits/>
5. Alarms: <https://developers.cloudflare.com/durable-objects/api/alarms/>
6. Rate limit binding: <https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/>
7. Workers limits and pricing: <https://developers.cloudflare.com/workers/platform/limits/> and <https://developers.cloudflare.com/workers/platform/pricing/>
8. Static assets: <https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/> and <https://developers.cloudflare.com/workers/static-assets/routing/worker-script/>
9. Tests with Vitest: <https://developers.cloudflare.com/workers/testing/vitest-integration/write-your-first-test/> and <https://developers.cloudflare.com/workers/testing/vitest-integration/test-apis/>

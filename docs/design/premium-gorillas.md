# Premium gorillas and accessories: proposal

Status: proposal for [#24](https://github.com/jalamprea/gorillas.bas/issues/24). Nothing here is built, and no payment should be built before this is approved.

**Recommendation.** Start with **earned** gorillas only, linked to the account, and learn whether players care. Sell later, on the web first, as fixed packs with a clear price. Decide the licence of the repository first, and never put premium art in this public repository.

## Catalogue

Today a gorilla in `src/art/gorillas.ts` is a shared body plus 4 fur colours, 3 skin colours and one optional accessory, drawn once for the figure and once for the portrait.

| Tier    | What it is                                            | Work per item                         | Examples (ideas)            | How to get it    |
| ------- | ----------------------------------------------------- | ------------------------------------- | --------------------------- | ---------------- |
| Base    | The current six                                       | Done                                  | Rusty, Snowy, Dandy         | Always free      |
| Earned  | New colours, sometimes with an accessory              | Small. No change in the code          | Copper, Midnight, Party hat | Finish matches   |
| Premium | New head or body details, several accessories at once | Medium. The builder needs more layers | Astronaut, Diver, Explorer  | Pack, if we sell |

Start with **complete gorillas, not loose accessories**. Mixing pieces needs a new profile format and new online messages.

## No advantage in play

- Every gorilla uses the same hit boxes, and the tests already allow at most 6 pixels of the resting figure outside them. Premium items must pass the same tests.
- Add a contrast check: no gorilla may be hard to see against the city.
- No item changes physics, turns, aiming help or a ranking.

## Playing or buying

| Option                        | For                                    | Against                                            |
| ----------------------------- | -------------------------------------- | -------------------------------------------------- |
| **Earned only, at first**     | Simple, friendly, no payments or taxes | No income                                          |
| Fixed packs with a real price | Clear for the player                   | Payments, refunds, taxes and support               |
| Coins or random boxes         | Usual in mobile games                  | They hide the real price or sell chance. **Never** |

Reward **finished** online matches, not wins: PR #34 explains that perfect aim cannot be detected. Anything earned stays free forever.

## Payment rules

| Where       | Rule                                                                                                                             | Cost                                                                                     |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Web         | Free choice. A "merchant of record" sells for us and handles taxes and chargebacks                                               | Paddle, as an example: 5% + 0.50 USD. It offers other prices for orders under 10 USD [1] |
| iOS app     | Unlocking content requires Apple's in-app purchase. Items bought on the web may be used if they are **also** sold in the app [2] | 30%, or 15% in the Small Business Program [3]                                            |
| Android app | Google's billing by default for items and characters [4]. An app without sales may show content bought elsewhere [5]             | About 15% in total for the first million USD per year. See the note                      |

- The fixed part favours one larger pack: the fee is 22% of 2.99 USD, but 15% of 4.99 USD.
- **Note.** Store fees are changing. Google is moving country by country to 10% plus 5% for its billing [6], and its own help page describes different values for some cases [7]. In the US, Apple's fee for links to web payments was still in court in August 2026 [8]. Check again before selling.

## Ownership

- One table, `entitlement`: user, item, origin (earned or bought), payment reference and dates. Only the server writes it.
- The server checks it when a player joins an online match. If the item is not theirs, it uses the default gorilla. **The prototype in PR #34 accepts any well-formed gorilla id**, so this check must be added.
- Only a signed message from the payment provider to the server can add a bought item. A refund cancels it.
- Offline, a modified browser can show any gorilla to its owner. This harms nobody, so accept it.

## Licence

The repository is public and has no licence. That means **all rights reserved**: others may view and fork it on GitHub, but not reuse it [9][10]. Two facts decide the rest:

1. Everything committed here stays in the public history. Premium art needs a **private repository** and is served by our server. Players can still copy what their browser draws, so the licence is the real protection.
2. Art and code are mixed: drawings and sounds are data inside `src/art`, `src/audio`, the title and the icons. Two licences need a clear list of files.

| Part | Option                  | Effect                                                                                                       |
| ---- | ----------------------- | ------------------------------------------------------------------------------------------------------------ |
| Code | **MIT**                 | Anyone may reuse it, also to sell [11]. Best for learning and contributions                                  |
| Code | AGPL-3.0                | Reuse is allowed, but changed versions, also as an online service, must publish their code [11]              |
| Code | PolyForm Noncommercial  | Others cannot use it commercially [12]. It is not open source                                                |
| Code | No licence, as today    | Maximum control                                                                                              |
| Art  | **All rights reserved** | Nobody can publish a copy with our gorillas                                                                  |
| Art  | CC BY-NC 4.0            | Others may share and adapt it without commercial use. We can still sell it, but it cannot be taken back [13] |

**Default:** MIT for the code, and all rights reserved for art, sound and name. Waiting is safe, but an open licence cannot be taken back from copies already shared. If commercial copies of the code would bother you, leave it as it is.

**Check the origin of the art.** The US Copyright Office says that images made by AI from prompts alone are not protected, while human drawing, selection or changes can be [14]. If AI tools help with premium art, keep a record of the human work.

## Decisions for the owner

| #   | Question                      | Recommended default                                                    |
| --- | ----------------------------- | ---------------------------------------------------------------------- |
| 1   | Earned or paid first?         | Earned only. Review selling after accounts have real use               |
| 2   | Licence of the code?          | MIT, only if you accept commercial copies. Otherwise leave it as it is |
| 3   | Licence of the art and sound? | All rights reserved, written in the repository                         |
| 4   | Where does premium art live?  | Private repository, never here                                         |
| 5   | If we sell, what and where?   | One fixed pack on the web. No coins, no random boxes                   |

## Proposed issues

1. Add the licence files and the list of folders for each one.
2. Three earned gorillas, with a contrast test (after #22).
3. Ownership table and check when joining an online match.
4. Separate proposal for selling: prices, taxes and refunds.

## Sources

Read on 2026-12-31.

1. <https://www.paddle.com/pricing>
2. Guidelines 3.1.1 and 3.1.3(b): <https://developer.apple.com/app-store/review/guidelines/>
3. <https://developer.apple.com/programs/whats-included/>
4. <https://support.google.com/googleplay/android-developer/answer/9858738>
5. <https://support.google.com/googleplay/android-developer/answer/10281818>
6. News report: <https://macrumors.com/2026/06/24/google-play-store-fee-change/>
7. <https://support.google.com/googleplay/android-developer/answer/112622>
8. News report: <https://www.macrumors.com/2026/08/13/app-store-fees-apple-link-outs/>
9. <https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository>
10. Section D.5: <https://docs.github.com/en/site-policy/github-terms/github-terms-of-service>
11. <https://choosealicense.com/licenses/>
12. <https://polyformproject.org/licenses/noncommercial/1.0.0>
13. <https://creativecommons.org/faq/>
14. <https://www.copyright.gov/newsnet/2025/1060.html>

Not verified: the exact Google fee for a new game today, taxes in any country, and consumer rules for digital sales. The licence part is not legal advice.

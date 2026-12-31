# Accounts and leaderboard: proposal

Status: proposal for [#22](https://github.com/jalamprea/gorillas.bas/issues/22). Nothing here is built. It follows the [online design in PR #34](https://github.com/jalamprea/gorillas.bas/pull/34). This is not legal advice.

**Recommendation.** Keep playing without an account as the normal way. Add an optional account with **Google sign-in and our own sessions**, stored in Cloudflare D1. Launch it with profile and history only. Add a public ranking later, limited to online matches between two signed-in players, and present it as a friendly table and not as proof of skill.

## Sign-in options

| Option                             | For                                                           | Against                                                                                                                          |
| ---------------------------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **Google + own sessions**          | No passwords, works on web and apps. Google recommends it [1] | Needs a domain, a privacy policy and brand review [2]. An iOS app then needs a second option (see [native apps](native-apps.md)) |
| Passkeys                           | No third party, no email. A good second option                | Tied to one domain [3], and we would need our own account recovery                                                               |
| Hosted provider, for example Clerk | Fastest to build. Free up to 50,000 monthly users [4]         | Passkeys are paid in production [4], its brand stays on the free plan, another company holds the data                            |
| Anonymous account, upgraded later  | Online history from the first match                           | A server record for everyone, many abandoned. The local profile already covers this                                              |
| Email and password                 | No provider                                                   | Password storage, reset emails, leaks. Not recommended                                                                           |

The server checks the Google token and identifies the player by `sub`, never by email [5]. Then it creates its own random session: it stores only the hash, and the browser keeps the session in an `HttpOnly` cookie. A library such as Better Auth can do this on D1, through a community adapter [6].

## Data model

| Table          | Content                                                                         |
| -------------- | ------------------------------------------------------------------------------- |
| `user`         | id, public name, gorilla, creation date                                         |
| `identity`     | provider, provider id, user. Allows Google, Apple, passkeys or Play Games later |
| `session`      | token hash, user, expiry                                                        |
| `match`        | id, date, end reason, version of the rules, match record, source                |
| `match_player` | match, seat, user or empty, name, gorilla, result                               |

Do not store email, photo or real name: nothing here needs them. `source` is `server` or `imported`.

## Moving the local profile and history

1. After the first sign-in, ask: `Add the 12 matches saved on this device?` Never silently: the device may be shared.
2. The match id avoids duplicates, so repeating the import is safe.
3. Imported matches are **not verified** and never count for the ranking, because anyone can edit them in the browser.
4. In 2-player matches, replace the guest's name with "Guest". That person did not agree to upload it.

An account also protects progress: Safari may delete the storage of a site after 7 days of use without visiting it [7].

## Leaderboard

The server can prove that a match followed the rules, **not that a person played it**. As PR #34 explains, perfect aim cannot be detected and one person can play against themselves. So counting online wins is not a fair ranking.

- Only matches played on our server count, with two different signed-in players.
- Use a rating that depends on the opponent, start again each season, and count few matches per pair of players (to start, 3 per week).
- Give **no prizes or items** for the position, so there is less reason to cheat.
- Matches against the computer never enter: a program can search for the perfect match offline.

This makes cheating slower, not impossible.

**Change needed in PR #34:** the match room deletes everything 5 minutes after the end. It must save the result in D1 before that.

## Deletion and privacy

- **Delete account** inside the profile, plus a public page to request it. For apps, Google Play requires both [8] and Apple the first one [9].
- Delete user, identities, sessions and imported matches at once. The opponent keeps the match with "Deleted player".
- D1 keeps backups for 7 days on the free plan and 30 on the paid plan [10]. The privacy notice must say so.
- Before launch: a short privacy policy with the data and its purpose, a contact address and a way to export. The GDPR allows one month to answer a request [11].
- **Age.** In the US, animated characters are one sign of a service directed to children, although not enough alone, and identifiers can be personal data [12]. Decide the audience before collecting anything.

## Free tier

- **D1:** 100,000 rows written and 5 million read per day [13], 500 MB per database [10]. Each index adds one written row [13]. If one match writes 6 rows (assumption), the 2,173 matches per day of PR #34 need about 13,000, so D1 is not the limit.
- If the quota ends, D1 returns errors until the next day, and local play must keep working.
- **To measure:** the free plan allows 10 ms of CPU per request, and Cloudflare says that authentication usually needs 10 to 20 ms [14]. If ours does, the paid plan costs 5 USD per month.

## Decisions for the owner

| #   | Question                                  | Recommended default                                                             |
| --- | ----------------------------------------- | ------------------------------------------------------------------------------- |
| 1   | Which sign-in first?                      | Google. Passkeys second, Apple only with an iOS app                             |
| 2   | Which name and domain?                    | Decide both before any account: Google's review and passkeys depend on them     |
| 3   | Public ranking at the launch of accounts? | No. Own history first, then a friendly season table                             |
| 4   | What name do strangers see?               | Generated names only, as in PR #34, until there is a filter and a way to report |
| 5   | Who is the game for?                      | General audience, not directed to children. Have this checked by a professional |
| 6   | Upload the old local matches?             | Yes, only if the player accepts, marked as not verified                         |

## Proposed issues

1. Choose the name and domain, and write the privacy policy.
2. Google sign-in, sessions and account deletion. Measure CPU time.
3. Online profile and history, with import from the device.
4. Save verified results from the match room.
5. Season table, after some weeks of real online matches.

## Sources

Read on 2026-12-31.

1. <https://developer.android.com/games/pgs/platform-authentication>
2. <https://support.google.com/cloud/answer/13464321>
3. <https://web.dev/articles/passkey-registration>
4. <https://clerk.com/pricing> and <https://clerk.com/docs/guides/configure/auth-strategies/sign-up-sign-in-options>
5. <https://developers.google.com/identity/gsi/web/guides/verify-google-id-token>
6. <https://better-auth.com/docs/adapters/other-relational-databases>
7. <https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/> (published in 2020)
8. <https://support.google.com/googleplay/android-developer/answer/13327111>
9. Guideline 5.1.1(v): <https://developer.apple.com/app-store/review/guidelines/>
10. <https://developers.cloudflare.com/d1/platform/limits/>
11. <https://gdpr-info.eu/art-12-gdpr/>
12. <https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions>
13. <https://developers.cloudflare.com/d1/platform/pricing/>
14. <https://developers.cloudflare.com/workers/platform/limits/>. The 5 USD price comes from PR #34

Not verified: which privacy laws apply to this project, and whether Google's brand review is mandatory for an app that only uses sign-in. Its help page suggests that it is.

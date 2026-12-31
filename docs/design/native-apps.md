# Native apps with cross-play: proposal

Status: proposal for [#23](https://github.com/jalamprea/gorillas.bas/issues/23). No prototype has been built. The two phone tests that the issue asks for are still pending.

**Recommendation.** Stay a PWA for now. Do not publish in any store until three things exist: online play, accounts, and **a commercial name that we are sure we can use**. Then build one prototype with Capacitor for Android and iOS, and publish Android first.

## What is already in place

The game installs from the browser, works offline and updates itself. The rules are independent from the screen. Cross-play does not depend on the wrapper: app and web would connect to the same server.

## Options

|                         | Stay a PWA            | Trusted Web Activity (TWA)                                   | Capacitor                                        |
| ----------------------- | --------------------- | ------------------------------------------------------------ | ------------------------------------------------ |
| Platforms               | All, from the browser | Android only                                                 | Android and iOS                                  |
| What it is              | The current web       | An Android app that opens our site in the user's browser [1] | A native app with our files inside a web view    |
| Updates                 | Immediate             | Immediate for the game                                       | Through the store                                |
| Play Games, Game Center | No                    | Poor fit: the app cannot access the web content directly [1] | Yes, with community plugins                      |
| Google Play payments    | No                    | Yes, from the web code [2]                                   | Yes, with a plugin                               |
| Extra maintenance       | None                  | Low                                                          | High: two projects, plugins, signing and reviews |

A TWA only makes sense to appear in Google Play quickly. If iOS or Play Games matter, start with Capacitor and avoid two wrappers.

## Accounts and platform services

- Google says that a game **must not use Play Games Services as its primary identity system**, and suggests Sign in with Google for Android, iOS and web [3].
- So the data belongs to [our own account](accounts.md). Play Games and Game Center are optional links to it, for achievements. Our server can check the signature of Game Center before linking [4].
- Google does not allow its sign-in inside an embedded web view [5]. The app needs the native Google sign-in.

## Store rules and fees

| Topic           | Google Play                                                                             | Apple App Store                                                                                            |
| --------------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Account         | 25 USD once [6]                                                                         | 99 USD per year [7]                                                                                        |
| Before release  | New personal accounts: closed test with at least 12 testers during 14 days in a row [8] | Review of every version                                                                                    |
| Being a web app | We found no rule against wrapping our own site                                          | **4.2:** the app must go "beyond a repackaged website" [9]. This is the main risk                          |
| Sign-in         | Free choice                                                                             | **4.8:** with Google sign-in, also offer an equivalent service that limits data and can hide the email [9] |
| Accounts        | Delete in the app and on the web [10]                                                   | Delete in the app. Playing must not require an account [9]                                                 |
| Every year      | Updates must target a recent Android: version 16 since August 31, 2026 [11]             | Pay the membership                                                                                         |

**About 4.2.** Offline files, vibration, Game Center and a phone layout should help, but nobody can promise approval. Test this early with a small version.

**About 4.8.** Sign in with Apple is the obvious answer. Even on the web it needs an Apple app identifier [12], so add it with the iOS app.

## Cross-play: what must change

- The prototype in PR #34 only accepts connections from its own site. A Capacitor app has another origin, `capacitor://localhost` on iOS and `https://localhost` on Android by default [13]. The server must allow those exact values.
- **Rule versions are the hard part.** PR #34 closes the connection when versions differ and asks the player to reload. An app with its files inside cannot get new rules until the store publishes the update. The server must accept the previous version for some weeks, or rule changes must be very rare.
- The app has its own storage, so the history from the browser only appears with an account.

## Maintenance cost

- The store fees above, plus a Mac or a cloud service to build for iOS.
- Capacitor released version 7 in January 2025, 8 in December 2025 and 9 in November 2026. Version 7 is already out of support [14]. Expect **one major update every year**.
- Every release is signed, reviewed and tested on real phones, and store pages and privacy forms need care in two languages.
- There is no honest number of hours yet. Record the time of the prototype and use it to decide.

## Name and rights

This comes before any store release and before buying a domain.

- Apple forbids protected material without permission, misleading names and using another product's name [9].
- `GORILLA.BAS` and "Gorillas" identify an existing game distributed with MS-DOS. Sources disagree on who made it: Wikipedia names Microsoft, and links the original source as IBM's [15].
- Our code, art and sound are original. The name is the weak point, and so is a store description such as "tribute to the QBasic classic".

**Default:** choose a new and original name for the stores. Ask a professional to search trademarks. Keep `gorillas.bas` for the repository and the credits.

## Decisions for the owner

| #   | Question                               | Recommended default                                                 |
| --- | -------------------------------------- | ------------------------------------------------------------------- |
| 1   | Publish in stores now?                 | No. PWA until online play and accounts work                         |
| 2   | Which technology later?                | Capacitor for both. TWA only for a quick Android presence           |
| 3   | Which store first?                     | Google Play, then a small iOS test for guideline 4.2                |
| 4   | Keep the name in stores?               | No. Choose an original name and check it                            |
| 5   | Personal or company developer account? | Decide with an adviser. A new personal account needs the 12 testers |

## Proposed issues

1. Choose and check the commercial name.
2. Capacitor prototype on a real Android phone and a real iPhone, recording the time it takes.
3. Server: accept app origins and the previous version of the rules.
4. Written decision with the measured cost.

## Sources

Read on 2026-12-31.

1. <https://developer.android.com/develop/ui/views/layout/webapps/trusted-web-activities>
2. <https://developer.chrome.com/docs/android/trusted-web-activity/receive-payments-play-billing>
3. <https://developer.android.com/games/pgs/platform-authentication>
4. <https://developer.apple.com/documentation/gamekit/gklocalplayer/fetchitems(foridentityverificationsignature:)>
5. <https://developers.google.com/identity/protocols/oauth2/policies>
6. <https://support.google.com/googleplay/android-developer/answer/6112435>
7. <https://developer.apple.com/programs/whats-included/>
8. <https://support.google.com/googleplay/android-developer/answer/14151465>
9. Guidelines 4.1, 4.2, 4.8, 5.1.1 and 5.2.1: <https://developer.apple.com/app-store/review/guidelines/>
10. <https://support.google.com/googleplay/android-developer/answer/13327111>
11. <https://developer.android.com/google/play/requirements/target-sdk>
12. <https://developer.apple.com/help/account/capabilities/configure-sign-in-with-apple-for-the-web/>
13. <https://capacitorjs.com/docs/config>
14. <https://capacitorjs.com/docs/main/reference/support-policy>
15. <https://en.wikipedia.org/wiki/Gorillas_(video_game)>

Not verified: trademark registers, who owns the original game today, whether passkeys alone satisfy guideline 4.8, and how well the Capacitor plugins for Play Games and Game Center work.

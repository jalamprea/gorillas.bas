# Start screen: proposal

Status: proposal for [#18](https://github.com/jalamprea/gorillas.bas/issues/18). Nothing here is built.

**Recommendation.** Do not redesign now. The current screen already does its job: one large button starts a match with one tap. Make three small fixes, and change the layout only when online play arrives, because that is the first feature that needs a new main choice. The target layout below reserves a place for everything planned.

## What the current screen does

Checked in Chromium at 1280 × 800, 390 × 844 and 360 × 640, on the first visit.

| Works well                                             | Can improve                                                                                            |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| Play solo is the largest and only yellow button        | At 360 × 640 the page is 751 px tall, so "2 players" is below the fold                                 |
| Name, gorilla and level have defaults. Nothing to fill | Name and gorilla come before the main button on phones, and most visits do not need them               |
| The match itself explains angle and velocity           | A returning player sees the same screen as a new one, plus a History button                            |
| Every other screen has a visible way back              | The top bar has four controls already. Install and History join them, so there is little room for more |

## What to learn from other games

- **Vita Mahjong**, the reference chosen by the owner: one main button that names the next step, secondary actions in the corners, learning by playing.
- **What to avoid from it.** Players complain about ads after every game, and one could not get out of an ad and deleted the app [1]. A review describes an IQ score and a "percentage of players you beat" after each level [2]. We could not check how those numbers are calculated. Our rule: **show only numbers that come from the player's own saved matches or from the server.**
- **Apple's advice for games:** let people play as soon as possible, teach one step at a time, allow skipping, and avoid menus and agreements before the first play [3]. The same page recommends daily rewards, which this game does not need.

## Small fixes now

1. The main button names what happens: `Play · Normal`. It changes with the level.
2. On phones, make the title and the profile card shorter, so both modes fit at 360 × 640.
3. For returning players, one true line under the title from the local history, for example `Last match: you won 3–1`.

## Target layout

Portrait, returning player:

```text
┌──────────────────────────┐
│ [face] Ana       [gear]  │  profile · settings
│                          │
│       gorillas.bas       │
│  Last match: you won 3–1 │
│                          │
│     (your gorilla on     │
│       a rooftop)         │
│                          │
│ ┌──────────────────────┐ │
│ │    PLAY · NORMAL     │ │  one tap, always
│ └──────────────────────┘ │
│   Easy  [Normal]  Hard   │
│ [ 2 players ] [ Online ] │
│                          │
│ How to play      History │  Ranking joins History
└──────────────────────────┘
```

Desktop:

```text
┌──────────────────────────────────────────────────────────┐
│ [face] Ana                                       [gear]  │
│                      gorillas.bas                        │
│                Last match: you won 3–1                   │
│                                                          │
│    (your gorilla)      ┌────────────────────────┐        │
│    ▟██▙                │     PLAY · NORMAL      │        │
│  ▟██████▙              └────────────────────────┘        │
│  on a rooftop            Easy  [Normal]  Hard            │
│                        [ 2 players ]  [ Online ]         │
│                                                          │
│ How to play                                     History  │
└──────────────────────────────────────────────────────────┘
```

On the **first visit** the line under the title is `Aim, throw, dodge. First to 3 points wins.`, the History corner is empty and everything else stays in place. The gear holds language, sound, full screen and install. Until the player chooses a language, both languages stay visible.

| When this arrives | What changes on the screen                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------------------ |
| Tutorial (#19)    | A small button in the current top bar, later `How to play` in a corner. It never starts on its own     |
| Online (#21)      | `Online` next to `2 players`. If a match is still open, the main button becomes `Return to your match` |
| Accounts (#22)    | A `Save your progress` action inside the profile, never a wall before playing                          |
| Ranking (#22)     | A tab inside History, only when the ranking exists and is fair                                         |
| Cosmetics (#24)   | Inside the gorilla picker. No shop button, badge or pop-up on this screen                              |

## Alternatives

| Option                                | For                                 | Against                                                                |
| ------------------------------------- | ----------------------------------- | ---------------------------------------------------------------------- |
| **Small fixes, then grow** (this one) | Cheap, and each change has a reason | The screen changes more than once                                      |
| Full redesign now                     | One coherent change                 | Designs for features that do not exist and may change                  |
| Main button opens a list of modes     | Room for any number of modes        | Adds a step to every match, which #18 forbids                          |
| First visit goes straight to a match  | Fastest start                       | No chance to choose the language or 2 players. Sound needs a first tap |

## Risks

- Moving name and gorilla into the profile corner hides them. The face must look like a button and keep its label.
- `Return to your match` depends on the online client being able to resume. See the [online design](https://github.com/jalamprea/gorillas.bas/pull/34).
- Nobody outside the project has tested the screen. Watching three people play for the first time would teach more than another design round.

## Decisions for the owner

| #   | Question                                         | Recommended default                                       |
| --- | ------------------------------------------------ | --------------------------------------------------------- |
| 1   | Redesign now?                                    | No. Small fixes now, new layout with online play          |
| 2   | Is the target layout approved?                   | Yes, as a direction, to be adjusted with real screenshots |
| 3   | Which level for the first match of a new player? | Easy. Later, the level they last used                     |
| 4   | Show streaks, daily rewards or comparisons?      | No. Only facts from their own matches                     |

## Proposed issues

1. Name the level in the main button and fit both modes at 360 × 640.
2. Show the last result to returning players, and start new players on Easy.
3. Move profile and settings to the corners, together with the online button (#21).

## Sources

Read on 2026-12-31.

1. App Store page and reviews: <https://apps.apple.com/us/app/vita-mahjong/id6468921495>
2. Independent review: <https://m-s-y.com/en/app/review/vita-mahjong/>
3. Apple, Onboarding for Games: <https://developer.apple.com/app-store/onboarding-for-games/>

Not verified: Vita Mahjong's start screen was not opened. Its description here comes from the owner and #18.

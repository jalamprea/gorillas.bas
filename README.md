# gorillas.bas

Two gorillas, a city skyline and a lot of explosive bananas.

![Start screen with the title made of lit windows, one of them blown up by a banana](docs/images/start.png)

If you ever typed an angle and a velocity on a blue screen, watched a banana miss by a mile and said "one more", this is for you. The original came with QBasic in MS-DOS 5, in 1991, and many of us played it before we knew it was also a program we could read.

This is a tribute for today's browsers, with the same gravity, the same treacherous wind and the same surprised sun.

> **Status:** the first version is playable. [Run it locally](#run-it-locally) while the public link is on its way.

## How it plays

1. Look at the skyline and the wind.
2. Set an angle and a velocity. Type them, or drag the arrow.
3. Throw the banana, learn from the miss and adjust.

The first gorilla to score 3 points wins the match.

![A match on a desktop screen. Dotted lines show the previous throws](docs/images/match.png)

## Features

| Feature      | Description                                                                    |
| ------------ | ------------------------------------------------------------------------------ |
| Solo         | Three levels of a computer opponent that learns from its misses                |
| 2 players    | Take turns on the same device, as we used to                                   |
| Six gorillas | Choose your look and your name, or keep the random one                         |
| Tutorial     | Optional, learning with real throws                                            |
| History      | Date, throws and result of every match, saved in your browser                  |
| Any screen   | Full screen on desktop. On phones, the whole city above and your gorilla below |
| Offline      | Install it from the browser and play without a connection                      |
| Languages    | English and Spanish                                                            |

<img src="docs/images/phone.png" width="320" alt="A match on a phone: the city above, and below a protractor over the active gorilla to aim by dragging" />

Online matches, a leaderboard and more gorillas are planned for [later](https://github.com/jalamprea/gorillas.bas/milestones).

## Run it locally

Requires Node.js 22 or later.

```bash
npm install
npm run dev      # start the development server
npm run check    # types, lint, tests and production build
npm run test:e2e # whole matches in a browser (first run: npx playwright install chromium)
```

To try it on a phone in the same network, use the production build: `npm run build && npx vite preview --host`. The development server reloads the page every time the phone comes back from another app.

`npm run format` fixes formatting. The production files are written to `dist/`. See [how to deploy](docs/deploy.md).

## Technical direction

- **Stack:** TypeScript, Vite, Canvas 2D for the scene and Preact for menus and controls.
- **Hosting:** static assets on Cloudflare Workers.
- **Design:** rules and physics are independent from the screen. A match can be reproduced from its seed and its throws, which is what will make online play and verified results possible.

| Folder                               | Responsibility                                           |
| ------------------------------------ | -------------------------------------------------------- |
| `src/core`                           | Rules and physics. Never imports anything outside itself |
| `src/players`                        | Who decides each throw: a person or the computer         |
| `src/render`, `src/art`, `src/audio` | How the match looks and sounds                           |
| `src/ui`, `src/i18n`                 | Menus, controls and languages                            |
| `src/storage`                        | Data saved in the browser                                |
| `src/tutorial`                       | Optional guided practice                                 |
| `src/app`                            | Connects everything                                      |

## Credits and legal

Inspired by `GORILLA.BAS`, the QBasic sample game distributed by Microsoft. This is an independent fan project, not affiliated with or endorsed by Microsoft. It reimplements the gameplay from scratch with original art and sound, and does not include the original source code.

No license has been chosen for this repository yet, so all rights are reserved for now.

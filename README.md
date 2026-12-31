# gorillas.bas

Two gorillas, a city skyline and a lot of explosive bananas. This is a modern, browser-based tribute to the QBasic classic that shipped with MS-DOS in the early nineties.

> **Status:** in development. Follow the [open issues](https://github.com/jalamprea/gorillas.bas/issues) to see what comes next.

## How it plays

1. Look at the skyline and the wind.
2. Enter an angle and a velocity.
3. Throw the banana, learn from the miss and adjust.

The first gorilla to score 3 points wins the match.

## What to expect in the first version

| Feature   | Description                                                                         |
| --------- | ----------------------------------------------------------------------------------- |
| Solo      | Play against the computer                                                           |
| 2 players | Take turns on the same device                                                       |
| Profile   | Pick your gorilla and your name, or keep the random one                             |
| History   | Date, number of throws and result of every match, saved in your browser             |
| Languages | English and Spanish                                                                 |
| Screens   | Desktop and mobile, including a portrait layout that zooms in on the active gorilla |

It can be installed from the browser and works offline. Online matches, a leaderboard and more gorillas are planned for [later](https://github.com/jalamprea/gorillas.bas/milestones).

## Run it locally

Requires Node.js 22 or later.

```bash
npm install
npm run dev      # start the development server
npm run check    # types, lint, tests and production build
npm run test:e2e # whole matches in a browser (first run: npx playwright install chromium)
```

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

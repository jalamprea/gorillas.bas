# Online server (prototype)

Finds an opponent and runs the match with the rules in `../src/core`. Read the [design](../docs/design/online.md) first. It only runs locally: nothing here is deployed.

## Run it

Requires Node.js 22.19 or later. No Cloudflare account is needed.

```bash
cd server
npm install
npm run dev      # http://localhost:5310
npm run check    # types, tests in the local Workers runtime and a build without publishing
```

This folder has its own dependencies. `npm run check` in the root folder checks its formatting and lint rules, but does not run its types or tests.

## Files

| File                | Responsibility                                                           |
| ------------------- | ------------------------------------------------------------------------ |
| `src/protocol.ts`   | Messages, limits and close codes. The browser client can import it       |
| `src/index.ts`      | Routes and origin check                                                  |
| `src/matchmaker.ts` | The queue                                                                |
| `src/match-room.ts` | One match: validation, timers, reconnection and result                   |
| `src/sockets.ts`    | What both objects share about connections                                |
| `test/client.ts`    | A client that follows a match with the core and only the public messages |

## Connect by hand

With the server running, paste this in the console of a page opened at `http://localhost:5310`, in two tabs:

```js
const ws = new WebSocket('ws://localhost:5310/api/online/queue');
ws.onmessage = (event) => console.log(event.data);
ws.onopen = () =>
  ws.send(JSON.stringify({ type: 'join', v: 1, name: 'Ana', gorillaId: 'classic' }));
```

The first tab receives `waiting`, and then both receive `matched` with the id and the token of the match. They have 15 seconds to enter it.

## Not included

A limit of new connections per visitor, a filter for names and the unpredictable rounds described in the design. All three are needed before publishing.

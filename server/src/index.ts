import type { Env } from './env';
import { QUEUE_PATH } from './protocol';

export { MatchRoom } from './match-room';
export { Matchmaker } from './matchmaker';

const MATCH_PATH = /^\/api\/online\/match\/([0-9a-f]{64})$/;

function findObject(path: string, env: Env): DurableObjectStub | null {
  if (path === QUEUE_PATH) return env.MATCHMAKER.getByName('global');
  const id = MATCH_PATH.exec(path)?.[1];
  if (!id) return null;
  try {
    return env.MATCH_ROOM.get(env.MATCH_ROOM.idFromString(id));
  } catch {
    // The id was not created by this namespace.
    return null;
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const target = findObject(url.pathname, env);
    if (!target) return new Response('Not found', { status: 404 });
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected a WebSocket', { status: 426 });
    }
    // Browsers always send Origin, so other sites cannot connect their visitors to this server.
    const origin = request.headers.get('Origin');
    if (origin !== null && origin !== url.origin) return new Response('Forbidden', { status: 403 });
    return target.fetch(request);
  },
} satisfies ExportedHandler<Env>;

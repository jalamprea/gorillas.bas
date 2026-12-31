import { DurableObject } from 'cloudflare:workers';
import type { Env } from './env';
import type { PlayerProfile } from './protocol';
import { acceptSocket, close, openSockets, readMessage, send } from './sockets';

const MAX_CONNECTIONS = 1000;

/** Stored in each connection, so the queue survives hibernation without using storage. */
type Ticket =
  | { readonly state: 'new' | 'matched' }
  | { readonly state: 'waiting'; readonly since: number; readonly profile: PlayerProfile };

const ticketOf = (ws: WebSocket): Ticket => ws.deserializeAttachment();

function createToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Pairs players in order of arrival. */
export class Matchmaker extends DurableObject<Env> {
  override fetch(): Response {
    if (this.ctx.getWebSockets().length >= MAX_CONNECTIONS) {
      return new Response('The queue is full', { status: 503 });
    }
    return acceptSocket(this.ctx, { state: 'new' } satisfies Ticket);
  }

  override async webSocketMessage(ws: WebSocket, data: string | ArrayBuffer): Promise<void> {
    const message = readMessage(ws, data);
    if (!message) return;
    if (message.type !== 'join' || ticketOf(ws).state !== 'new') return close(ws, 'malformed');

    const profile = { name: message.name, gorillaId: message.gorillaId };
    const opponent = this.nextWaiting();
    if (!opponent) {
      ws.serializeAttachment({ state: 'waiting', since: Date.now(), profile } satisfies Ticket);
      send(ws, { type: 'waiting' });
      return;
    }
    await this.startMatch({ ws, profile }, opponent);
  }

  /** Answer at once. Otherwise the browser only sees the connection close seconds later. */
  override webSocketClose(ws: WebSocket): void {
    ws.close();
  }

  private nextWaiting(): { ws: WebSocket; profile: PlayerProfile } | null {
    let first: { ws: WebSocket; since: number; profile: PlayerProfile } | null = null;
    for (const ws of openSockets(this.ctx)) {
      const ticket = ticketOf(ws);
      if (ticket.state === 'waiting' && (!first || ticket.since < first.since)) {
        first = { ws, since: ticket.since, profile: ticket.profile };
      }
    }
    return first;
  }

  private async startMatch(
    a: { ws: WebSocket; profile: PlayerProfile },
    b: { ws: WebSocket; profile: PlayerProfile },
  ): Promise<void> {
    // Before the first await: another player can arrive while the room is being created.
    for (const { ws } of [a, b]) ws.serializeAttachment({ state: 'matched' } satisfies Ticket);

    // Player 0 throws first, so chance decides who it is.
    const swap = crypto.getRandomValues(new Uint8Array(1))[0]! % 2 === 1;
    const [left, right] = (swap ? [b, a] : [a, b]).map((p) => ({ ...p, token: createToken() }));
    const room = this.env.MATCH_ROOM.get(this.env.MATCH_ROOM.newUniqueId());
    try {
      await room.create([
        { ...left!.profile, token: left!.token },
        { ...right!.profile, token: right!.token },
      ]);
    } catch (error) {
      console.error('Could not create a match', error);
      for (const { ws } of [a, b]) close(ws, 'unavailable');
      return;
    }
    for (const { ws, token } of [left!, right!]) {
      if (ws.readyState !== WebSocket.OPEN) continue;
      send(ws, { type: 'matched', matchId: room.id.toString(), token });
      close(ws, 'done');
    }
  }
}

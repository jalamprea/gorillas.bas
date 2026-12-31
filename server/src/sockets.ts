import {
  CLOSE,
  type ClientMessage,
  MAX_MESSAGE_LENGTH,
  type MatchServerMessage,
  PING,
  PONG,
  parseClientMessage,
  type QueueServerMessage,
} from './protocol';

export function send(ws: WebSocket, message: QueueServerMessage | MatchServerMessage): void {
  ws.send(JSON.stringify(message));
}

export function close(ws: WebSocket, reason: keyof typeof CLOSE): void {
  ws.close(CLOSE[reason], reason);
}

export function openSockets(ctx: DurableObjectState): WebSocket[] {
  return ctx.getWebSockets().filter((ws) => ws.readyState === WebSocket.OPEN);
}

/** Accept a connection that does not keep the object in memory while nobody talks. */
export function acceptSocket(ctx: DurableObjectState, attachment: unknown): Response {
  const { 0: client, 1: server } = new WebSocketPair();
  ctx.acceptWebSocket(server);
  ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
  server.serializeAttachment(attachment);
  return new Response(null, { status: 101, webSocket: client });
}

/** The message, or null after closing a connection that does not follow the protocol. */
export function readMessage(ws: WebSocket, data: string | ArrayBuffer): ClientMessage | null {
  if (typeof data !== 'string') {
    close(ws, 'malformed');
    return null;
  }
  if (data.length > MAX_MESSAGE_LENGTH) {
    close(ws, 'tooLarge');
    return null;
  }
  const message = parseClientMessage(data);
  if (typeof message === 'string') {
    close(ws, message);
    return null;
  }
  return message;
}

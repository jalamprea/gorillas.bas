import type { MatchRoom } from './match-room';
import type { Matchmaker } from './matchmaker';

declare global {
  namespace Cloudflare {
    interface Env {
      MATCHMAKER: DurableObjectNamespace<Matchmaker>;
      MATCH_ROOM: DurableObjectNamespace<MatchRoom>;
    }
    interface GlobalProps {
      mainModule: typeof import('./index');
    }
  }
}

export type Env = Cloudflare.Env;

import type { CpuLevel, MatchSetup } from '../../app/types';
import type { GorillaOption } from '../profile';

export interface Player {
  readonly name: string;
  readonly gorillaId: string;
}

/** The given gorilla, or the first one if it no longer exists. */
export function knownGorilla(gorillas: readonly GorillaOption[], id: string): string {
  return gorillas.some((gorilla) => gorilla.id === id) ? id : (gorillas[0]?.id ?? id);
}

/** The next gorilla in the catalog, so rivals never look the same. */
export function rivalGorilla(gorillas: readonly GorillaOption[], id: string): string {
  const index = gorillas.findIndex((gorilla) => gorilla.id === id);
  return gorillas[(index + 1) % gorillas.length]?.id ?? id;
}

export function soloSetup(player: Player, cpu: Player, cpuLevel: CpuLevel): MatchSetup {
  return {
    mode: 'solo',
    cpuLevel,
    players: [
      { kind: 'human', name: player.name, gorillaId: player.gorillaId },
      { kind: 'cpu', name: cpu.name, gorillaId: cpu.gorillaId },
    ],
  };
}

export function localSetup(player: Player, guest: Player): MatchSetup {
  return {
    mode: 'local',
    cpuLevel: null,
    players: [
      { kind: 'human', name: player.name, gorillaId: player.gorillaId },
      { kind: 'human', name: guest.name, gorillaId: guest.gorillaId },
    ],
  };
}

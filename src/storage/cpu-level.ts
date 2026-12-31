import { signal } from '@preact/signals';
import type { CpuLevel } from '../app/types';
import { isCpuLevel } from './history';
import { readText, writeText } from './safe-storage';

const KEY = 'cpu-level';

function read(): CpuLevel {
  const saved = readText(KEY);
  return isCpuLevel(saved) ? saved : 'normal';
}

/** Last level the player chose for the computer. */
export const cpuLevel = signal<CpuLevel>(read());

export function saveCpuLevel(level: CpuLevel): void {
  cpuLevel.value = level;
  writeText(KEY, level);
}

import { isValidThrow, type Throw } from '../core';
import type { ThrowSource } from './types';

export interface HumanSource extends ThrowSource {
  /** Answer the pending request. False if nobody is waiting or the throw is not valid. */
  submit(shot: Throw): boolean;
}

export function createHumanSource(): HumanSource {
  let pending: { resolve(shot: Throw): void; cancel(): void } | null = null;

  return {
    requestThrow(_state, _player, signal) {
      pending?.cancel();
      return new Promise((resolve, reject) => {
        const settle = () => {
          pending = null;
          signal.removeEventListener('abort', cancel);
        };
        const cancel = () => {
          settle();
          reject(new DOMException('The throw was cancelled', 'AbortError'));
        };
        if (signal.aborted) return cancel();
        signal.addEventListener('abort', cancel);
        pending = {
          cancel,
          resolve(shot) {
            settle();
            resolve(shot);
          },
        };
      });
    },
    submit(shot) {
      if (!pending || !isValidThrow(shot)) return false;
      pending.resolve({ angle: shot.angle, velocity: shot.velocity });
      return true;
    },
  };
}

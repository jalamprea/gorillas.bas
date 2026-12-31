import type { MatchState, PlayerIndex, TurnResult } from '../core';

export type CameraName = 'scene' | 'active';
export type SceneEvent = 'throw' | 'sunHit' | 'buildingHit' | 'gorillaHit' | 'victory';

export interface SceneRenderer {
  /** Draw on a canvas until the returned function is called. The canvas follows its CSS size. */
  addView(canvas: HTMLCanvasElement, camera: CameraName): () => void;
  /** Show a state at rest, without animation. */
  show(state: MatchState): void;
  /**
   * Animate a throw from `before`, then the celebration if someone scored, and end
   * showing `result.state`. Resolves early, without animation, after `destroy`.
   */
  animateTurn(before: MatchState, result: TurnResult): Promise<void>;
  /** The active camera follows this player while nothing is flying. */
  setActivePlayer(player: PlayerIndex): void;
  destroy(): void;
}

export interface SceneRendererOptions {
  readonly gorillaIds: readonly [string, string];
  readonly onEvent?: (event: SceneEvent) => void;
  readonly reducedMotion?: boolean;
}

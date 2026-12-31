/** Test double that records what the Web Audio graph was asked to do. */
export interface ParamEvent {
  readonly kind: 'set' | 'linear' | 'exponential' | 'target';
  readonly value: number;
  readonly time: number;
}

export class FakeParam {
  value = 0;
  readonly events: ParamEvent[] = [];

  setValueAtTime(value: number, time: number) {
    this.events.push({ kind: 'set', value, time });
  }
  linearRampToValueAtTime(value: number, time: number) {
    this.events.push({ kind: 'linear', value, time });
  }
  exponentialRampToValueAtTime(value: number, time: number) {
    this.events.push({ kind: 'exponential', value, time });
  }
  setTargetAtTime(value: number, time: number) {
    this.events.push({ kind: 'target', value, time });
  }
}

export class FakeNode {
  readonly outputs = new Set<FakeNode>();
  readonly gain = new FakeParam();
  readonly frequency = new FakeParam();
  readonly threshold = new FakeParam();
  readonly knee = new FakeParam();
  readonly ratio = new FakeParam();
  readonly attack = new FakeParam();
  readonly release = new FakeParam();
  type = '';
  buffer: unknown = null;
  loop = false;
  onended: (() => void) | null = null;
  startedAt: number | null = null;
  stopsAt = Number.POSITIVE_INFINITY;

  constructor(readonly kind: string) {}

  connect(target: FakeNode) {
    this.outputs.add(target);
    return target;
  }
  disconnect() {
    this.outputs.clear();
  }
  start(time: number) {
    this.startedAt = time;
  }
  stop(time: number) {
    this.stopsAt = time;
  }
}

export class FakeAudioContext {
  static created: FakeAudioContext[] = [];
  /** State of new contexts. Browsers may take a moment to start them. */
  static initialState = 'running';

  state = FakeAudioContext.initialState;
  currentTime = 0;
  readonly sampleRate = 8000;
  readonly nodes: FakeNode[] = [];
  readonly destination = new FakeNode('destination');
  resumeCalls = 0;

  constructor() {
    FakeAudioContext.created.push(this);
  }

  private add(kind: string) {
    const node = new FakeNode(kind);
    this.nodes.push(node);
    return node;
  }
  createGain = () => this.add('gain');
  createOscillator = () => this.add('oscillator');
  createBufferSource = () => this.add('noise');
  createBiquadFilter = () => this.add('filter');
  createDynamicsCompressor = () => this.add('compressor');
  createBuffer(_channels: number, length: number) {
    const samples = new Float32Array(length);
    return { getChannelData: () => samples };
  }

  async resume() {
    this.resumeCalls += 1;
    this.state = 'running';
  }

  get sources() {
    return this.nodes.filter((node) => node.kind === 'oscillator' || node.kind === 'noise');
  }

  /** Move the clock and end every source whose time is over. */
  advanceTo(time: number) {
    this.currentTime = time;
    for (const source of this.sources) {
      if (source.stopsAt > time || !source.onended) continue;
      source.onended();
      source.onended = null;
    }
  }
}

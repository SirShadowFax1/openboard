export interface TimeControl {
  id: string;
  initialMs: number;
  incrementMs: number;
}

export const TIME_CONTROLS: TimeControl[] = [
  { id: '3+0', initialMs: 3 * 60_000, incrementMs: 0 },
  { id: '5+0', initialMs: 5 * 60_000, incrementMs: 0 },
  { id: '10+0', initialMs: 10 * 60_000, incrementMs: 0 },
  { id: '15+10', initialMs: 15 * 60_000, incrementMs: 10_000 },
];

export const DEFAULT_TIME_CONTROL = '10+0';

export function timeControl(id: string): TimeControl {
  return TIME_CONTROLS.find((t) => t.id === id) ?? TIME_CONTROLS.find((t) => t.id === DEFAULT_TIME_CONTROL)!;
}

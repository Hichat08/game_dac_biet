
export enum GameRule {
  DRINK_ONE = 1,
  POINT_DRINK = 2,
  LEFT_DRINK = 3,
  RIGHT_DRINK = 4,
  EVERYONE_DRINK = 5,
  DODGE = 6
}

export type Prediction = 'small' | 'big' | null;

export interface Player {
  id: string;
  name: string;
  prediction: Prediction;
  isReady: boolean;
}

export interface RollHistory {
  id: string;
  values: number[];
  total: number;
  results: { playerName: string; isWin: boolean }[];
  summary: string;
  comment: string;
  timestamp: Date;
}

export interface SerializedRollHistory {
  id: string;
  values: number[];
  total: number;
  results: { playerName: string; isWin: boolean }[];
  summary: string;
  comment: string;
  timestamp: string;
}

export interface ServerState {
  players: Player[];
  values: number[];
  isRolling: boolean;
  phase: 'BETTING' | 'RESULT';
  timer: number;
  history: SerializedRollHistory[];
  aiComment: string;
  isLoadingAi: boolean;
}

export interface RuleMetadata {
  title: string;
  description: string;
  icon: string;
  color: string;
}

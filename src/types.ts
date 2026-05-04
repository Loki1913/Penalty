export enum GameMode {
  Shooter = 'shooter',
  Keeper = 'keeper',
  None = ''
}

export enum Difficulty {
  Easy = 'easy',
  Normal = 'normal',
  Legend = 'legend',
  None = ''
}

export interface LevelConfig {
  speed: number;
  pSpeed: number;
  aiPower: number;
  hintTime: number;
  label: string;
  points: number;
}

export const LEVELS: Record<string, LevelConfig> = {
  easy: { speed: 1.2, pSpeed: 3.5, aiPower: 0.15, hintTime: 1200, label: 'FÁCIL', points: 100 },
  normal: { speed: 2.4, pSpeed: 6.0, aiPower: 0.45, hintTime: 600, label: 'NORMAL', points: 200 },
  legend: { speed: 4.5, pSpeed: 10.0, aiPower: 0.80, hintTime: 200, label: 'LEYENDA', points: 400 }
};

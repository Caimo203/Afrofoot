import { FormationName, PlayerRole } from '../types/broadcast';

export interface PitchSlot {
  index: number;
  role: PlayerRole;
  label: string;
  /** x: 0 (left) to 100 (right) on a vertical pitch where GK is at bottom (y=89) and FWD at top (y=16) */
  x: number;
  y: number;
}

export const FORMATION_LIST: FormationName[] = [
  '4-3-3',
  '4-2-3-1',
  '4-4-2',
  '3-5-2',
  '3-4-3',
  '5-3-2',
];

export const FORMATIONS: Record<FormationName, PitchSlot[]> = {
  '4-3-3': [
    { index: 0, role: 'GK', label: 'GB', x: 50, y: 89 },
    { index: 1, role: 'DEF', label: 'DG', x: 16, y: 70 },
    { index: 2, role: 'DEF', label: 'DC', x: 39, y: 73 },
    { index: 3, role: 'DEF', label: 'DC', x: 61, y: 73 },
    { index: 4, role: 'DEF', label: 'DD', x: 84, y: 70 },
    { index: 5, role: 'MID', label: 'MC', x: 26, y: 49 },
    { index: 6, role: 'MID', label: 'MD', x: 50, y: 54 },
    { index: 7, role: 'MID', label: 'MC', x: 74, y: 49 },
    { index: 8, role: 'FWD', label: 'AG', x: 18, y: 24 },
    { index: 9, role: 'FWD', label: 'BU', x: 50, y: 17 },
    { index: 10, role: 'FWD', label: 'AD', x: 82, y: 24 },
  ],
  '4-2-3-1': [
    { index: 0, role: 'GK', label: 'GB', x: 50, y: 89 },
    { index: 1, role: 'DEF', label: 'DG', x: 16, y: 72 },
    { index: 2, role: 'DEF', label: 'DC', x: 39, y: 75 },
    { index: 3, role: 'DEF', label: 'DC', x: 61, y: 75 },
    { index: 4, role: 'DEF', label: 'DD', x: 84, y: 72 },
    { index: 5, role: 'MID', label: 'MDC', x: 36, y: 56 },
    { index: 6, role: 'MID', label: 'MDC', x: 64, y: 56 },
    { index: 7, role: 'MID', label: 'MG', x: 18, y: 37 },
    { index: 8, role: 'MID', label: 'MOC', x: 50, y: 36 },
    { index: 9, role: 'MID', label: 'MD', x: 82, y: 37 },
    { index: 10, role: 'FWD', label: 'BU', x: 50, y: 16 },
  ],
  '4-4-2': [
    { index: 0, role: 'GK', label: 'GB', x: 50, y: 89 },
    { index: 1, role: 'DEF', label: 'DG', x: 16, y: 71 },
    { index: 2, role: 'DEF', label: 'DC', x: 39, y: 74 },
    { index: 3, role: 'DEF', label: 'DC', x: 61, y: 74 },
    { index: 4, role: 'DEF', label: 'DD', x: 84, y: 71 },
    { index: 5, role: 'MID', label: 'MG', x: 16, y: 47 },
    { index: 6, role: 'MID', label: 'MC', x: 39, y: 50 },
    { index: 7, role: 'MID', label: 'MC', x: 61, y: 50 },
    { index: 8, role: 'MID', label: 'MD', x: 84, y: 47 },
    { index: 9, role: 'FWD', label: 'BU', x: 36, y: 20 },
    { index: 10, role: 'FWD', label: 'BU', x: 64, y: 20 },
  ],
  '3-5-2': [
    { index: 0, role: 'GK', label: 'GB', x: 50, y: 89 },
    { index: 1, role: 'DEF', label: 'DC', x: 25, y: 73 },
    { index: 2, role: 'DEF', label: 'DC', x: 50, y: 75 },
    { index: 3, role: 'DEF', label: 'DC', x: 75, y: 73 },
    { index: 4, role: 'MID', label: 'PG', x: 14, y: 49 },
    { index: 5, role: 'MID', label: 'MC', x: 34, y: 51 },
    { index: 6, role: 'MID', label: 'MDC', x: 50, y: 57 },
    { index: 7, role: 'MID', label: 'MC', x: 66, y: 51 },
    { index: 8, role: 'MID', label: 'PD', x: 86, y: 49 },
    { index: 9, role: 'FWD', label: 'BU', x: 36, y: 20 },
    { index: 10, role: 'FWD', label: 'BU', x: 64, y: 20 },
  ],
  '3-4-3': [
    { index: 0, role: 'GK', label: 'GB', x: 50, y: 89 },
    { index: 1, role: 'DEF', label: 'DC', x: 25, y: 73 },
    { index: 2, role: 'DEF', label: 'DC', x: 50, y: 75 },
    { index: 3, role: 'DEF', label: 'DC', x: 75, y: 73 },
    { index: 4, role: 'MID', label: 'MG', x: 16, y: 49 },
    { index: 5, role: 'MID', label: 'MC', x: 39, y: 52 },
    { index: 6, role: 'MID', label: 'MC', x: 61, y: 52 },
    { index: 7, role: 'MID', label: 'MD', x: 84, y: 49 },
    { index: 8, role: 'FWD', label: 'AG', x: 20, y: 23 },
    { index: 9, role: 'FWD', label: 'BU', x: 50, y: 17 },
    { index: 10, role: 'FWD', label: 'AD', x: 80, y: 23 },
  ],
  '5-3-2': [
    { index: 0, role: 'GK', label: 'GB', x: 50, y: 89 },
    { index: 1, role: 'DEF', label: 'PG', x: 13, y: 66 },
    { index: 2, role: 'DEF', label: 'DC', x: 31, y: 74 },
    { index: 3, role: 'DEF', label: 'DC', x: 50, y: 76 },
    { index: 4, role: 'DEF', label: 'DC', x: 69, y: 74 },
    { index: 5, role: 'DEF', label: 'PD', x: 87, y: 66 },
    { index: 6, role: 'MID', label: 'MC', x: 27, y: 48 },
    { index: 7, role: 'MID', label: 'MDC', x: 50, y: 52 },
    { index: 8, role: 'MID', label: 'MC', x: 73, y: 48 },
    { index: 9, role: 'FWD', label: 'BU', x: 36, y: 21 },
    { index: 10, role: 'FWD', label: 'BU', x: 64, y: 21 },
  ],
};

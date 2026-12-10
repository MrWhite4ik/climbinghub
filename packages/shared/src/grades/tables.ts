/**
 * The grade tables: the single source of truth for every grade the app knows
 * and its internal difficulty number. Chosen on 2026-12-10, see
 * docs/DECISIONS.md. Changing a number changes rankings, top 6 lists and
 * consensus grades for everyone, so it needs a decision first.
 *
 * Difficulty numbers:
 * - Boulders and routes have separate scales; they are never compared.
 * - The finer scale of each family (Font for boulders, French for routes)
 *   gets one step of 10 per grade.
 * - A V grade that covers two Font grades sits halfway between them
 *   (V8 = 135, between 7B = 130 and 7B+ = 140).
 * - YDS 5.11a and 5.11b are both French 6c, so they share 100.
 */

export const FONT = [
  ['3', 0],
  ['4', 10],
  ['4+', 20],
  ['5', 30],
  ['5+', 40],
  ['6A', 50],
  ['6A+', 60],
  ['6B', 70],
  ['6B+', 80],
  ['6C', 90],
  ['6C+', 100],
  ['7A', 110],
  ['7A+', 120],
  ['7B', 130],
  ['7B+', 140],
  ['7C', 150],
  ['7C+', 160],
  ['8A', 170],
  ['8A+', 180],
  ['8B', 190],
  ['8B+', 200],
  ['8C', 210],
  ['8C+', 220],
  ['9A', 230],
] as const satisfies readonly (readonly [string, number])[];

export const V_SCALE = [
  ['VB', 0], // Font 3 and easier
  ['V0', 15], // Font 4 / 4+
  ['V1', 30], // Font 5
  ['V2', 40], // Font 5+
  ['V3', 55], // Font 6A / 6A+
  ['V4', 75], // Font 6B / 6B+
  ['V5', 95], // Font 6C / 6C+
  ['V6', 110], // Font 7A
  ['V7', 120], // Font 7A+
  ['V8', 135], // Font 7B / 7B+
  ['V9', 150], // Font 7C
  ['V10', 160], // Font 7C+
  ['V11', 170], // Font 8A
  ['V12', 180], // Font 8A+
  ['V13', 190], // Font 8B
  ['V14', 200], // Font 8B+
  ['V15', 210], // Font 8C
  ['V16', 220], // Font 8C+
  ['V17', 230], // Font 9A
] as const satisfies readonly (readonly [string, number])[];

export const FRENCH = [
  ['4a', 0],
  ['4b', 10],
  ['4c', 20],
  ['5a', 30],
  ['5b', 40],
  ['5c', 50],
  ['6a', 60],
  ['6a+', 70],
  ['6b', 80],
  ['6b+', 90],
  ['6c', 100],
  ['6c+', 110],
  ['7a', 120],
  ['7a+', 130],
  ['7b', 140],
  ['7b+', 150],
  ['7c', 160],
  ['7c+', 170],
  ['8a', 180],
  ['8a+', 190],
  ['8b', 200],
  ['8b+', 210],
  ['8c', 220],
  ['8c+', 230],
  ['9a', 240],
  ['9a+', 250],
  ['9b', 260],
  ['9b+', 270],
  ['9c', 280],
] as const satisfies readonly (readonly [string, number])[];

export const YDS = [
  ['5.5', 0], // 4a
  ['5.6', 10], // 4b
  ['5.7', 20], // 4c
  ['5.8', 35], // 5a / 5b
  ['5.9', 50], // 5c
  ['5.10a', 60], // 6a
  ['5.10b', 70], // 6a+
  ['5.10c', 80], // 6b
  ['5.10d', 90], // 6b+
  ['5.11a', 100], // 6c
  ['5.11b', 100], // 6c
  ['5.11c', 110], // 6c+
  ['5.11d', 120], // 7a
  ['5.12a', 130], // 7a+
  ['5.12b', 140], // 7b
  ['5.12c', 150], // 7b+
  ['5.12d', 160], // 7c
  ['5.13a', 170], // 7c+
  ['5.13b', 180], // 8a
  ['5.13c', 190], // 8a+
  ['5.13d', 200], // 8b
  ['5.14a', 210], // 8b+
  ['5.14b', 220], // 8c
  ['5.14c', 230], // 8c+
  ['5.14d', 240], // 9a
  ['5.15a', 250], // 9a+
  ['5.15b', 260], // 9b
  ['5.15c', 270], // 9b+
  ['5.15d', 280], // 9c
] as const satisfies readonly (readonly [string, number])[];

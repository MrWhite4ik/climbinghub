import { z } from 'zod';

export const BOULDER_SCALES = ['font', 'v'] as const;
export const ROUTE_SCALES = ['french', 'yds'] as const;

/** The scale every grade is shown in, per family. Grades are still stored as entered. */
export interface GradeScales {
  boulder: (typeof BOULDER_SCALES)[number];
  route: (typeof ROUTE_SCALES)[number];
}

/** A user's settings, as the API returns them. */
export interface UserSettingsDto {
  gradeScales: GradeScales;
}

export const DEFAULT_SETTINGS: Readonly<UserSettingsDto> = Object.freeze({
  gradeScales: Object.freeze({ boulder: 'font', route: 'french' }),
});

/** Changing settings: any subset; what is left out stays as it is. */
export const updateSettingsSchema = z.object({
  gradeScales: z
    .object({
      boulder: z.enum(BOULDER_SCALES, 'Boulders are shown in Font or V.').optional(),
      route: z.enum(ROUTE_SCALES, 'Routes are shown in French or YDS.').optional(),
    })
    .optional(),
});
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;

/** The settings after a change, as a new object. */
export function applySettingsChange(current: UserSettingsDto, change: UpdateSettingsInput): UserSettingsDto {
  return {
    gradeScales: {
      boulder: change.gradeScales?.boulder ?? current.gradeScales.boulder,
      route: change.gradeScales?.route ?? current.gradeScales.route,
    },
  };
}

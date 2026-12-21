import { z } from 'zod';

export const providerProfileSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Name is required').max(120),
    categorySlug: z.string().min(1, 'Category is required'),
    area: z.string().min(1, 'Area is required'),
    whatsapp: z.string().max(32).optional(),
    experience: z.string().max(160).optional(),
    description: z.string().max(1200).optional(),
    providerType: z.enum(['individual', 'business']),
    engagementTypes: z.array(z.enum(['temporary', 'permanent'])).min(1, 'Select at least one work type'),
    locationScope: z.enum(['addis_ababa', 'outside_addis']).default('addis_ababa'),
    regionSlug: z.string().nullable().optional(),
    cityName: z.string().max(80).nullable().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.locationScope === 'outside_addis' && !value.regionSlug) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Region is required',
        path: ['regionSlug'],
      });
    }
  });

export type ProviderProfileFormValues = z.infer<typeof providerProfileSchema>;

export const defaultProviderProfile = (): ProviderProfileFormValues => ({
  fullName: '',
  categorySlug: '',
  area: '',
  whatsapp: '',
  experience: '',
  description: '',
  providerType: 'individual',
  engagementTypes: ['temporary', 'permanent'],
  locationScope: 'addis_ababa',
  regionSlug: null,
  cityName: null,
});

export function providerProfileToApiPatch(value: ProviderProfileFormValues) {
  const outside = value.locationScope === 'outside_addis';
  return {
    fullName: value.fullName.trim(),
    categorySlug: value.categorySlug,
    area: outside ? value.cityName?.trim() || value.area.trim() : value.area.trim(),
    whatsappNumber: value.whatsapp?.trim() || undefined,
    experience: value.experience?.trim() || undefined,
    description: value.description?.trim() || undefined,
    providerType: value.providerType,
    engagementTypes: value.engagementTypes,
    locationScope: value.locationScope,
    regionSlug: outside ? value.regionSlug || null : null,
    cityName: outside ? value.cityName?.trim() || null : null,
  };
}

/** Completeness hints for the provider profile (cover, past work, location). */
export function providerCompletenessGaps(input: {
  photoUrl?: string | null;
  hasPastWork?: boolean;
  locationScope?: 'addis_ababa' | 'outside_addis' | null;
  area?: string | null;
  regionSlug?: string | null;
  experience?: string | null;
  bio?: string | null;
}): ('photo' | 'pastWork' | 'location' | 'experience' | 'bio')[] {
  const gaps: ('photo' | 'pastWork' | 'location' | 'experience' | 'bio')[] = [];
  if (!input.photoUrl) gaps.push('photo');
  if (!input.hasPastWork) gaps.push('pastWork');
  const outside = input.locationScope === 'outside_addis';
  if (outside ? !input.regionSlug : !input.area) gaps.push('location');
  if (!input.experience?.trim()) gaps.push('experience');
  if (!input.bio?.trim()) gaps.push('bio');
  return gaps;
}

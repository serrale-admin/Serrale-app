import {
  defaultProviderProfile,
  providerCompletenessGaps,
  providerProfileSchema,
  providerProfileToApiPatch,
} from '../provider-profile';

describe('providerProfileSchema + completeness', () => {
  it('requires a region for Outside Addis profiles', () => {
    const parsed = providerProfileSchema.safeParse({
      ...defaultProviderProfile(),
      fullName: 'Abebe',
      categorySlug: 'plumbers',
      area: 'Outside Addis Ababa',
      locationScope: 'outside_addis',
      regionSlug: null,
    });
    expect(parsed.success).toBe(false);
  });

  it('maps Outside location fields onto the API patch', () => {
    const patch = providerProfileToApiPatch({
      ...defaultProviderProfile(),
      fullName: 'Abebe',
      categorySlug: 'plumbers',
      area: 'Oromia',
      locationScope: 'outside_addis',
      regionSlug: 'oromia',
      cityName: 'Adama',
      engagementTypes: ['temporary'],
    });
    expect(patch).toMatchObject({
      locationScope: 'outside_addis',
      regionSlug: 'oromia',
      cityName: 'Adama',
      area: 'Adama',
    });
  });

  it('surfaces photo, past work, and location completeness gaps', () => {
    expect(
      providerCompletenessGaps({
        photoUrl: null,
        hasPastWork: false,
        locationScope: 'addis_ababa',
        area: '',
      }),
    ).toEqual(expect.arrayContaining(['photo', 'pastWork', 'location']));
  });
});

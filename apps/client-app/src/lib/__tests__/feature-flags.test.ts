import { parseFeatureFlag } from '../feature-flags';

describe('parseFeatureFlag', () => {
  it.each([
    ['exact true', 'true', true],
    ['TRUE', 'TRUE', true],
    ['padded', '  true  ', true],
    ['false', 'false', false],
    ['unset', undefined, false],
    ['empty', '', false],
    ['1', '1', false],
    ['yes', 'yes', false],
  ])('%s => %s', (_label, value, expected) => {
    expect(parseFeatureFlag(value)).toBe(expected);
  });
});

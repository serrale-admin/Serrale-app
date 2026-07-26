import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { categoryImage } from '../category-images';

const DIGITAL_ASSETS: Record<string, string> = {
  'web-developers': 'extended/web-developer.webp',
  'digital-marketing': 'extended/digital-marketing.webp',
  'graphic-designers': 'extended/graphic-designer.webp',
};

function resolveAsset(relativePath: string): string {
  return path.join(__dirname, '../../../assets/categories', relativePath);
}

describe('category-images', () => {
  it('maps Digital & Creative slugs to dedicated bundled assets', () => {
    const source = readFileSync(path.join(__dirname, '../category-images.ts'), 'utf8');

    for (const [slug, assetPath] of Object.entries(DIGITAL_ASSETS)) {
      expect(source).toContain(`'${slug}': require('../../assets/categories/${assetPath}')`);
      expect(existsSync(resolveAsset(assetPath))).toBe(true);
    }
  });

  it('returns dedicated Digital & Creative images (not the home-repair fallback)', () => {
    const fallback = categoryImage('home-repair');
    for (const slug of Object.keys(DIGITAL_ASSETS)) {
      expect(categoryImage(slug)).not.toBe(fallback);
    }
  });
});

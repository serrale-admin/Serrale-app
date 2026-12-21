import { validateWorkCaption, WORK_CAPTION_MAX, WORK_GALLERY_MAX } from '../provider-image-upload';
import { pendingUpload } from '../pending-upload';

describe('provider image upload helpers', () => {
  it('caps gallery size at 12 and captions at 160', () => {
    expect(WORK_GALLERY_MAX).toBe(12);
    expect(WORK_CAPTION_MAX).toBe(160);
  });

  it('validates captions without persisting anything', () => {
    expect(validateWorkCaption('  hello  ')).toBe('hello');
    expect(validateWorkCaption('')).toBeNull();
    expect(validateWorkCaption('x'.repeat(200))?.length).toBe(160);
  });
});

describe('pendingUpload (in-memory session resume)', () => {
  afterEach(() => {
    pendingUpload.clear();
  });

  it('stores and clears cover/work upload intents without AsyncStorage', () => {
    pendingUpload.set({
      kind: 'cover_photo',
      imageBase64: 'data:image/jpeg;base64,abc',
      contentType: 'image/jpeg',
    });
    expect(pendingUpload.peek()?.kind).toBe('cover_photo');
    const taken = pendingUpload.take();
    expect(taken?.imageBase64).toContain('base64');
    expect(pendingUpload.peek()).toBeNull();
  });
});

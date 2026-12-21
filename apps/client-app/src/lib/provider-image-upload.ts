import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

/** Matches Basic web `WORK_PHOTO_MAX_BYTES` (join + account). */
export const WORK_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const WORK_PHOTO_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const WORK_GALLERY_MAX = 12;
export const WORK_CAPTION_MAX = 160;

export type WorkPhotoValidationError =
  | 'UNSUPPORTED_IMAGE_TYPE'
  | 'IMAGE_TOO_LARGE'
  | 'PERMISSION_DENIED'
  | 'CANCELLED'
  | 'READ_FAILED';

export interface PreparedWorkPhoto {
  /** Data-URL base64 payload expected by POST /providers/me/photo and work-images. */
  imageBase64: string;
  contentType: 'image/jpeg' | 'image/png' | 'image/webp';
  byteLength: number;
}

function normalizeContentType(raw: string | null | undefined): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  const value = (raw || '').toLowerCase().split(';')[0].trim();
  if (value === 'image/jpg' || value === 'image/jpeg') return 'image/jpeg';
  if (value === 'image/png') return 'image/png';
  if (value === 'image/webp') return 'image/webp';
  return null;
}

/** Strip EXIF orientation by re-encoding; never reads or stores GPS metadata. */
async function compressAsset(uri: string, contentType: 'image/jpeg' | 'image/png' | 'image/webp'): Promise<PreparedWorkPhoto> {
  const format =
    contentType === 'image/png'
      ? ImageManipulator.SaveFormat.PNG
      : contentType === 'image/webp' && Platform.OS !== 'web'
        ? ImageManipulator.SaveFormat.WEBP
        : ImageManipulator.SaveFormat.JPEG;

  const result = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: 1600 } }],
    {
      compress: 0.72,
      format,
      base64: true,
    },
  );

  if (!result.base64) {
    throw new Error('READ_FAILED');
  }

  const outType: PreparedWorkPhoto['contentType'] =
    format === ImageManipulator.SaveFormat.PNG
      ? 'image/png'
      : format === ImageManipulator.SaveFormat.WEBP
        ? 'image/webp'
        : 'image/jpeg';

  const imageBase64 = `data:${outType};base64,${result.base64}`;
  // Approximate decoded size from base64 payload (ignore data-URL prefix).
  const byteLength = Math.floor((result.base64.length * 3) / 4);
  if (byteLength > WORK_PHOTO_MAX_BYTES) {
    throw new Error('IMAGE_TOO_LARGE');
  }
  return { imageBase64, contentType: outType, byteLength };
}

async function ensureMediaPermission(source: 'library' | 'camera'): Promise<boolean> {
  if (source === 'camera') {
    const current = await ImagePicker.getCameraPermissionsAsync();
    if (current.granted) return true;
    const asked = await ImagePicker.requestCameraPermissionsAsync();
    return asked.granted;
  }
  const current = await ImagePicker.getMediaLibraryPermissionsAsync();
  if (current.granted || current.accessPrivileges === 'limited') return true;
  const asked = await ImagePicker.requestMediaLibraryPermissionsAsync();
  return asked.granted || asked.accessPrivileges === 'limited';
}

/**
 * Pick one image from library or camera, compress it, and return a data-URL
 * payload for the Basic photo endpoints. Images stay in memory only — never
 * written to AsyncStorage.
 */
export async function pickAndPrepareWorkPhoto(
  source: 'library' | 'camera' = 'library',
): Promise<{ ok: true; photo: PreparedWorkPhoto } | { ok: false; error: WorkPhotoValidationError }> {
  try {
    const permitted = await ensureMediaPermission(source);
    if (!permitted) return { ok: false, error: 'PERMISSION_DENIED' };

    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            quality: 0.85,
            exif: false,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            quality: 0.85,
            exif: false,
            allowsMultipleSelection: false,
          });

    if (result.canceled || !result.assets?.[0]) {
      return { ok: false, error: 'CANCELLED' };
    }

    const asset = result.assets[0];
    const contentType = normalizeContentType(asset.mimeType) || 'image/jpeg';
    if (!WORK_PHOTO_MIME.has(contentType)) {
      return { ok: false, error: 'UNSUPPORTED_IMAGE_TYPE' };
    }
    if (typeof asset.fileSize === 'number' && asset.fileSize > WORK_PHOTO_MAX_BYTES) {
      return { ok: false, error: 'IMAGE_TOO_LARGE' };
    }

    const photo = await compressAsset(asset.uri, contentType);
    return { ok: true, photo };
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message === 'IMAGE_TOO_LARGE') return { ok: false, error: 'IMAGE_TOO_LARGE' };
    if (message === 'UNSUPPORTED_IMAGE_TYPE') return { ok: false, error: 'UNSUPPORTED_IMAGE_TYPE' };
    return { ok: false, error: 'READ_FAILED' };
  }
}

export function validateWorkCaption(caption: string | null | undefined): string | null {
  const trimmed = (caption || '').trim();
  if (!trimmed) return null;
  return trimmed.slice(0, WORK_CAPTION_MAX);
}

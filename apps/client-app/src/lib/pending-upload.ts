/**
 * In-memory only. Never persist image bytes or contact data to AsyncStorage.
 * Used so an expired provider session can re-OTP and resume the intended upload.
 */

export type PendingUploadKind = 'cover_photo' | 'work_image';

export interface PendingUploadIntent {
  kind: PendingUploadKind;
  /** Data-URL base64 — kept only in process memory. */
  imageBase64: string;
  contentType: string;
  caption?: string | null;
  createdAt: number;
}

let pending: PendingUploadIntent | null = null;

export const pendingUpload = {
  set(intent: Omit<PendingUploadIntent, 'createdAt'>): void {
    pending = { ...intent, createdAt: Date.now() };
  },
  take(): PendingUploadIntent | null {
    const current = pending;
    pending = null;
    return current;
  },
  peek(): PendingUploadIntent | null {
    return pending;
  },
  clear(): void {
    pending = null;
  },
};

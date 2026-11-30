import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { saveProviderBookmark, unsaveProviderBookmark } from '../api';
import { useLabels } from '../lib/labels';
import { useAppStore } from '../store/appStore';
import { useContactStore } from '../store/contactStore';
import type { Provider } from '../types';

/** Shared provider interactions: open, save (auth-gated), call, WhatsApp. */
export function useProviderActions() {
  const router = useRouter();
  const labels = useLabels();
  const loggedIn = useAppStore((s) => s.loggedIn);
  const patchSaved = useAppStore((s) => s.patchSaved);
  const isSaved = useAppStore((s) => s.isSaved);
  const showToast = useAppStore((s) => s.showToast);
  const openRequest = useContactStore((s) => s.openRequest);

  const open = useCallback((id: string) => router.push(`/provider/${id}`), [router]);

  const save = useCallback(
    (id: string) => {
      if (!loggedIn) {
        router.replace({
          pathname: '/auth/login',
          params: {
            next: `/provider/${id}`,
            reason: labels.auth.reasonBookmark,
          },
        });
        return;
      }
      const wasSaved = isSaved(id);
      const nextSaved = !wasSaved;
      patchSaved(id, nextSaved);
      void (async () => {
        try {
          if (nextSaved) await saveProviderBookmark(id);
          else await unsaveProviderBookmark(id);
          showToast(
            nextSaved ? labels.bookmarks.savedToast : labels.bookmarks.removedToast,
            'ph-bookmark-simple',
          );
        } catch {
          patchSaved(id, wasSaved);
          showToast(labels.common.refreshFailed, 'ph-warning-circle');
        }
      })();
    },
    [loggedIn, isSaved, patchSaved, showToast, router, labels],
  );

  const requestContact = useCallback((p: Provider) => openRequest(p), [openRequest]);
  /** @deprecated Prefer requestContact — public Call removed under contact privacy. */
  const call = requestContact;
  /** @deprecated Prefer requestContact — public WhatsApp removed under contact privacy. */
  const whatsapp = requestContact;

  return { open, save, call, whatsapp, requestContact };
}

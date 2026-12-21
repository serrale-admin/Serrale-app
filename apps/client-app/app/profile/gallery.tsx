import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as api from '../../src/api';
import Button from '../../src/components/Button';
import ScreenHeader from '../../src/components/ScreenHeader';
import type { ApiWorkImage } from '../../src/api/serrale/types';
import { presentError } from '../../src/lib/error-presentation';
import { HttpError } from '../../src/lib/http';
import { Icon } from '../../src/lib/icons';
import { useLabels } from '../../src/lib/labels';
import { pendingUpload } from '../../src/lib/pending-upload';
import {
  WORK_CAPTION_MAX,
  WORK_GALLERY_MAX,
  pickAndPrepareWorkPhoto,
  validateWorkCaption,
} from '../../src/lib/provider-image-upload';
import { generateRequestId } from '../../src/lib/request-policy';
import { isReviewAuthSession } from '../../src/lib/review-session';
import { colors, fonts, layout, radius, shadowCard } from '../../src/lib/theme';
import { useAppStore } from '../../src/store/appStore';

function statusLabel(status: string | null | undefined, g: ReturnType<typeof useLabels>['gallery']): string {
  if (status === 'pending') return g.statusPending;
  if (status === 'rejected') return g.statusRejected;
  if (status === 'removed') return g.statusRemoved;
  return g.statusApproved;
}

function statusColor(status: string | null | undefined): string {
  if (status === 'pending') return colors.goldText;
  if (status === 'rejected' || status === 'removed') return '#B42318';
  return colors.success;
}

function imageUrl(row: ApiWorkImage): string {
  return (row.url || row.image_url || '').trim();
}

export default function ProviderGalleryScreen() {
  const router = useRouter();
  const labels = useLabels();
  const g = labels.gallery;
  const showToast = useAppStore((s) => s.showToast);
  const am = useAppStore((s) => s.lang) === 'am';
  const activeSession = useAppStore((s) => s.activeSession);
  const providerProfile = useAppStore((s) => s.providerProfile);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [reviewLocked, setReviewLocked] = useState(false);
  const [images, setImages] = useState<ApiWorkImage[]>([]);
  const [captionDrafts, setCaptionDrafts] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const locked = await isReviewAuthSession();
      setReviewLocked(locked);
      const rows = await api.fetchMyWorkImages();
      setImages(rows);
      const drafts: Record<string, string> = {};
      for (const row of rows) drafts[row.id] = row.caption || '';
      setCaptionDrafts(drafts);
    } catch (e) {
      showToast(presentError(e, labels).message, 'ph-warning-circle');
    } finally {
      setLoading(false);
    }
  }, [labels, showToast]);

  useEffect(() => {
    if (activeSession !== 'provider' || !providerProfile) {
      router.replace({ pathname: '/auth/provider-login', params: { next: '/profile/gallery' } });
      return;
    }
    load();
  }, [activeSession, providerProfile, router, load]);

  useEffect(() => {
    const resume = async () => {
      const pending = pendingUpload.take();
      if (!pending || pending.kind !== 'work_image' || reviewLocked) return;
      setBusy(true);
      try {
        await api.uploadWorkImage({
          imageBase64: pending.imageBase64,
          contentType: pending.contentType,
          caption: pending.caption,
          idempotencyKey: `work-resume:${generateRequestId()}`,
        });
        showToast(labels.profile.saved, 'ph-check-circle');
        await load();
      } catch (e) {
        showToast(presentError(e, labels).message, 'ph-warning-circle');
      } finally {
        setBusy(false);
      }
    };
    if (!loading) void resume();
  }, [loading, reviewLocked, labels, showToast, load]);

  const onSessionExpired = (photo: { imageBase64: string; contentType: string; caption?: string | null }) => {
    pendingUpload.set({
      kind: 'work_image',
      imageBase64: photo.imageBase64,
      contentType: photo.contentType,
      caption: photo.caption,
    });
    showToast(g.sessionExpired, 'ph-warning-circle');
    router.replace({ pathname: '/auth/provider-login', params: { next: '/profile/gallery' } });
  };

  const onAdd = async () => {
    if (reviewLocked) {
      showToast(g.reviewLocked, 'ph-lock');
      return;
    }
    if (images.length >= WORK_GALLERY_MAX) {
      showToast(g.maxReached, 'ph-warning-circle');
      return;
    }
    const picked = await pickAndPrepareWorkPhoto('library');
    if (!picked.ok) {
      if (picked.error === 'CANCELLED') return;
      if (picked.error === 'PERMISSION_DENIED') showToast(g.permissionDenied, 'ph-warning-circle');
      else if (picked.error === 'UNSUPPORTED_IMAGE_TYPE') showToast(g.unsupportedType, 'ph-warning-circle');
      else if (picked.error === 'IMAGE_TOO_LARGE') showToast(g.imageTooLarge, 'ph-warning-circle');
      else showToast(g.uploadFailed, 'ph-warning-circle');
      return;
    }
    setBusy(true);
    try {
      await api.uploadWorkImage({
        imageBase64: picked.photo.imageBase64,
        contentType: picked.photo.contentType,
        idempotencyKey: `work:${generateRequestId()}`,
      });
      showToast(labels.profile.saved, 'ph-check-circle');
      await load();
    } catch (e) {
      if (e instanceof HttpError && (e.status === 401 || e.status === 403)) {
        onSessionExpired({
          imageBase64: picked.photo.imageBase64,
          contentType: picked.photo.contentType,
        });
        return;
      }
      showToast(presentError(e, labels).message || g.uploadFailed, 'ph-warning-circle');
    } finally {
      setBusy(false);
    }
  };

  const onSaveCaption = async (id: string) => {
    if (reviewLocked) return;
    const caption = validateWorkCaption(captionDrafts[id]);
    setBusy(true);
    try {
      await api.updateWorkImage(id, { caption });
      showToast(labels.profile.saved, 'ph-check-circle');
      await load();
    } catch (e) {
      showToast(presentError(e, labels).message, 'ph-warning-circle');
    } finally {
      setBusy(false);
    }
  };

  const onDelete = (id: string) => {
    if (reviewLocked) return;
    Alert.alert(g.title, g.deleteConfirm, [
      { text: labels.common.cancel, style: 'cancel' },
      {
        text: am ? 'አስወግድ' : 'Remove',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await api.deleteWorkImage(id);
            await load();
          } catch (e) {
            showToast(presentError(e, labels).message, 'ph-warning-circle');
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  };

  const onMove = async (id: string, direction: -1 | 1) => {
    if (reviewLocked) return;
    const index = images.findIndex((row) => row.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= images.length) return;
    const ordered = images.map((row) => row.id);
    const [item] = ordered.splice(index, 1);
    ordered.splice(target, 0, item);
    setBusy(true);
    try {
      const next = await api.reorderWorkImages(ordered);
      setImages(next.length ? next : images);
      if (!next.length) await load();
    } catch (e) {
      showToast(presentError(e, labels).message, 'ph-warning-circle');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader title={g.title} onBack={() => router.back()} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.panel}>
            <Text style={styles.sub}>{g.workOnlyHint}</Text>
            <Text style={styles.reorder}>{g.reorderHint}</Text>
            {reviewLocked ? (
              <View style={styles.lock}>
                <Icon name="ph-lock" size={16} color={colors.goldText} weight="fill" />
                <Text style={styles.lockText}>{g.reviewLocked}</Text>
              </View>
            ) : null}
            {loading ? (
              <ActivityIndicator color={colors.green800} style={{ marginVertical: 24 }} />
            ) : images.length === 0 ? (
              <Text style={styles.empty}>{g.empty}</Text>
            ) : (
              images.map((row, index) => {
                const url = imageUrl(row);
                return (
                  <View key={row.id} style={styles.card}>
                    {url ? <Image source={{ uri: url }} style={styles.thumb} /> : <View style={[styles.thumb, styles.thumbEmpty]} />}
                    <View style={styles.cardBody}>
                      <View style={styles.statusRow}>
                        <Text style={[styles.status, { color: statusColor(row.status) }]}>
                          {statusLabel(row.status, g)}
                        </Text>
                        {row.rejection_reason ? (
                          <Text style={styles.reason} numberOfLines={2}>
                            {row.rejection_reason}
                          </Text>
                        ) : null}
                      </View>
                      <TextInput
                        style={styles.caption}
                        value={captionDrafts[row.id] || ''}
                        onChangeText={(text) =>
                          setCaptionDrafts((current) => ({ ...current, [row.id]: text.slice(0, WORK_CAPTION_MAX) }))
                        }
                        placeholder={g.captionPlaceholder}
                        placeholderTextColor={colors.muted}
                        editable={!busy && !reviewLocked}
                        maxLength={WORK_CAPTION_MAX}
                      />
                      <View style={styles.actions}>
                        <Pressable onPress={() => onMove(row.id, -1)} disabled={busy || reviewLocked || index === 0}>
                          <Icon name="ph-arrow-up" size={18} color={colors.green800} />
                        </Pressable>
                        <Pressable
                          onPress={() => onMove(row.id, 1)}
                          disabled={busy || reviewLocked || index === images.length - 1}
                        >
                          <Icon name="ph-arrow-down" size={18} color={colors.green800} />
                        </Pressable>
                        <Pressable onPress={() => onSaveCaption(row.id)} disabled={busy || reviewLocked}>
                          <Text style={styles.actionText}>{labels.clientProfile.save}</Text>
                        </Pressable>
                        <Pressable onPress={() => onDelete(row.id)} disabled={busy || reviewLocked}>
                          <Text style={[styles.actionText, styles.danger]}>{am ? 'አስወግድ' : 'Remove'}</Text>
                        </Pressable>
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        </ScrollView>
        <View style={styles.footer}>
          <Button
            label={busy ? labels.common.loading : g.addPastWork}
            variant="gold"
            fullWidth
            loading={busy}
            disabled={busy || reviewLocked || images.length >= WORK_GALLERY_MAX}
            onPress={onAdd}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  scroll: { paddingHorizontal: layout.gutter, paddingBottom: layout.sectionGap },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radius.xxl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginTop: 8,
    gap: 12,
    ...shadowCard,
    shadowOpacity: 0.06,
  },
  sub: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.muted },
  reorder: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  empty: { fontFamily: fonts.medium, fontSize: 13, color: colors.muted, paddingVertical: 20 },
  card: {
    flexDirection: 'row',
    gap: 12,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: radius.lg,
    padding: 10,
    backgroundColor: colors.ivory,
  },
  thumb: { width: 72, height: 72, borderRadius: radius.md, backgroundColor: colors.surface },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  cardBody: { flex: 1, gap: 6 },
  statusRow: { gap: 2 },
  status: { fontFamily: fonts.semibold, fontSize: 12 },
  reason: { fontFamily: fonts.regular, fontSize: 11, color: '#B42318' },
  caption: {
    minHeight: 40,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: radius.md,
    paddingHorizontal: 10,
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 2 },
  actionText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.green800 },
  danger: { color: '#B42318' },
  footer: { paddingHorizontal: layout.gutter, paddingBottom: Platform.OS === 'ios' ? 24 : 16, paddingTop: 10 },
  lock: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    backgroundColor: colors.goldSoft,
    borderRadius: radius.lg,
    padding: 12,
  },
  lockText: { flex: 1, fontFamily: fonts.medium, fontSize: 12.5, color: colors.goldText },
});

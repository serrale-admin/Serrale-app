import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as api from '../../src/api';
import type { ApiCustomerProfile, ApiProviderAccount } from '../../src/api/serrale/types';
import BasicProfileForm from '../../src/components/BasicProfileForm';
import Button from '../../src/components/Button';
import ProviderProfileForm from '../../src/components/ProviderProfileForm';
import ScreenHeader from '../../src/components/ScreenHeader';
import { useUpdateCustomerProfile, useUpdateProviderProfile } from '../../src/hooks/queries';
import { presentError } from '../../src/lib/error-presentation';
import { HttpError } from '../../src/lib/http';
import { useLabels } from '../../src/lib/labels';
import { pendingUpload } from '../../src/lib/pending-upload';
import { displayEthiopianPhone } from '../../src/lib/phone';
import { pickAndPrepareWorkPhoto } from '../../src/lib/provider-image-upload';
import { isReviewAuthSession } from '../../src/lib/review-session';
import { syncCustomerProfile, syncProviderProfile } from '../../src/lib/session-manager';
import { colors, fonts, layout, radius, shadowCard } from '../../src/lib/theme';
import {
  basicProfileSchema,
  basicProfileToApiPayload,
  defaultBasicProfile,
  type BasicProfileForm as BasicProfileValues,
} from '../../src/schemas/basic-profile';
import {
  defaultProviderProfile,
  providerProfileSchema,
  providerProfileToApiPatch,
  type ProviderProfileFormValues,
} from '../../src/schemas/provider-profile';
import { useAppStore } from '../../src/store/appStore';
import { OUTSIDE_ADDIS, regionByName, regionBySlug } from '../../src/data/mock';

function customerToForm(customer: ApiCustomerProfile): BasicProfileValues {
  return {
    display_name: customer.display_name || '',
    area_slug: customer.area_slug || '',
  };
}

function providerToForm(provider: ApiProviderAccount): ProviderProfileFormValues {
  const scope =
    provider.location_scope === 'outside_addis' || regionBySlug(provider.region_slug) || regionByName(provider.area || '')
      ? 'outside_addis'
      : 'addis_ababa';
  const region = regionBySlug(provider.region_slug) || regionByName(provider.area || '');
  return {
    fullName: provider.full_name || '',
    categorySlug: provider.category_slug || '',
    area: scope === 'outside_addis' ? region?.name || provider.area || OUTSIDE_ADDIS : provider.area || '',
    whatsapp: provider.whatsapp || '',
    experience: provider.experience || '',
    description: provider.bio || '',
    providerType: provider.provider_type || 'individual',
    engagementTypes: provider.engagement_types || ['temporary', 'permanent'],
    locationScope: scope,
    regionSlug: scope === 'outside_addis' ? region?.slug || provider.region_slug || null : null,
    cityName: scope === 'outside_addis' ? provider.city_name || null : null,
  };
}

export default function ProfileEditScreen() {
  const router = useRouter();
  const labels = useLabels();
  const p = labels.profile;
  const g = labels.gallery;
  const am = useAppStore((s) => s.lang) === 'am';
  const loggedIn = useAppStore((s) => s.loggedIn);
  const activeSession = useAppStore((s) => s.activeSession);
  const providerProfile = useAppStore((s) => s.providerProfile);
  const isProvider = activeSession === 'provider' && !!providerProfile;
  const showToast = useAppStore((s) => s.showToast);
  const phone = useAppStore((s) => s.user?.phone) || providerProfile?.phone || '';

  const customerMutation = useUpdateCustomerProfile();
  const providerMutation = useUpdateProviderProfile();

  const [loading, setLoading] = useState(true);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [reviewLocked, setReviewLocked] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [hasPastWork, setHasPastWork] = useState(false);
  const [workImageCount, setWorkImageCount] = useState(0);
  const [customerForm, setCustomerForm] = useState(defaultBasicProfile());
  const [providerForm, setProviderForm] = useState(defaultProviderProfile());

  const loadProvider = useCallback(async () => {
    const [provider, workImages, locked] = await Promise.all([
      api.fetchProviderMe(),
      api.fetchMyWorkImages().catch(() => []),
      isReviewAuthSession(),
    ]);
    setProviderForm(providerToForm(provider));
    setPhotoUrl(provider.photo_url || null);
    setHasPastWork(provider.has_past_work === true || workImages.some((row) => row.status === 'approved'));
    setWorkImageCount(workImages.length);
    setReviewLocked(locked);
  }, []);

  useEffect(() => {
    if (!loggedIn && !isProvider) {
      router.replace({ pathname: '/auth/login', params: { next: '/profile/edit' } });
      return;
    }

    const load = async () => {
      setLoading(true);
      try {
        if (isProvider) {
          await loadProvider();
        } else {
          const customer = await api.fetchCustomerMe();
          setCustomerForm(customerToForm(customer));
          setReviewLocked(await isReviewAuthSession());
        }
      } catch {
        showToast(labels.errors.unknownMessage, 'ph-warning-circle');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [loggedIn, isProvider, router, showToast, labels.errors.unknownMessage, loadProvider]);

  useEffect(() => {
    if (!isProvider || loading || reviewLocked) return;
    const resume = async () => {
      const pending = pendingUpload.take();
      if (!pending || pending.kind !== 'cover_photo') return;
      setPhotoBusy(true);
      try {
        const provider = await api.uploadProviderPhoto(pending.imageBase64, pending.contentType);
        setPhotoUrl(provider.photo_url || null);
        await syncProviderProfile();
        showToast(p.saved, 'ph-check-circle');
      } catch (e) {
        showToast(presentError(e, labels).message, 'ph-warning-circle');
      } finally {
        setPhotoBusy(false);
      }
    };
    void resume();
  }, [isProvider, loading, reviewLocked, labels, showToast, p.saved]);

  const phoneDisplay = phone ? displayEthiopianPhone(phone) : '';
  const saving = customerMutation.isPending || providerMutation.isPending || photoBusy;

  const onSessionExpired = (photo: { imageBase64: string; contentType: string }) => {
    pendingUpload.set({
      kind: 'cover_photo',
      imageBase64: photo.imageBase64,
      contentType: photo.contentType,
    });
    showToast(g.sessionExpired, 'ph-warning-circle');
    router.replace({ pathname: '/auth/provider-login', params: { next: '/profile/edit' } });
  };

  const uploadCover = async (source: 'library' | 'camera') => {
    if (reviewLocked) {
      showToast(g.reviewLocked, 'ph-lock');
      return;
    }
    const picked = await pickAndPrepareWorkPhoto(source);
    if (!picked.ok) {
      if (picked.error === 'CANCELLED') return;
      if (picked.error === 'PERMISSION_DENIED') showToast(g.permissionDenied, 'ph-warning-circle');
      else if (picked.error === 'UNSUPPORTED_IMAGE_TYPE') showToast(g.unsupportedType, 'ph-warning-circle');
      else if (picked.error === 'IMAGE_TOO_LARGE') showToast(g.imageTooLarge, 'ph-warning-circle');
      else showToast(g.uploadFailed, 'ph-warning-circle');
      return;
    }
    setPhotoBusy(true);
    try {
      const provider = await api.uploadProviderPhoto(picked.photo.imageBase64, picked.photo.contentType);
      setPhotoUrl(provider.photo_url || null);
      await syncProviderProfile();
      showToast(p.saved, 'ph-check-circle');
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
      setPhotoBusy(false);
    }
  };

  const removeCover = async () => {
    if (reviewLocked) return;
    setPhotoBusy(true);
    try {
      const provider = await api.deleteProviderPhoto();
      setPhotoUrl(provider.photo_url || null);
      await syncProviderProfile();
      showToast(p.saved, 'ph-check-circle');
    } catch (e) {
      showToast(presentError(e, labels).message, 'ph-warning-circle');
    } finally {
      setPhotoBusy(false);
    }
  };

  const onManagePhoto = () => {
    if (reviewLocked) {
      showToast(g.reviewLocked, 'ph-lock');
      return;
    }
    const buttons: {
      text: string;
      style?: 'cancel' | 'destructive' | 'default';
      onPress?: () => void;
    }[] = [
      { text: am ? 'ከጋለሪ' : 'Photo library', onPress: () => void uploadCover('library') },
      { text: am ? 'ካሜራ' : 'Camera', onPress: () => void uploadCover('camera') },
    ];
    if (photoUrl) {
      buttons.push({ text: g.removeCover, style: 'destructive', onPress: () => void removeCover() });
    }
    buttons.push({ text: labels.common.cancel, style: 'cancel' });
    Alert.alert(g.photosSection, g.workOnlyHint, buttons);
  };

  const onSave = () => {
    if (reviewLocked) {
      showToast(g.reviewLocked, 'ph-lock');
      return;
    }
    if (isProvider) {
      const parsed = providerProfileSchema.safeParse(providerForm);
      if (!parsed.success) {
        showToast(labels.clientProfile.incomplete, 'ph-warning-circle');
        return;
      }
      providerMutation.mutate(providerProfileToApiPatch(parsed.data), {
        onSuccess: async () => {
          await syncProviderProfile();
          showToast(p.saved, 'ph-check-circle');
          router.back();
        },
        onError: (e) => showToast(presentError(e, labels).message, 'ph-warning-circle'),
      });
      return;
    }

    const parsed = basicProfileSchema.safeParse(customerForm);
    if (!parsed.success) {
      showToast(labels.clientProfile.incomplete, 'ph-warning-circle');
      return;
    }
    customerMutation.mutate(basicProfileToApiPayload(parsed.data), {
      onSuccess: async (customer) => {
        await syncCustomerProfile(customer);
        showToast(p.saved, 'ph-check-circle');
        router.back();
      },
      onError: (e) => showToast(presentError(e, labels).message, 'ph-warning-circle'),
    });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader title={p.editTitle} onBack={() => router.back()} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.panel}>
            <Text style={styles.sub}>{isProvider ? p.editSubtitleProvider : p.editSubtitleCustomer}</Text>
            {loading ? (
              <ActivityIndicator color={colors.green800} style={{ marginVertical: 24 }} />
            ) : isProvider ? (
              <ProviderProfileForm
                value={providerForm}
                phoneDisplay={phoneDisplay}
                photoUrl={photoUrl}
                hasPastWork={hasPastWork}
                workImageCount={workImageCount}
                onChange={(patch) => setProviderForm((current) => ({ ...current, ...patch }))}
                onManagePhoto={onManagePhoto}
                disabled={saving}
                reviewLocked={reviewLocked}
              />
            ) : (
              <BasicProfileForm
                value={customerForm}
                phoneDisplay={phoneDisplay}
                onChange={(patch) => setCustomerForm((current) => ({ ...current, ...patch }))}
                disabled={saving || reviewLocked}
              />
            )}
          </View>
        </ScrollView>
        <View style={styles.footer}>
          <Button
            label={saving ? labels.clientProfile.saving : labels.clientProfile.save}
            variant="gold"
            fullWidth
            loading={saving}
            disabled={saving || reviewLocked}
            onPress={onSave}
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
    ...shadowCard,
    shadowOpacity: 0.06,
  },
  sub: { marginBottom: 14, fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.muted },
  footer: { paddingHorizontal: layout.gutter, paddingBottom: Platform.OS === 'ios' ? 24 : 16, paddingTop: 10 },
});

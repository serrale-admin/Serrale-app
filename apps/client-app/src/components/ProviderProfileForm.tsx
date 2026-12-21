import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { CATS, JOIN_AREAS, OUTSIDE_ADDIS, regionByName, regionBySlug } from '../data/mock';
import { areaLabel, categoryLabel } from '../lib/directory-display';
import { Icon } from '../lib/icons';
import { useLabels } from '../lib/labels';
import { providerCompletenessGaps } from '../schemas/provider-profile';
import { colors, fonts, radius } from '../lib/theme';
import type { ProviderProfileFormValues } from '../schemas/provider-profile';
import { useAppStore } from '../store/appStore';
import CategorySheet from './CategorySheet';
import Chip from './Chip';
import { EthiopianPhoneField, FieldLabel, FormTextArea, SelectField, TextField } from './Field';
import LocationSheet from './LocationSheet';

interface Props {
  value: ProviderProfileFormValues;
  phoneDisplay: string;
  photoUrl?: string | null;
  hasPastWork?: boolean;
  workImageCount?: number;
  onChange(patch: Partial<ProviderProfileFormValues>): void;
  onManagePhoto?(): void;
  disabled?: boolean;
  /** Play-review sessions cannot edit listing fields. */
  reviewLocked?: boolean;
}

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

export default function ProviderProfileForm({
  value,
  phoneDisplay,
  photoUrl,
  hasPastWork,
  workImageCount = 0,
  onChange,
  onManagePhoto,
  disabled,
  reviewLocked,
}: Props) {
  const router = useRouter();
  const labels = useLabels();
  const t = labels.providerJoin;
  const p = labels.profile;
  const g = labels.gallery;
  const am = useAppStore((s) => s.lang) === 'am';
  const [showCategory, setShowCategory] = useState(false);
  const [showArea, setShowArea] = useState(false);
  const locked = disabled || reviewLocked;

  const category = CATS.find((c) => c.id === value.categorySlug);
  const categoryText = category ? categoryLabel(category, am) : '';
  const region = regionBySlug(value.regionSlug) || regionByName(value.area);
  const areaDisplay =
    value.locationScope === 'outside_addis'
      ? [areaLabel(OUTSIDE_ADDIS, am), region ? (am ? region.am : region.name) : null, value.cityName]
          .filter(Boolean)
          .join(' · ')
      : value.area
        ? areaLabel(value.area, am)
        : '';

  const gaps = providerCompletenessGaps({
    photoUrl,
    hasPastWork,
    locationScope: value.locationScope,
    area: value.area,
    regionSlug: value.regionSlug,
    experience: value.experience,
    bio: value.description,
  });

  return (
    <View style={styles.stack}>
      {reviewLocked ? (
        <View style={styles.lockBanner}>
          <Icon name="ph-lock" size={16} color={colors.goldText} weight="fill" />
          <Text style={styles.lockText}>{g.reviewLocked}</Text>
        </View>
      ) : null}

      {gaps.length > 0 ? (
        <View style={styles.completeCard}>
          <Text style={styles.completeTitle}>{p.completeProfileTitle}</Text>
          <Text style={styles.completeBody}>
            {am
              ? 'ፎቶ፣ ያለፉ ስራዎች እና ትክክለኛ ቦታ መገለጫዎን ያጠናቅቃሉ።'
              : 'A cover photo, past work, and accurate location help customers trust your listing.'}
          </Text>
          <View style={styles.gapList}>
            {gaps.includes('photo') ? <Text style={styles.gapItem}>• {g.addCoverPhoto}</Text> : null}
            {gaps.includes('pastWork') ? <Text style={styles.gapItem}>• {g.addPastWork}</Text> : null}
            {gaps.includes('location') ? (
              <Text style={styles.gapItem}>
                • {am ? 'አዲስ አበባ ወይም ከአዲስ አበባ ውጭ ቦታ' : 'Addis Ababa or Outside Addis location'}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}

      <SectionCard title={g.photosSection}>
        <View style={styles.photoRow}>
          {photoUrl ? (
            <Image source={{ uri: photoUrl }} style={styles.cover} />
          ) : (
            <View style={[styles.cover, styles.coverEmpty]}>
              <Icon name="ph-camera" size={22} color={colors.muted} />
            </View>
          )}
          <View style={styles.photoActions}>
            <Pressable
              style={styles.linkBtn}
              disabled={locked}
              onPress={() => onManagePhoto?.()}
            >
              <Text style={styles.linkBtnText}>{photoUrl ? g.changeCover : g.addCoverPhoto}</Text>
            </Pressable>
            <Pressable
              style={styles.linkBtn}
              disabled={locked}
              onPress={() => router.push('/profile/gallery')}
            >
              <Text style={styles.linkBtnText}>
                {g.manageGallery}
                {workImageCount > 0 ? ` (${workImageCount}/12)` : ''}
              </Text>
            </Pressable>
            <Text style={styles.photoHint}>{g.workOnlyHint}</Text>
          </View>
        </View>
      </SectionCard>

      <SectionCard title={t.sectionContact}>
        <FieldLabel compact>{t.fullName}</FieldLabel>
        <TextField value={value.fullName} onChangeText={(fullName) => onChange({ fullName })} editable={!locked} />
        <FieldLabel compact>{t.phone}</FieldLabel>
        <TextField value={phoneDisplay} editable={false} />
        <EthiopianPhoneField
          label={t.whatsapp}
          optional
          compact
          value={value.whatsapp || ''}
          onChangeText={(whatsapp) => onChange({ whatsapp })}
          editable={!locked}
        />

        <FieldLabel compact>{t.providerType}</FieldLabel>
        <View style={styles.typeRow}>
          <Pressable
            style={[styles.typeBtn, value.providerType === 'individual' && styles.typeBtnActive]}
            onPress={() => !locked && onChange({ providerType: 'individual' })}
          >
            <Text style={[styles.typeBtnText, value.providerType === 'individual' && styles.typeBtnTextActive]}>
              {t.providerTypeIndividual}
            </Text>
          </Pressable>
          <Pressable
            style={[styles.typeBtn, value.providerType === 'business' && styles.typeBtnActive]}
            onPress={() => !locked && onChange({ providerType: 'business' })}
          >
            <Text style={[styles.typeBtnText, value.providerType === 'business' && styles.typeBtnTextActive]}>
              {t.providerTypeBusiness}
            </Text>
          </Pressable>
        </View>
      </SectionCard>

      <SectionCard title={t.sectionService}>
        <FieldLabel compact>{t.serviceCategory}</FieldLabel>
        <SelectField
          value={categoryText}
          placeholder={t.selectCategory}
          onPress={() => !locked && setShowCategory(true)}
        />

        <FieldLabel compact>{t.engagementLabel}</FieldLabel>
        <View style={styles.chipWrap}>
          <Chip
            label={t.engagement.temporary}
            active={value.engagementTypes.includes('temporary')}
            height={32}
            onPress={() => {
              if (locked) return;
              const next = value.engagementTypes.includes('temporary')
                ? value.engagementTypes.filter((item) => item !== 'temporary')
                : [...value.engagementTypes, 'temporary' as const];
              onChange({ engagementTypes: next });
            }}
          />
          <Chip
            label={t.engagement.permanent}
            active={value.engagementTypes.includes('permanent')}
            height={32}
            onPress={() => {
              if (locked) return;
              const next = value.engagementTypes.includes('permanent')
                ? value.engagementTypes.filter((item) => item !== 'permanent')
                : [...value.engagementTypes, 'permanent' as const];
              onChange({ engagementTypes: next });
            }}
          />
        </View>
        <Text style={styles.engagementHint}>{t.engagementHint}</Text>

        <FieldLabel compact>{t.area}</FieldLabel>
        <SelectField
          value={areaDisplay}
          placeholder={t.selectArea}
          onPress={() => !locked && setShowArea(true)}
        />
        <FieldLabel compact optional>
          {t.experience}
        </FieldLabel>
        <TextField
          value={value.experience || ''}
          onChangeText={(experience) => onChange({ experience })}
          placeholder={t.experienceExample}
          editable={!locked}
        />
        <FormTextArea
          label={p.listingBio}
          optional
          compact
          value={value.description || ''}
          onChangeText={(description) => onChange({ description })}
          editable={!locked}
        />
      </SectionCard>

      <Text style={styles.hint}>{p.phoneLocked}</Text>

      <CategorySheet
        visible={showCategory}
        onClose={() => setShowCategory(false)}
        value={value.categorySlug}
        onSelect={(categorySlug) => onChange({ categorySlug })}
      />
      <LocationSheet
        visible={showArea}
        onClose={() => setShowArea(false)}
        value={value.locationScope === 'outside_addis' ? value.area || OUTSIDE_ADDIS : value.area}
        areas={JOIN_AREAS}
        regionSlug={value.regionSlug}
        cityName={value.cityName}
        onSelect={() => {}}
        onSelectLocation={(selection) =>
          onChange({
            area: selection.area,
            locationScope: selection.locationScope,
            regionSlug: selection.regionSlug ?? null,
            cityName: selection.cityName ?? null,
          })
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  section: {
    backgroundColor: colors.ivory,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    padding: 14,
  },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.green900, marginBottom: 10 },
  sectionBody: { gap: 8 },
  hint: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.muted, paddingHorizontal: 2 },
  typeRow: { flexDirection: 'row', gap: 8 },
  typeBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  typeBtnActive: { borderColor: colors.green800, backgroundColor: colors.soft },
  typeBtnText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.green800, textAlign: 'center' },
  typeBtnTextActive: { color: colors.green900 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  engagementHint: { fontFamily: fonts.regular, fontSize: 11, color: colors.muted },
  photoRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  cover: { width: 84, height: 84, borderRadius: radius.lg, backgroundColor: colors.surface },
  coverEmpty: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.borderSoft },
  photoActions: { flex: 1, gap: 6 },
  linkBtn: { minHeight: 36, justifyContent: 'center' },
  linkBtnText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.green800 },
  photoHint: { fontFamily: fonts.regular, fontSize: 11, color: colors.muted, lineHeight: 15 },
  completeCard: {
    backgroundColor: colors.soft,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    padding: 14,
    gap: 6,
  },
  completeTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.green900 },
  completeBody: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18, color: colors.muted },
  gapList: { gap: 2, marginTop: 2 },
  gapItem: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.green800 },
  lockBanner: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    backgroundColor: colors.goldSoft,
    borderRadius: radius.lg,
    padding: 12,
  },
  lockText: { flex: 1, fontFamily: fonts.medium, fontSize: 12.5, color: colors.goldText, lineHeight: 17 },
});

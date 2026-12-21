import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  AREAS,
  BROWSE_AREAS,
  ETHIOPIA_REGIONS,
  OUTSIDE_ADDIS,
  regionByName,
  regionBySlug,
} from '../data/mock';
import { areaLabel } from '../lib/directory-display';
import { Icon } from '../lib/icons';
import { useLabels } from '../lib/labels';
import { colors, fonts, radius } from '../lib/theme';
import { useAppStore } from '../store/appStore';
import BottomSheet from './BottomSheet';

export interface LocationSelection {
  /** Stored area label: Addis neighbourhood, Outside sentinel, or region name. */
  area: string;
  locationScope: 'addis_ababa' | 'outside_addis';
  regionSlug?: string | null;
  cityName?: string | null;
}

interface Props {
  visible: boolean;
  onClose(): void;
  value: string;
  /** Preferred: structured selection. Legacy string callback still supported via areas. */
  onSelect(area: string): void;
  onSelectLocation?(selection: LocationSelection): void;
  /** Override the default canonical area list (e.g. provider join omits city-wide). */
  areas?: string[];
  title?: string;
  regionSlug?: string | null;
  cityName?: string | null;
  /** When true, Outside Addis opens the regional + optional city step. */
  enableOutsideAddis?: boolean;
}

/**
 * Area picker bottom sheet (global location, filters, join/profile).
 * Addis neighbourhoods first; Outside Addis Ababa last, opening regions.
 */
export default function LocationSheet({
  visible,
  onClose,
  value,
  onSelect,
  onSelectLocation,
  areas = BROWSE_AREAS,
  title,
  regionSlug,
  cityName,
  enableOutsideAddis = true,
}: Props) {
  const labels = useLabels();
  const am = useAppStore((s) => s.lang) === 'am';
  const sheetTitle = title ?? labels.location.title;
  const [step, setStep] = useState<'root' | 'regions'>('root');
  const [draftCity, setDraftCity] = useState(cityName || '');
  const [draftRegionSlug, setDraftRegionSlug] = useState(regionSlug || '');

  useEffect(() => {
    if (!visible) {
      setStep('root');
      return;
    }
    setDraftCity(cityName || '');
    setDraftRegionSlug(regionSlug || regionByName(value)?.slug || '');
    if (value === OUTSIDE_ADDIS || regionByName(value) || regionBySlug(regionSlug)) {
      setStep('regions');
    } else {
      setStep('root');
    }
  }, [visible, value, regionSlug, cityName]);

  const emit = (selection: LocationSelection) => {
    onSelectLocation?.(selection);
    onSelect(selection.area);
    onClose();
  };

  const list = enableOutsideAddis
    ? areas.includes(OUTSIDE_ADDIS)
      ? areas
      : [...areas.filter((a) => a !== OUTSIDE_ADDIS), OUTSIDE_ADDIS]
    : areas.filter((a) => a !== OUTSIDE_ADDIS);

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          {step === 'regions' ? (
            <Pressable
              style={styles.back}
              onPress={() => setStep('root')}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={labels.common.back}
            >
              <Icon name="ph-arrow-left" size={16} color={colors.muted} weight="bold" />
            </Pressable>
          ) : null}
          <Text style={styles.title}>
            {step === 'regions'
              ? am
                ? 'ከአዲስ አበባ ውጭ'
                : OUTSIDE_ADDIS
              : sheetTitle}
          </Text>
        </View>
        <Pressable style={styles.close} onPress={onClose} hitSlop={8}>
          <Icon name="ph-x" size={15} color={colors.muted} weight="bold" />
        </Pressable>
      </View>

      {step === 'root' ? (
        <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
          {list.map((a) => {
            const active =
              a === value ||
              (a === OUTSIDE_ADDIS && (value === OUTSIDE_ADDIS || !!regionByName(value) || !!regionSlug));
            const cityWide = a === AREAS[0];
            const outside = a === OUTSIDE_ADDIS;
            return (
              <Pressable
                key={a}
                style={[styles.row, active && styles.rowActive]}
                onPress={() => {
                  if (outside && enableOutsideAddis) {
                    setStep('regions');
                    return;
                  }
                  emit({
                    area: a,
                    locationScope: 'addis_ababa',
                    regionSlug: null,
                    cityName: null,
                  });
                }}
              >
                <Icon
                  name={cityWide ? 'ph-buildings' : outside ? 'ph-globe-hemisphere-east' : 'ph-map-pin'}
                  size={18}
                  color={cityWide || outside ? colors.goldText : colors.success}
                  weight={cityWide || outside ? 'fill' : 'regular'}
                />
                <Text style={[styles.label, active && styles.labelActive]}>{areaLabel(a, am)}</Text>
                {outside ? <Icon name="ph-caret-right" size={16} color={colors.muted} /> : null}
                {active && !outside ? <Icon name="ph-check-circle" size={21} color={colors.success} weight="fill" /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      ) : (
        <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
          <Text style={styles.hint}>
            {am ? 'ክልል ይምረጡ። ከተማ/ከተማ መንደር አማራጭ ነው።' : 'Choose a region. City or town is optional.'}
          </Text>
          {ETHIOPIA_REGIONS.map((region) => {
            const active = draftRegionSlug === region.slug || value === region.name;
            return (
              <Pressable
                key={region.slug}
                style={[styles.row, active && styles.rowActive]}
                onPress={() => setDraftRegionSlug(region.slug)}
              >
                <Icon name="ph-map-pin" size={18} color={colors.success} />
                <Text style={[styles.label, active && styles.labelActive]}>
                  {am ? region.am : region.name}
                </Text>
                {active ? <Icon name="ph-check-circle" size={21} color={colors.success} weight="fill" /> : null}
              </Pressable>
            );
          })}
          <Text style={styles.cityLabel}>{am ? 'ከተማ / መንደር (አማራጭ)' : 'City / town (optional)'}</Text>
          <TextInput
            style={styles.cityInput}
            value={draftCity}
            onChangeText={setDraftCity}
            placeholder={am ? 'ለምሳሌ፡ ባሕር ዳር' : 'Example: Bahir Dar'}
            placeholderTextColor={colors.muted}
            maxLength={80}
            autoCorrect={false}
          />
          <Pressable
            style={[styles.applyBtn, !draftRegionSlug && styles.applyBtnDisabled]}
            disabled={!draftRegionSlug}
            onPress={() => {
              const region = regionBySlug(draftRegionSlug);
              if (!region) return;
              emit({
                area: region.name,
                locationScope: 'outside_addis',
                regionSlug: region.slug,
                cityName: draftCity.trim() || null,
              });
            }}
          >
            <Text style={styles.applyText}>{am ? 'ተግብር' : 'Apply'}</Text>
          </Pressable>
        </ScrollView>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingTop: 6, paddingBottom: 12 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  title: { fontSize: 17, fontFamily: fonts.bold, color: colors.text, flexShrink: 1 },
  back: { width: 32, height: 32, borderRadius: 999, backgroundColor: '#F3F0E6', alignItems: 'center', justifyContent: 'center' },
  close: { width: 32, height: 32, borderRadius: 999, backgroundColor: '#F3F0E6', alignItems: 'center', justifyContent: 'center' },
  list: { paddingHorizontal: 14, paddingBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 13, paddingHorizontal: 12, borderRadius: radius.lg, marginBottom: 3 },
  rowActive: { backgroundColor: colors.soft },
  label: { flex: 1, fontSize: 14.5, fontFamily: fonts.medium, color: colors.text },
  labelActive: { fontFamily: fonts.bold },
  hint: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.muted, marginBottom: 10, paddingHorizontal: 4 },
  cityLabel: { marginTop: 12, marginBottom: 6, fontFamily: fonts.semibold, fontSize: 12.5, color: colors.green900, paddingHorizontal: 4 },
  cityInput: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.text,
    backgroundColor: colors.surface,
    marginBottom: 12,
  },
  applyBtn: {
    minHeight: 44,
    borderRadius: radius.md,
    backgroundColor: colors.green800,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnDisabled: { opacity: 0.45 },
  applyText: { fontFamily: fonts.bold, fontSize: 14, color: '#fff' },
});

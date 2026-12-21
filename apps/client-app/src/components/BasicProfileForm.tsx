import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  ETHIOPIA_REGIONS,
  JOIN_AREAS,
  OUTSIDE_ADDIS,
  SERVICE_LOCATIONS,
  locationDisplayName,
  regionBySlug,
} from '../data/mock';
import { useLabels } from '../lib/labels';
import type { BasicProfileForm as BasicProfileValues } from '../schemas/basic-profile';
import { colors, fonts, radius } from '../lib/theme';
import { useAppStore } from '../store/appStore';
import { FieldLabel, SelectField, TextField } from './Field';
import LocationSheet from './LocationSheet';

interface Props {
  value: BasicProfileValues;
  phoneDisplay: string;
  onChange(patch: Partial<BasicProfileValues>): void;
  disabled?: boolean;
}

function slugToSelection(areaSlug: string): {
  area: string;
  regionSlug?: string | null;
  cityName?: string | null;
} {
  const addis = SERVICE_LOCATIONS.find((entry) => entry.slug === areaSlug);
  if (addis) return { area: addis.name };
  const region = regionBySlug(areaSlug) || ETHIOPIA_REGIONS.find((entry) => entry.slug === areaSlug);
  if (region) return { area: region.name, regionSlug: region.slug };
  return { area: areaSlug || '' };
}

function selectionToSlug(selection: {
  area: string;
  locationScope: 'addis_ababa' | 'outside_addis';
  regionSlug?: string | null;
}): string {
  if (selection.locationScope === 'outside_addis') {
    return selection.regionSlug || regionBySlug(selection.regionSlug)?.slug || '';
  }
  return SERVICE_LOCATIONS.find((entry) => entry.name === selection.area)?.slug || '';
}

export default function BasicProfileForm({ value, phoneDisplay, onChange, disabled }: Props) {
  const labels = useLabels();
  const t = labels.clientProfile;
  const am = useAppStore((s) => s.lang) === 'am';
  const [showArea, setShowArea] = useState(false);
  const selection = slugToSelection(value.area_slug);
  const region = regionBySlug(selection.regionSlug);
  const outside = !!region;
  const areaDisplay = outside
    ? [locationDisplayName(OUTSIDE_ADDIS, am), am ? region!.am : region!.name].join(' · ')
    : selection.area
      ? locationDisplayName(selection.area, am)
      : '';

  return (
    <View style={styles.stack}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t.basicSectionYou}</Text>
        <FieldLabel compact>{t.fullName}</FieldLabel>
        <TextField
          value={value.display_name}
          onChangeText={(display_name) => onChange({ display_name })}
          placeholder={t.fullNamePlaceholder}
          editable={!disabled}
        />
        <FieldLabel compact>{t.phone}</FieldLabel>
        <TextField value={phoneDisplay} editable={false} />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t.basicSectionArea}</Text>
        <Text style={styles.sectionHint}>{t.basicAreaHint}</Text>
        <SelectField
          value={areaDisplay}
          placeholder={t.selectArea}
          onPress={() => !disabled && setShowArea(true)}
        />
      </View>

      <LocationSheet
        visible={showArea}
        onClose={() => setShowArea(false)}
        value={outside ? selection.area || OUTSIDE_ADDIS : selection.area}
        areas={JOIN_AREAS}
        regionSlug={selection.regionSlug}
        onSelect={() => {}}
        onSelectLocation={(next) => {
          const area_slug = selectionToSlug(next);
          if (area_slug) onChange({ area_slug });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  section: {
    backgroundColor: colors.ivory,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    padding: 14,
    gap: 8,
  },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.green900, marginBottom: 2 },
  sectionHint: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: colors.muted, marginBottom: 4 },
});

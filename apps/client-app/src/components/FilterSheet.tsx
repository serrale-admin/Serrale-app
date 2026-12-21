import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { AREA_ALL, AREAS, BROWSE_AREAS, OUTSIDE_ADDIS, regionByName } from '../data/mock';
import { areaLabel } from '../lib/directory-display';
import { useProviders } from '../hooks/queries';
import { fill, useLabels } from '../lib/labels';
import { colors, fonts, radius } from '../lib/theme';
import { useAppStore } from '../store/appStore';
import type { ProviderQuery } from '../types';
import BottomSheet from './BottomSheet';
import Button from './Button';
import Chip from './Chip';
import LocationSheet from './LocationSheet';

interface Props {
  visible: boolean;
  onClose(): void;
  onApply(): void;
  /** Category/search context the filters are layered onto for the live count. */
  baseQuery?: ProviderQuery;
}

/** Selectable Addis areas (city-wide sentinel excluded) + Outside entry. */
const AREA_OPTIONS = [...AREAS.filter((a) => a !== AREA_ALL), OUTSIDE_ADDIS];

const ENGAGEMENT_OPTIONS = ['temporary', 'permanent'] as const;

/**
 * Filter bottom sheet. Only surfaces dimensions the backend can actually filter
 * by — today that is Location (`?area=`, single value) and, since
 * provider_type/engagement_types shipped, Engagement (`?engagement=`, single
 * value). Rating/availability/price/experience controls were removed because
 * the live API has no such columns or params (contract matrix M-3/M-4); showing
 * them implied filtering that never happened.
 */
export default function FilterSheet({ visible, onClose, onApply, baseQuery }: Props) {
  const { height } = useWindowDimensions();
  const labels = useLabels();
  const am = useAppStore((s) => s.lang) === 'am';
  const filters = useAppStore((s) => s.filters);
  const locationScope = useAppStore((s) => s.locationScope);
  const regionSlug = useAppStore((s) => s.regionSlug);
  const cityName = useAppStore((s) => s.cityName);
  const setLocation = useAppStore((s) => s.setLocation);
  const selectAreaFilter = useAppStore((s) => s.selectAreaFilter);
  const selectEngagementFilter = useAppStore((s) => s.selectEngagementFilter);
  const resetFilters = useAppStore((s) => s.resetFilters);
  const [showOutside, setShowOutside] = useState(false);
  const liveCount = useProviders({
    ...(baseQuery || {}),
    filters,
    locationScope,
    regionSlug: regionSlug || undefined,
    cityName: cityName || undefined,
  });
  const engagementLabel: Record<(typeof ENGAGEMENT_OPTIONS)[number], string> = {
    temporary: labels.filter.engagementTemporary,
    permanent: labels.filter.engagementPermanent,
  };

  const count = liveCount.data?.total ?? liveCount.data?.items.length ?? 0;
  const activeArea = filters.areas[0];
  const outsideActive =
    locationScope === 'outside_addis' ||
    activeArea === OUTSIDE_ADDIS ||
    !!regionByName(activeArea || '');

  return (
    <BottomSheet visible={visible} onClose={onClose} showHandle={false} contentStyle={{ maxHeight: height * 0.86, backgroundColor: colors.bg }}>
      <View style={styles.header}>
        <View style={styles.handleRow}>
          <View style={styles.handle} />
        </View>
        <View style={styles.headerRow}>
          <Text style={styles.title}>{labels.common.filters}</Text>
          <Pressable onPress={resetFilters} hitSlop={8}>
            <Text style={styles.reset}>{labels.common.reset}</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={{ marginBottom: 20 }}>
          <Text style={styles.secTitle}>{labels.filter.location}</Text>
          <Text style={styles.secHint}>{labels.filter.locationHint}</Text>
          <View style={styles.chips}>
            {AREA_OPTIONS.map((o) => (
              <Chip
                key={o}
                label={areaLabel(o, am)}
                active={o === OUTSIDE_ADDIS ? outsideActive : activeArea === o && !outsideActive}
                height={36}
                onPress={() => {
                  if (o === OUTSIDE_ADDIS) {
                    setShowOutside(true);
                    return;
                  }
                  setLocation({
                    area: o,
                    locationScope: 'addis_ababa',
                    regionSlug: null,
                    cityName: null,
                  });
                  selectAreaFilter(o);
                }}
              />
            ))}
          </View>
        </View>

        <View style={{ marginBottom: 20 }}>
          <Text style={styles.secTitle}>{labels.filter.engagement}</Text>
          <View style={styles.chips}>
            <Chip
              label={labels.filter.engagementAll}
              active={!filters.engagement}
              height={36}
              onPress={() => selectEngagementFilter('')}
            />
            {ENGAGEMENT_OPTIONS.map((o) => (
              <Chip
                key={o}
                label={engagementLabel[o]}
                active={filters.engagement === o}
                height={36}
                onPress={() => selectEngagementFilter(o)}
              />
            ))}
          </View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Button label={labels.common.clear} variant="secondary" onPress={resetFilters} style={styles.clear} />
        <Button label={liveCount.isLoading ? labels.common.loading : fill(labels.filter.showCount, { count })} onPress={onApply} style={styles.apply} />
      </View>
      <LocationSheet
        visible={showOutside}
        onClose={() => setShowOutside(false)}
        value={outsideActive ? activeArea || OUTSIDE_ADDIS : OUTSIDE_ADDIS}
        areas={BROWSE_AREAS}
        regionSlug={regionSlug}
        cityName={cityName}
        onSelect={() => {}}
        onSelectLocation={(selection) => {
          setLocation(selection);
          selectAreaFilter(selection.area);
          setShowOutside(false);
        }}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: colors.surface, borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl },
  handleRow: { alignItems: 'center', paddingTop: 10, paddingBottom: 4 },
  handle: { width: 38, height: 4, borderRadius: 999, backgroundColor: 'rgba(6,71,52,0.16)' },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingBottom: 14, paddingTop: 6 },
  title: { fontSize: 18, fontFamily: fonts.bold, color: colors.text },
  reset: { fontSize: 13.5, fontFamily: fonts.bold, color: colors.success },
  scroll: { padding: 18, paddingTop: 16 },
  secTitle: { fontSize: 13, fontFamily: fonts.bold, color: colors.text, marginBottom: 4 },
  secHint: { fontSize: 12, fontFamily: fonts.regular, color: colors.muted, marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 22,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: 'rgba(6,71,52,0.09)',
  },
  clear: { paddingHorizontal: 20 },
  apply: { flex: 1 },
});

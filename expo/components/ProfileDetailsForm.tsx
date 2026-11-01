import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Modal, FlatList, Platform, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import * as Haptics from 'expo-haptics';
import { Cake, Check, ChevronRight, Globe2, Search, X, AtSign } from 'lucide-react-native';
import PressableScale from '@/components/motion/PressableScale';
import { pastel, pinkTheme } from '@/constants/colors';
import { type, radius, elevation } from '@/constants/design';
import { COUNTRIES, GENDERS, RELATIONSHIP_STATUSES, countryName } from '@/constants/profile-options';
import { ageOn, fromDateString, MIN_AGE, toDateString } from '@/lib/profile-details';
import type { Gender, RelationshipStatus } from '@/types';

export type ProfileFormValues = {
  /** Only edited in onboarding; undefined hides the field. */
  username?: string;
  birthDate: string | null;
  country: string | null;
  gender: Gender | null;
  relationshipStatus: RelationshipStatus | null;
  showRelationshipStatus: boolean;
};

/** The first problem to show, or null when the form can be saved. */
export function validateProfileForm(values: ProfileFormValues): string | null {
  if (values.username !== undefined && !values.username.trim()) return 'Choose a username.';
  if (!values.birthDate) return 'Add your date of birth.';
  if (ageOn(fromDateString(values.birthDate)) < MIN_AGE) return `Canoodle is only for adults ${MIN_AGE} and over.`;
  if (!values.country) return 'Choose your country.';
  return null;
}

// Where the date wheel starts before anything is picked.
const DEFAULT_PICKER_DATE = new Date(new Date().getFullYear() - 25, 0, 1);

function formatBirthDate(value: string): string {
  return fromDateString(value).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}

/**
 * Date of birth, country, gender and relationship status - shared by the
 * onboarding profile step and Settings > Profile Details. Controlled: the
 * screen owns the values and saves them.
 */
export default function ProfileDetailsForm({
  values,
  onChange,
}: {
  values: ProfileFormValues;
  onChange: (values: ProfileFormValues) => void;
}) {
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const set = <K extends keyof ProfileFormValues>(key: K, value: ProfileFormValues[K]) => onChange({ ...values, [key]: value });

  const onDateChange = (event: DateTimePickerEvent, date?: Date) => {
    // Android shows a dialog that closes itself; iOS stays inline.
    if (Platform.OS !== 'ios') setShowDatePicker(false);
    if (event.type === 'set' && date) set('birthDate', toDateString(date));
  };

  return (
    <View style={styles.container}>
      <Text style={styles.sectionLabel}>About You</Text>
      <View style={styles.card}>
        {values.username !== undefined && (
          <View style={styles.row}>
            <View style={[styles.rowIcon, { backgroundColor: pastel.blush.bg }]}>
              <AtSign color={pastel.blush.fg} size={16} strokeWidth={2.3} />
            </View>
            <TextInput
              style={styles.usernameInput}
              placeholder="Username"
              placeholderTextColor={pinkTheme.textTertiary}
              value={values.username}
              onChangeText={(text) => set('username', text)}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={30}
              accessibilityLabel="Username"
              testID="profile-username"
            />
          </View>
        )}

        <TouchableOpacity
          style={[styles.row, values.username !== undefined && styles.rowDivider]}
          onPress={() => {
            Haptics.selectionAsync();
            setShowDatePicker(!showDatePicker);
          }}
          accessibilityRole="button"
          accessibilityLabel={`Date of birth${values.birthDate ? `, ${formatBirthDate(values.birthDate)}` : ''}`}
          testID="profile-birth-date"
        >
          <View style={[styles.rowIcon, { backgroundColor: pastel.peach.bg }]}>
            <Cake color={pastel.peach.fg} size={16} strokeWidth={2.3} />
          </View>
          <Text style={styles.rowLabel}>Date of Birth</Text>
          <Text style={[styles.rowValue, !values.birthDate && styles.rowPlaceholder]}>
            {values.birthDate ? formatBirthDate(values.birthDate) : 'Add'}
          </Text>
        </TouchableOpacity>
        {showDatePicker && (
          <DateTimePicker
            value={values.birthDate ? fromDateString(values.birthDate) : DEFAULT_PICKER_DATE}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            maximumDate={new Date()}
            minimumDate={new Date(1900, 0, 1)}
            onChange={onDateChange}
            themeVariant="light"
            accentColor={pinkTheme.primary}
            style={styles.datePicker}
          />
        )}

        <TouchableOpacity
          style={[styles.row, styles.rowDivider]}
          onPress={() => {
            Haptics.selectionAsync();
            setShowCountryPicker(true);
          }}
          accessibilityRole="button"
          accessibilityLabel={`Country${values.country ? `, ${countryName(values.country)}` : ''}`}
          testID="profile-country"
        >
          <View style={[styles.rowIcon, { backgroundColor: pastel.sky.bg }]}>
            <Globe2 color={pastel.sky.fg} size={16} strokeWidth={2.3} />
          </View>
          <Text style={styles.rowLabel}>Country</Text>
          <Text style={[styles.rowValue, !values.country && styles.rowPlaceholder]} numberOfLines={1}>
            {countryName(values.country) ?? 'Choose'}
          </Text>
          <ChevronRight color={pinkTheme.textTertiary} size={18} />
        </TouchableOpacity>

        <View style={[styles.chipsBlock, styles.rowDivider]}>
          <View style={styles.chipsHeader}>
            <Text style={styles.rowLabel}>Gender</Text>
            <Text style={styles.optional}>Optional</Text>
          </View>
          <ChipGroup
            options={GENDERS.map((g) => ({ id: g.id, label: g.label }))}
            selected={values.gender}
            onSelect={(id) => set('gender', id as Gender | null)}
          />
        </View>
      </View>
      <Text style={styles.footnote}>Only you can see these. They&apos;re never shown on your profile.</Text>

      <Text style={styles.sectionLabel}>Relationship Status</Text>
      <View style={styles.card}>
        <View style={styles.chipsBlock}>
          <ChipGroup
            options={RELATIONSHIP_STATUSES.map((s) => ({ id: s.id, label: `${s.emoji} ${s.label}` }))}
            selected={values.relationshipStatus}
            onSelect={(id) => set('relationshipStatus', id as RelationshipStatus | null)}
          />
        </View>
        <View style={[styles.row, styles.rowDivider]}>
          <Text style={styles.rowLabel}>Show on My Profile</Text>
          <Switch
            value={values.showRelationshipStatus}
            onValueChange={(value) => {
              Haptics.selectionAsync();
              set('showRelationshipStatus', value);
            }}
            trackColor={{ true: pinkTheme.primary }}
            accessibilityLabel="Show relationship status on my profile"
          />
        </View>
      </View>
      <Text style={styles.footnote}>Optional. You can hide it any time in Settings.</Text>

      <CountryPicker
        visible={showCountryPicker}
        selected={values.country}
        onClose={() => setShowCountryPicker(false)}
        onSelect={(code) => {
          set('country', code);
          setShowCountryPicker(false);
        }}
      />
    </View>
  );
}

function ChipGroup({
  options,
  selected,
  onSelect,
}: {
  options: { id: string; label: string }[];
  selected: string | null;
  onSelect: (id: string | null) => void;
}) {
  return (
    <View style={styles.chips}>
      {options.map((option) => {
        const isSelected = selected === option.id;
        return (
          <PressableScale
            key={option.id}
            activeScale={0.94}
            style={[styles.chip, isSelected && styles.chipSelected]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              // Tapping the selected option again clears it - both are optional.
              onSelect(isSelected ? null : option.id);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected: isSelected }}
          >
            <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>{option.label}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

function CountryPicker({
  visible,
  selected,
  onClose,
  onSelect,
}: {
  visible: boolean;
  selected: string | null;
  onClose: () => void;
  onSelect: (code: string) => void;
}) {
  const [query, setQuery] = useState('');
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? COUNTRIES.filter((c) => c.name.toLowerCase().includes(q)) : COUNTRIES;
  }, [query]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose} onDismiss={() => setQuery('')}>
      <SafeAreaView style={styles.modal} edges={['top', 'bottom']}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Country</Text>
          <TouchableOpacity style={styles.closeButton} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close">
            <X color={pinkTheme.text} size={20} />
          </TouchableOpacity>
        </View>
        <View style={styles.searchBox}>
          <Search color={pinkTheme.textTertiary} size={18} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search"
            placeholderTextColor={pinkTheme.textTertiary}
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
            clearButtonMode="while-editing"
          />
        </View>
        <FlatList
          data={results}
          keyExtractor={(item) => item.code}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.countryList}
          renderItem={({ item, index }) => (
            <TouchableOpacity
              style={[styles.countryRow, index > 0 && styles.rowDivider]}
              onPress={() => {
                Haptics.selectionAsync();
                onSelect(item.code);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: item.code === selected }}
            >
              <Text style={styles.countryName}>{item.name}</Text>
              {item.code === selected && <Check color={pinkTheme.primary} size={18} strokeWidth={2.6} />}
            </TouchableOpacity>
          )}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 0,
  },
  sectionLabel: {
    ...type.overline,
    color: pinkTheme.textSecondary,
    marginTop: 18,
    marginBottom: 8,
    marginLeft: 6,
  },
  card: {
    borderRadius: radius.xl,
    backgroundColor: pinkTheme.cardBg,
    overflow: 'hidden',
    ...elevation.card,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
    minHeight: 54,
  },
  rowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: pinkTheme.hairline,
  },
  rowIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    ...type.headline,
    fontWeight: '500',
    color: pinkTheme.text,
    flex: 1,
  },
  rowValue: {
    ...type.callout,
    color: pinkTheme.text,
    maxWidth: '55%',
    textAlign: 'right',
  },
  rowPlaceholder: {
    color: pinkTheme.primary,
    fontWeight: '600',
  },
  usernameInput: {
    ...type.headline,
    fontWeight: '500',
    color: pinkTheme.text,
    flex: 1,
    paddingVertical: 0,
  },
  datePicker: {
    alignSelf: 'stretch',
  },
  chipsBlock: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  chipsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  optional: {
    ...type.footnote,
    color: pinkTheme.textTertiary,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: pinkTheme.surfaceMuted,
  },
  chipSelected: {
    backgroundColor: pinkTheme.primary,
    borderColor: pinkTheme.primary,
  },
  chipText: {
    ...type.footnote,
    fontWeight: '600',
    color: pinkTheme.textSecondary,
  },
  chipTextSelected: {
    color: '#FFFFFF',
  },
  footnote: {
    ...type.footnote,
    fontWeight: '400',
    color: pinkTheme.textSecondary,
    marginTop: 8,
    marginHorizontal: 8,
  },
  modal: {
    flex: 1,
    backgroundColor: pinkTheme.background,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  modalTitle: {
    ...type.title1,
    color: pinkTheme.text,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: pinkTheme.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginVertical: 8,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: pinkTheme.surfaceMuted,
  },
  searchInput: {
    ...type.body,
    color: pinkTheme.text,
    flex: 1,
  },
  countryList: {
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 24,
    borderRadius: radius.xl,
    backgroundColor: pinkTheme.cardBg,
    overflow: 'hidden',
  },
  countryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  countryName: {
    ...type.headline,
    fontWeight: '500',
    color: pinkTheme.text,
    flex: 1,
  },
});

/**
 * Settings Screen.
 *
 * Audio configuration, confidence threshold tuning, dual-model transparency
 * (Static Alphabet & 1D Temporal CNN), storage management, and privacy controls.
 *
 * Note: Recognition runs on-device after initial model download.
 */
import { useRouter } from 'expo-router';
import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, Switch, Pressable, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { Spacing, Radius, BottomTabInset } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { SettingsStore, type AppSettings } from '@/storage/settings-store';
import { type SpeechLanguage } from '@/speech/policy';
import { HistoryStore } from '@/storage/history-store';
import { VAL_ACCURACY, PER_CLASS_RECALL, type Label } from '@/vision/contract.generated';
import {
  TEMPORAL_VAL_ACCURACY,
  TEMPORAL_MACRO_F1,
  TEMPORAL_PER_CLASS_RECALL,
  type TemporalLabel,
} from '@/vision/temporal-contract.generated';

const SPEECH_LANGUAGES: Array<{ code: SpeechLanguage; label: string }> = [
  { code: 'am', label: 'AMHARIC' },
  { code: 'om', label: 'OROMO' },
  { code: 'en', label: 'ENGLISH' },
];
const THRESHOLDS = [0.60, 0.72, 0.80, 0.88];

export default function SettingsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const [settings, setSettings] = useState<AppSettings>(SettingsStore.get());
  const [historyCount, setHistoryCount] = useState(HistoryStore.getEntries().length);

  useEffect(() => {
    const unsub = SettingsStore.subscribe(setSettings);
    return unsub;
  }, []);

  const handleClearHistory = () => {
    Alert.alert(
      'Clear Translation History',
      'Are you sure you want to delete all saved translations?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete All',
          style: 'destructive',
          onPress: () => {
            HistoryStore.clear();
            setHistoryCount(0);
          },
        },
      ],
    );
  };

  const handleResetOnboarding = () => {
    SettingsStore.update({ onboardingCompleted: false });
    Alert.alert('Onboarding Reset', 'The intro walkthrough will show on next app launch.');
  };

  const worst = (Object.keys(PER_CLASS_RECALL) as Label[])
    .filter((l) => PER_CLASS_RECALL[l] !== undefined)
    .sort((a, b) => PER_CLASS_RECALL[a] - PER_CLASS_RECALL[b])
    .slice(0, 6);

  const temporalSigns = Object.keys(TEMPORAL_PER_CLASS_RECALL) as TemporalLabel[];

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + Spacing.four, borderColor: theme.border }]}>
        <ThemedText type="subtitle">Settings</ThemedText>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + BottomTabInset + Spacing.six },
        ]}
        showsVerticalScrollIndicator={false}>

        {/* Audio & Speech */}
        <Section title="SPEECH & AUDIO OUTPUT">
          <View style={[styles.card, { backgroundColor: theme.surfacePrimary, borderColor: theme.border }]}>
            <View style={styles.toggleRow}>
              <View style={styles.toggleLabel}>
                <ThemedText type="default">Enable Speech Aloud</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  Speaks completed words aloud
                </ThemedText>
              </View>
              <Switch
                value={settings.speechEnabled}
                onValueChange={(val) => {
                  SettingsStore.update({ speechEnabled: val });
                }}
                trackColor={{ false: theme.border, true: theme.brand }}
              />
            </View>

            <View style={[styles.divider, { backgroundColor: theme.border }]} />

            <View style={styles.subSection}>
              <ThemedText type="label" themeColor="textSecondary">
                PREFERRED SPOKEN LANGUAGE
              </ThemedText>
              <View style={styles.segmentedRow}>
                {SPEECH_LANGUAGES.map((lang) => {
                  const isSelected = settings.speechLanguage === lang.code;
                  return (
                    <Pressable
                      key={lang.code}
                      accessibilityRole="button"
                      onPress={() => SettingsStore.update({ speechLanguage: lang.code })}
                      style={({ pressed }) => [
                        styles.segmentBtn,
                        {
                          backgroundColor: isSelected ? theme.brand : theme.surfaceInteractive,
                          borderColor: isSelected ? theme.brand : theme.border,
                        },
                        pressed && styles.pressed,
                      ]}>
                      <ThemedText
                        type="smallBold"
                        style={{ color: isSelected ? '#080C14' : theme.text }}>
                        {lang.label}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        </Section>

        {/* Recognition Gate Tuning */}
        <Section title="RECOGNITION SENSITIVITY">
          <View style={[styles.card, { backgroundColor: theme.surfacePrimary, borderColor: theme.border }]}>
            <View style={styles.subSection}>
              <View style={styles.threshHeader}>
                <ThemedText type="default">Confidence Threshold</ThemedText>
                <ThemedText type="smallBold" themeColor="brand">
                  {Math.round(settings.minConfidence * 100)}%
                </ThemedText>
              </View>
              <ThemedText type="small" themeColor="textSecondary">
                Minimum neural consensus before committing letters. Higher avoids mistakes; lower speeds up signing.
              </ThemedText>

              <View style={styles.segmentedRow}>
                {THRESHOLDS.map((val) => {
                  const isSelected = settings.minConfidence === val;
                  return (
                    <Pressable
                      key={val}
                      accessibilityRole="button"
                      onPress={() => SettingsStore.update({ minConfidence: val })}
                      style={({ pressed }) => [
                        styles.segmentBtn,
                        {
                          backgroundColor: isSelected ? theme.brand : theme.surfaceInteractive,
                          borderColor: isSelected ? theme.brand : theme.border,
                        },
                        pressed && styles.pressed,
                      ]}>
                      <ThemedText
                        type="smallBold"
                        style={{ color: isSelected ? '#080C14' : theme.text }}>
                        {Math.round(val * 100)}%
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: theme.border }]} />

            <View style={styles.toggleRow}>
              <View style={styles.toggleLabel}>
                <ThemedText type="default">Haptic Feedback</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  Vibrate lightly when a letter or word commits
                </ThemedText>
              </View>
              <Switch
                value={settings.hapticsEnabled}
                onValueChange={(val) => {
                  SettingsStore.update({ hapticsEnabled: val });
                }}
                trackColor={{ false: theme.border, true: theme.brand }}
              />
            </View>
          </View>
        </Section>

        {/* Data & Storage */}
        <Section title="DATA & STORAGE">
          <View style={[styles.card, { backgroundColor: theme.surfacePrimary, borderColor: theme.border }]}>
            <View style={styles.statRow}>
              <ThemedText type="default">Saved Translations</ThemedText>
              <ThemedText type="smallBold" themeColor="brand">
                {historyCount} entries
              </ThemedText>
            </View>

            <View style={styles.dataActions}>
              <Pressable
                accessibilityRole="button"
                onPress={handleClearHistory}
                style={({ pressed }) => [
                  styles.dataActionBtn,
                  { borderColor: theme.border, backgroundColor: theme.surfaceInteractive },
                  pressed && styles.pressed,
                ]}>
                <Icon name="trash" size={14} color={theme.textSecondary} />
                <ThemedText type="smallBold">
                  Clear History
                </ThemedText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={handleResetOnboarding}
                style={({ pressed }) => [
                  styles.dataActionBtn,
                  { borderColor: theme.border, backgroundColor: theme.surfaceInteractive },
                  pressed && styles.pressed,
                ]}>
                <Icon name="refresh-cw" size={14} color={theme.text} />
                <ThemedText type="smallBold">Reset Tour</ThemedText>
              </Pressable>
            </View>
          </View>
        </Section>

        {/* Static Model Transparency */}
        <Section title="STATIC ALPHABET MODEL">
          <View style={[styles.card, { backgroundColor: theme.surfacePrimary, borderColor: theme.border }]}>
            <View style={styles.statRow}>
              <ThemedText type="default">Measured Validation Accuracy</ThemedText>
              <ThemedText type="smallBold" themeColor="live">
                {Math.round(VAL_ACCURACY * 100)}%
              </ThemedText>
            </View>
            <ThemedText type="small" themeColor="textSecondary">
              Evaluated on 28 classes (A–Z, del, space) from held-out landmark captures.
            </ThemedText>

            <View style={[styles.divider, { backgroundColor: theme.border }]} />

            <ThemedText type="label" themeColor="textSecondary">
              LOWEST RECALL SIGNS (FLAGGED UNSURE)
            </ThemedText>
            <View style={styles.chipGrid}>
              {worst.map((label: Label) => (
                <View
                  key={label}
                  style={[styles.recallChip, { backgroundColor: theme.surfaceInteractive, borderColor: theme.border }]}>
                  <ThemedText type="smallBold" themeColor="warning">
                    {label}
                  </ThemedText>
                  <ThemedText type="label" themeColor="textTertiary">
                    {Math.round(PER_CLASS_RECALL[label] * 100)}%
                  </ThemedText>
                </View>
              ))}
            </View>
            <ThemedText type="small" themeColor="textTertiary">
              Motion signs (J & Z) require continuous tracking and are always marked unsure with tap-to-commit.
            </ThemedText>
          </View>
        </Section>

        {/* Temporal Model Transparency */}
        <Section title="1D TEMPORAL CNN MODEL (DYNAMIC SIGNS)">
          <View style={[styles.card, { backgroundColor: theme.surfacePrimary, borderColor: theme.border }]}>
            <View style={styles.statRow}>
              <ThemedText type="default">Held-Out Signer Accuracy</ThemedText>
              <ThemedText type="smallBold" themeColor="brand">
                {Math.round(TEMPORAL_VAL_ACCURACY * 100)}%
              </ThemedText>
            </View>
            <View style={styles.statRow}>
              <ThemedText type="default">Leave-Participants Macro-F1</ThemedText>
              <ThemedText type="smallBold" themeColor="live">
                {Math.round(TEMPORAL_MACRO_F1 * 100)}%
              </ThemedText>
            </View>
            <ThemedText type="small" themeColor="textSecondary">
              Evaluated on 7 completely held-out signers across 179 sequence samples (T=32 frames, 126 features/frame).
            </ThemedText>

            <View style={[styles.divider, { backgroundColor: theme.border }]} />

            <ThemedText type="label" themeColor="textSecondary">
              SUPPORTED DYNAMIC SIGN RECALL
            </ThemedText>
            <View style={styles.chipGrid}>
              {temporalSigns.map((label) => (
                <View
                  key={label}
                  style={[styles.recallChip, { backgroundColor: theme.surfaceInteractive, borderColor: theme.border }]}>
                  <ThemedText type="smallBold" themeColor="brand">
                    {label.toUpperCase()}
                  </ThemedText>
                  <ThemedText type="label" themeColor="textTertiary">
                    {Math.round(TEMPORAL_PER_CLASS_RECALL[label] * 100)}%
                  </ThemedText>
                </View>
              ))}
            </View>
          </View>
        </Section>

        {/* Privacy */}
        <View style={[styles.privacyCard, { backgroundColor: theme.surfacePrimary, borderColor: theme.border }]}>
          <View style={[styles.privacyIcon, { backgroundColor: theme.surfaceInteractive }]}>
            <Icon name="shield-check" size={20} color={theme.live} />
          </View>
          <View style={styles.privacyText}>
            <ThemedText type="smallBold" themeColor="live">
              100% On-Device Processing
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              All computer vision and neural inferences run locally in memory. No video or landmark data is ever uploaded.
            </ThemedText>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <ThemedText type="label" themeColor="textTertiary" style={styles.sectionTitle}>
        {title}
      </ThemedText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: Spacing.three,
    gap: Spacing.four,
  },
  section: {
    gap: Spacing.two,
  },
  sectionTitle: {
    paddingHorizontal: Spacing.one,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: Spacing.three,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toggleLabel: {
    flex: 1,
    gap: 2,
  },
  subSection: {
    gap: Spacing.two,
  },
  threshHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  segmentedRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  segmentBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.two,
    borderRadius: Radius.sm,
    borderWidth: 1,
    gap: 2,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  recallChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.two + 2,
    paddingVertical: 6,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  dataActions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  dataActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two + 2,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  privacyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.three,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: Spacing.three,
  },
  privacyIcon: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  privacyText: {
    flex: 1,
    gap: 2,
  },
  divider: {
    height: 1,
    width: '100%',
  },
  pressed: {
    opacity: 0.75,
  },
});

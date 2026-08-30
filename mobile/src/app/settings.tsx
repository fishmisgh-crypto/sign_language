import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Platform, Switch, View } from 'react-native';

import { Row, RowDivider, Section } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { useTheme } from '@/hooks/use-theme';
import {
  LANGUAGE_ENDONYMS,
  LANGUAGE_NAMES,
  SPEECH_LANGUAGES,
  type SpeechLanguage,
} from '@/speech/policy';
import { HistoryStore } from '@/storage/history-store';
import { ProgressStore } from '@/storage/progress-store';
import { SettingsStore, type AppSettings } from '@/storage/settings-store';
import type { GateSpeed } from '@/vision/letter-gate';

/**
 * Settings.
 *
 * Grouped inset lists, in the platform's own shape. Everything here is something a
 * person might actually want to change; anything that only described how the app
 * works belongs in the app's behaviour, not in a list of switches.
 */

const SPEEDS: Array<{ value: GateSpeed; label: string; detail: string }> = [
  { value: 'relaxed', label: 'Relaxed', detail: 'Hold each sign a little longer' },
  { value: 'steady', label: 'Steady', detail: 'A comfortable pace' },
  { value: 'quick', label: 'Quick', detail: 'For confident signing' },
];

export default function SettingsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const [settings, setSettings] = useState<AppSettings>(SettingsStore.get());
  const [entries, setEntries] = useState(HistoryStore.getEntries().length);

  useEffect(() => SettingsStore.subscribe(setSettings), []);
  useEffect(() => HistoryStore.subscribe((list) => setEntries(list.length)), []);

  const confirm = (title: string, message: string, action: () => void) => {
    if (Platform.OS === 'web') {
      if (window.confirm(`${title}\n\n${message}`)) action();
      return;
    }
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: action },
    ]);
  };

  return (
    <Screen title="Settings">
      <Section header="Speech" footer="Words are read aloud as they finish.">
        <Row title="Speak translations">
          <Switch
            value={settings.speechEnabled}
            onValueChange={(value) => {
              SettingsStore.update({ speechEnabled: value });
            }}
            trackColor={{ false: theme.surfaceActive, true: theme.tint }}
          />
        </Row>
      </Section>

      <Section
        header="Language"
        footer="Translations appear in this language first, and are read aloud in it.">
        {SPEECH_LANGUAGES.map((code, index) => (
          <View key={code}>
            {index > 0 ? <RowDivider /> : null}
            <Row
              // Named in its own script: somebody looking for Amharic is looking for
              // አማርኛ, and listing languages only in English assumes the reader already
              // speaks it.
              title={LANGUAGE_ENDONYMS[code]}
              detail={LANGUAGE_ENDONYMS[code] === LANGUAGE_NAMES[code] ? undefined : LANGUAGE_NAMES[code]}
              accessory={settings.speechLanguage === code ? 'check' : 'none'}
              onPress={() => SettingsStore.update({ speechLanguage: code as SpeechLanguage })}
            />
          </View>
        ))}
      </Section>

      <Section
        header="Reading speed"
        footer="How long a sign is held before it is added to the line.">
        {SPEEDS.map((speed, index) => (
          <View key={speed.value}>
            {index > 0 ? <RowDivider /> : null}
            <Row
              title={speed.label}
              detail={speed.detail}
              accessory={settings.readingSpeed === speed.value ? 'check' : 'none'}
              onPress={() => SettingsStore.update({ readingSpeed: speed.value })}
            />
          </View>
        ))}
      </Section>

      <Section header="Feedback">
        <Row title="Vibrate on each sign">
          <Switch
            value={settings.hapticsEnabled}
            onValueChange={(value) => {
              SettingsStore.update({ hapticsEnabled: value });
            }}
            trackColor={{ false: theme.surfaceActive, true: theme.tint }}
          />
        </Row>
      </Section>

      <Section header="Your data">
        <Row
          icon="clock"
          iconColor="#8E8E93"
          title="Saved translations"
          value={`${entries}`}
          accessory="chevron"
          onPress={() => router.push('/history')}
        />
        <RowDivider />
        <Row
          icon="trash"
          iconColor="#FF453A"
          title="Clear translations"
          destructive
          onPress={() =>
            confirm('Clear translations', 'This removes every saved translation.', () =>
              HistoryStore.clear(),
            )
          }
        />
        <RowDivider />
        <Row
          icon="refresh"
          iconColor="#FF453A"
          title="Reset learning progress"
          destructive
          onPress={() =>
            confirm('Reset progress', 'Your streak and learned signs will be cleared.', () =>
              ProgressStore.reset(),
            )
          }
        />
      </Section>

      <Section header="About">
        <Row
          icon="info"
          iconColor="#8E8E93"
          title="Show the introduction again"
          accessory="chevron"
          onPress={() => SettingsStore.update({ onboardingCompleted: false })}
        />
      </Section>

    </Screen>
  );
}



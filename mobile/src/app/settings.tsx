import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { LANGUAGE_NAMES, NO_VOICES, SPEECH_LANGUAGES, type VoiceAvailability } from '@/speech/policy';
import { Speaker } from '@/speech/speaker';
import {
  LABELS,
  PER_CLASS_RECALL,
  VAL_ACCURACY,
  type Label,
} from '@/vision/contract.generated';

/**
 * Settings, and the part of the app that tells the truth about itself.
 *
 * Everything an honest translator owes its user is here in plain language:
 * which handshapes it actually reads, how well, on whose hands it was measured,
 * and whether this phone can speak the language on the screen. None of it is
 * buried behind an "advanced" toggle.
 */
export default function SettingsScreen() {
  const [voices, setVoices] = useState<VoiceAvailability>(NO_VOICES);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let alive = true;
    void new Speaker().prepare().then((available) => {
      if (!alive) return;
      setVoices(available);
      setChecked(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  const worst = [...LABELS]
    .filter((l) => PER_CLASS_RECALL[l] !== undefined)
    .sort((a, b) => PER_CLASS_RECALL[a] - PER_CLASS_RECALL[b])
    .slice(0, 4);

  return (
    <Screen title="Settings">
      <Section title="Voice on this phone">
        {!checked ? (
          <ThemedText type="small" themeColor="textSecondary">
            Checking…
          </ThemedText>
        ) : (
          <View style={styles.rows}>
            {SPEECH_LANGUAGES.map((lang) => (
              <Row
                key={lang}
                label={LANGUAGE_NAMES[lang]}
                value={voices[lang] ? 'Available' : 'Not installed'}
                tone={voices[lang] ? 'live' : 'warning'}
              />
            ))}
            <ThemedText type="small" themeColor="textSecondary" style={styles.note}>
              Most phones ship no Amharic or Afaan Oromo voice, and the major
              online voice services do not offer one either. When a voice is
              missing ESLT speaks English instead and says so on screen — the
              text is always correct, only the audio changes.
            </ThemedText>
          </View>
        )}
      </Section>

      <Section title="What ESLT actually reads">
        <ThemedText type="small" themeColor="textSecondary">
          Individual fingerspelled handshapes from the American manual alphabet
          — 26 letters, plus delete and space. It does not read whole signs, and
          it is not Ethiopian Sign Language, which uses a larger set of
          handshapes built on the Amharic fidel.
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Amharic and Afaan Oromo are output languages: the app writes and
          speaks them, it does not read signs in them.
        </ThemedText>
      </Section>

      <Section title="How accurate it is">
        <Row
          label="Measured accuracy"
          value={`${Math.round(VAL_ACCURACY * 100)}%`}
          tone="live"
        />
        <ThemedText type="small" themeColor="textSecondary" style={styles.note}>
          Measured on held-out images of one signer in one room. Accuracy on
          your hands, in your light, is unmeasured and will be lower.
        </ThemedText>
        <ThemedText type="label" themeColor="textSecondary" style={styles.subhead}>
          Weakest letters
        </ThemedText>
        <View style={styles.chips}>
          {worst.map((label: Label) => (
            <Chip key={label} label={`${label} ${Math.round(PER_CLASS_RECALL[label] * 100)}%`} />
          ))}
        </View>
        <ThemedText type="small" themeColor="textSecondary" style={styles.note}>
          These are marked unsure rather than guessed at. J and Z are never
          committed at all — they are drawn in the air, and a still frame cannot
          resolve them.
        </ThemedText>
      </Section>

      <Section title="Privacy">
        <ThemedText type="small" themeColor="textSecondary">
          The camera is read on the device. Frames are not uploaded, stored, or
          sent anywhere.
        </ThemedText>
      </Section>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <ThemedText type="label" themeColor="textSecondary">
        {title}
      </ThemedText>
      {children}
    </View>
  );
}

function Row({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: 'live' | 'warning';
}) {
  const theme = useTheme();

  return (
    <View style={[styles.row, { borderColor: theme.border }]}>
      <ThemedText type="default">{label}</ThemedText>
      <ThemedText type="smallBold" style={{ color: theme[tone] }}>
        {value}
      </ThemedText>
    </View>
  );
}

function Chip({ label }: { label: string }) {
  const theme = useTheme();

  return (
    <View style={[styles.chip, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="smallBold" themeColor="warning">
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.two,
    marginBottom: Spacing.fiveHalf,
  },
  rows: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: Spacing.twoHalf,
  },
  note: {
    marginTop: Spacing.two,
  },
  subhead: {
    marginTop: Spacing.three,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.twoHalf,
    borderRadius: Radius.pill,
  },
});

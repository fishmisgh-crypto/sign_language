import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { DetailScreen, Empty } from '@/components/ui/screen';
import { Radius, Space } from '@/constants/theme';
import { illustrationName, SIGNS } from '@/data/content';
import { SIGN_ILLUSTRATIONS } from '@/data/illustrations.generated';
import { useTheme } from '@/hooks/use-theme';
import { ProgressStore } from '@/storage/progress-store';

/**
 * One sign, taught.
 *
 * The picture, then the steps to form it, then the mistake people actually make.
 * That last one is the most valuable line in the dataset and used to be buried under
 * two callouts nobody needed.
 */
export default function SignDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const theme = useTheme();
  const [learned, setLearned] = useState(false);

  const sign = typeof id === 'string' ? SIGNS.find((s) => s.id === id) : undefined;

  useEffect(
    () => ProgressStore.subscribe((p) => setLearned(id !== undefined && p.learned.includes(id))),
    [id],
  );

  if (sign === undefined) {
    return (
      <DetailScreen title="Sign" onBack={() => router.back()}>
        <Empty
          icon="search"
          title="Not in the course"
          detail="This sign is not part of the catalogue yet."
        />
      </DetailScreen>
    );
  }

  const art = illustrationName(sign);
  const source = art === null ? null : SIGN_ILLUSTRATIONS[art];

  return (
    <DetailScreen
      title={sign.title}
      onBack={() => router.back()}
      footer={
        <Button
          label={learned ? 'Practise again' : 'Practise with the camera'}
          icon="camera"
          size="large"
          fullWidth
          onPress={() => router.push({ pathname: '/learn/practice', params: { id: sign.id } })}
        />
      }>
      <View style={[styles.hero, { backgroundColor: theme.surface }]}>
        {source === null || source === undefined ? (
          <ThemedText type="displayLarge">{sign.title}</ThemedText>
        ) : (
          <Image source={source} style={styles.art} contentFit="contain" transition={160} />
        )}

        {learned ? (
          <View style={[styles.learned, { backgroundColor: theme.live }]}>
            <Icon name="check" size={13} color={theme.onTint} strokeWidth={3} />
            <ThemedText type="caption2" style={{ color: theme.onTint }}>
              LEARNED
            </ThemedText>
          </View>
        ) : null}
      </View>

      <View style={styles.lead}>
        <ThemedText type="title1">{sign.title}</ThemedText>
        <ThemedText type="body" color="textSecondary">
          {sign.cue}
        </ThemedText>
      </View>

      {sign.breakdownSteps.length > 0 ? (
        <View style={styles.block}>
          <ThemedText type="caption2" color="textSecondary">
            HOW TO FORM IT
          </ThemedText>
          <View style={[styles.steps, { backgroundColor: theme.surface }]}>
            {sign.breakdownSteps.map((step, index) => (
              <View key={step} style={styles.step}>
                <View style={[styles.stepNumber, { backgroundColor: theme.tintQuiet }]}>
                  <ThemedText type="caption2" style={{ color: theme.tint }}>
                    {index + 1}
                  </ThemedText>
                </View>
                <ThemedText type="callout" style={styles.stepText}>
                  {step}
                </ThemedText>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {sign.motionDescription !== null ? (
        <Note icon="waveform" tone={theme.tint} title="It moves" body={sign.motionDescription} />
      ) : null}

      {sign.commonMistake !== null && sign.commonMistake.length > 0 ? (
        <Note icon="info" tone={theme.warning} title="Watch out for" body={sign.commonMistake} />
      ) : null}

      {sign.sampleWords.length > 0 ? (
        <View style={styles.block}>
          <ThemedText type="caption2" color="textSecondary">
            SHOWS UP IN
          </ThemedText>
          <View style={styles.chips}>
            {sign.sampleWords.map((word) => (
              <View key={word} style={[styles.chip, { backgroundColor: theme.surface }]}>
                <ThemedText type="subhead">{word}</ThemedText>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </DetailScreen>
  );
}

function Note({
  icon,
  tone,
  title,
  body,
}: {
  icon: React.ComponentProps<typeof Icon>['name'];
  tone: string;
  title: string;
  body: string;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.note, { backgroundColor: theme.surface }]}>
      <View style={[styles.noteGlyph, { backgroundColor: `${tone}26` }]}>
        <Icon name={icon} size={17} color={tone} strokeWidth={2} />
      </View>
      <View style={styles.noteText}>
        <ThemedText type="headline">{title}</ThemedText>
        <ThemedText type="subhead" color="textSecondary">
          {body}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: Radius.panel,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Space.xxl,
    minHeight: 220,
  },
  art: {
    width: 176,
    height: 176,
  },
  learned: {
    position: 'absolute',
    top: Space.md,
    right: Space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
    height: 26,
    paddingHorizontal: Space.md,
    borderRadius: Radius.pill,
  },
  lead: {
    gap: Space.xs,
  },
  block: {
    gap: Space.sm,
  },
  steps: {
    borderRadius: Radius.card,
    padding: Space.lg,
    gap: Space.md,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Space.md,
  },
  stepNumber: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: {
    flex: 1,
  },
  note: {
    flexDirection: 'row',
    gap: Space.md,
    padding: Space.lg,
    borderRadius: Radius.card,
  },
  noteGlyph: {
    width: 34,
    height: 34,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteText: {
    flex: 1,
    gap: 2,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.sm,
  },
  chip: {
    height: 34,
    justifyContent: 'center',
    paddingHorizontal: Space.md,
    borderRadius: Radius.chip,
  },
});

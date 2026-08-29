import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { PER_CLASS_RECALL } from '@/vision/contract.generated';
import { SIGNS, illustrationName, isRecognizable } from '@/data/content';
import { SIGN_ILLUSTRATIONS } from '@/data/illustrations.generated';
import { useTheme } from '@/hooks/use-theme';

/**
 * One sign, in enough detail to actually copy it.
 *
 * The breakdown steps and the common mistake are the most valuable content in
 * the app — they were written by hand and are not derivable from the model or
 * the dataset.
 */
export default function SignDetailScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sign = SIGNS.find((s) => s.id === id);

  if (sign === undefined) {
    return (
      <Screen title="Not found">
        <ThemedText type="small" themeColor="textSecondary">
          There is no sign with the id “{id}”.
        </ThemedText>
        <View style={styles.actions}>
          <Button label="Back to Learn" onPress={() => router.back()} />
        </View>
      </Screen>
    );
  }

  const art = illustrationName(sign);
  const source = art === null ? undefined : SIGN_ILLUSTRATIONS[art];
  const recall = PER_CLASS_RECALL[sign.id as keyof typeof PER_CLASS_RECALL];

  return (
    <Screen title={sign.title} subtitle={sign.cue}>
      <View style={styles.body}>
        {source !== undefined && (
          <View style={[styles.artFrame, { backgroundColor: theme.backgroundElement }]}>
            <Image
              source={source}
              style={styles.art}
              contentFit="contain"
              accessibilityLabel={`Illustration of the sign for ${sign.title}`}
            />
          </View>
        )}

        <Section title="How to shape your hand">
          {sign.breakdownSteps.map((step, i) => (
            <View key={step} style={styles.step}>
              <View style={[styles.stepNumber, { backgroundColor: theme.backgroundSelected }]}>
                <ThemedText type="smallBold">{i + 1}</ThemedText>
              </View>
              <ThemedText style={styles.stepText}>{step}</ThemedText>
            </View>
          ))}
        </Section>

        {sign.isMotionSign && sign.motionDescription !== null && (
          <Callout tone="warning" title="This one moves">
            {sign.motionDescription} Signa reads still handshapes, so it will
            always mark {sign.title} as unsure rather than pretend to be certain.
          </Callout>
        )}

        {sign.commonMistake !== null && sign.commonMistake.length > 0 && (
          <Callout tone="border" title="Common mistake">
            {sign.commonMistake}
          </Callout>
        )}

        {sign.sampleWords.length > 0 && (
          <Section title="Used in">
            <View style={styles.chips}>
              {sign.sampleWords.map((word) => (
                <View
                  key={word}
                  style={[styles.chip, { backgroundColor: theme.backgroundElement }]}>
                  <ThemedText type="small">{word}</ThemedText>
                </View>
              ))}
            </View>
          </Section>
        )}

        {isRecognizable(sign) && recall !== undefined ? (
          <Callout tone="border" title="How well Signa reads this">
            {/* Per-class recall is published rather than hidden. A user who
                knows the app struggles with N will not blame their own hand. */}
            {Math.round(recall * 100)}% on held-out test images — one signer, one
            room. Your lighting and hand will differ.
          </Callout>
        ) : (
          <Callout tone="border" title="Signa cannot check this one">
            The camera is trained on the 26 fingerspelled letters only. This sign
            is here to learn, not to test.
          </Callout>
        )}

        <View style={styles.actions}>
          <Button label="Back" onPress={() => router.back()} grow />
        </View>
      </View>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <ThemedText type="smallBold" themeColor="textSecondary">
        {title}
      </ThemedText>
      {children}
    </View>
  );
}

function Callout({
  title,
  tone,
  children,
}: {
  title: string;
  tone: 'warning' | 'border';
  children: React.ReactNode;
}) {
  const theme = useTheme();
  const color = tone === 'warning' ? theme.warning : theme.border;

  return (
    <View style={[styles.callout, { borderColor: color }]}>
      <ThemedText type="smallBold" themeColor={tone === 'warning' ? 'warning' : 'text'}>
        {title}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {children}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: Spacing.four,
  },
  artFrame: {
    borderRadius: Radius.lg,
    alignItems: 'center',
    padding: Spacing.four,
  },
  art: {
    width: 180,
    height: 180,
  },
  section: {
    gap: Spacing.two,
  },
  step: {
    flexDirection: 'row',
    gap: Spacing.two,
    alignItems: 'flex-start',
  },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: {
    flex: 1,
  },
  callout: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.md,
    padding: Spacing.three,
    gap: Spacing.one,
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
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
});

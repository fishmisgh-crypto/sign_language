import { Link } from 'expo-router';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { SIGNS, illustrationName, isRecognizable } from '@/data/content';
import type { SignDefinition } from '@/data/content';
import { SIGN_ILLUSTRATIONS } from '@/data/illustrations.generated';
import { useTheme } from '@/hooks/use-theme';

/**
 * Learn — the half of the product that is not translation.
 *
 * Someone who cannot sign at all needs somewhere to start, and the dictionary
 * is deliberately wider than what the camera can grade: it teaches six word
 * signs the classifier has never seen, because the alphabet alone is not sign
 * language.
 */
export default function LearnScreen() {
  const categories = [...new Set(SIGNS.map((s) => s.category))];

  return (
    <Screen
      title="Learn"
      subtitle="The American manual alphabet, plus a few everyday signs. Tap any sign for how to shape your hand.">
      {categories.map((category) => (
        <View key={category} style={styles.section}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            {category}
          </ThemedText>
          <View style={styles.grid}>
            {SIGNS.filter((s) => s.category === category).map((sign) => (
              <SignCard key={sign.id} sign={sign} />
            ))}
          </View>
        </View>
      ))}
    </Screen>
  );
}

function SignCard({ sign }: { sign: SignDefinition }) {
  const theme = useTheme();
  const art = illustrationName(sign);
  const source = art === null ? null : SIGN_ILLUSTRATIONS[art];

  return (
    <Link href={{ pathname: '/learn/[id]', params: { id: sign.id } }} asChild>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${sign.title}. ${sign.cue}`}
        style={({ pressed }) => [
          styles.card,
          { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          pressed && styles.pressed,
        ]}>
        {source === undefined || source === null ? (
          // A word sign with no artwork. The title carries it rather than a
          // broken image frame.
          <View style={[styles.wordArt, { backgroundColor: theme.backgroundSelected }]}>
            <ThemedText type="smallBold" numberOfLines={2} style={styles.wordArtText}>
              {sign.title}
            </ThemedText>
          </View>
        ) : (
          <Image source={source} style={styles.art} contentFit="contain" transition={120} />
        )}

        <ThemedText type="smallBold" numberOfLines={1}>
          {sign.title}
        </ThemedText>
        {sign.isMotionSign && (
          <ThemedText type="small" themeColor="warning">
            moves
          </ThemedText>
        )}
        {!isRecognizable(sign) && !sign.isMotionSign && (
          <ThemedText type="small" themeColor="textSecondary">
            not checked
          </ThemedText>
        )}
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.two,
    marginBottom: Spacing.four,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  card: {
    width: 96,
    padding: Spacing.two,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    gap: Spacing.one,
  },
  pressed: {
    opacity: 0.7,
  },
  art: {
    width: 72,
    height: 72,
  },
  wordArt: {
    width: 72,
    height: 72,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.one,
  },
  wordArtText: {
    textAlign: 'center',
  },
});

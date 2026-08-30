import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { OnboardingModal } from '@/components/onboarding-modal';
import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { Row, RowDivider, Section } from '@/components/ui/list';
import { Empty, Screen } from '@/components/ui/screen';
import { Radius, Space } from '@/constants/theme';
import { illustrationName, SIGNS } from '@/data/content';
import { SIGN_ILLUSTRATIONS } from '@/data/illustrations.generated';
import { useTheme } from '@/hooks/use-theme';
import { HistoryStore, type HistoryEntry } from '@/storage/history-store';
import { DAILY_GOAL, ProgressStore, type Progress } from '@/storage/progress-store';

/**
 * The first screen.
 *
 * One thing to do, then the two things worth knowing: how learning is going, and what
 * was read recently. A home screen that lists every feature is a menu; a home screen
 * that leads with the action is a product.
 */
export default function HomeScreen() {
  const router = useRouter();
  const [recent, setRecent] = useState<HistoryEntry[]>([]);
  const [progress, setProgress] = useState<Progress>(ProgressStore.get());

  const daily = SIGNS[dayOfYear() % SIGNS.length];

  useEffect(() => HistoryStore.subscribe((list) => setRecent(list.slice(0, 3))), []);
  useEffect(() => ProgressStore.subscribe(setProgress), []);

  return (
    <Screen title="ESLT">
      <OnboardingModal />

      <StartCard onPress={() => router.push('/translate')} />

      <SignOfTheDay
        sign={daily}
        onPress={() => router.push({ pathname: '/learn/[id]', params: { id: daily.id } })}
      />

      <Section header="Learning">
        <Row
          icon="flame"
          iconColor="#FF9F0A"
          title="Daily practice"
          detail={
            progress.streak > 0
              ? `${progress.streak} ${progress.streak === 1 ? 'day' : 'days'} in a row`
              : 'Practise one sign to start'
          }
          value={`${Math.min(progress.todayCount, DAILY_GOAL)}/${DAILY_GOAL}`}
          accessory="chevron"
          onPress={() => router.push('/learn')}
        />
        <RowDivider />
        <Row
          icon="target"
          iconColor="#5E5CE6"
          title="Practise signs"
          accessory="chevron"
          onPress={() => router.push('/learn/practice')}
        />
      </Section>

      <Section header="Recent">
        {recent.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Empty
              icon="clock"
              title="Nothing yet"
              detail="Words appear here as they are read."
            />
          </View>
        ) : (
          recent.map((entry, index) => (
            <View key={entry.id}>
              {index > 0 ? <RowDivider /> : null}
              <Row
                title={entry.text}
                detail={
                  entry.match?.entry
                    ? `${entry.match.entry.amharic} · ${entry.match.entry.oromo}`
                    : undefined
                }
                value={time(entry.timestamp)}
                accessory="chevron"
                onPress={() => router.push('/history')}
              />
            </View>
          ))
        )}
      </Section>
    </Screen>
  );
}

/**
 * The one action on the screen, given the weight of one action.
 *
 * Tinted rather than a photograph: the camera behind it is already the most visual
 * thing in the product, and a decorative image here would be competing with it.
 */
function StartCard({ onPress }: { onPress: () => void }) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Start reading sign language with the camera"
      onPress={onPress}
      style={({ pressed }) => [
        styles.start,
        { backgroundColor: pressed ? theme.tintPressed : theme.tint },
      ]}>
      <View style={styles.startIcon}>
        <Icon name="hand" size={26} color={theme.onTint} strokeWidth={1.8} />
      </View>
      <View style={styles.startText}>
        <ThemedText type="title3" style={{ color: theme.onTint }}>
          Start reading
        </ThemedText>
        <ThemedText type="subhead" style={{ color: 'rgba(255,255,255,0.78)' }}>
          Point the camera at the signer
        </ThemedText>
      </View>
      <Icon name="chevron-right" size={20} color="rgba(255,255,255,0.78)" strokeWidth={2.4} />
    </Pressable>
  );
}

function SignOfTheDay({
  sign,
  onPress,
}: {
  sign: (typeof SIGNS)[number];
  onPress: () => void;
}) {
  const theme = useTheme();
  const art = illustrationName(sign);
  const source = art === null ? null : SIGN_ILLUSTRATIONS[art];

  return (
    <Section header="Sign of the day">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Learn the sign for ${sign.title}`}
        onPress={onPress}
        style={({ pressed }) => [
          styles.daily,
          { backgroundColor: pressed ? theme.surfaceActive : 'transparent' },
        ]}>
        <View style={[styles.dailyArt, { backgroundColor: theme.surfaceRaised }]}>
          {source === null || source === undefined ? (
            <ThemedText type="title2">{sign.title.slice(0, 2)}</ThemedText>
          ) : (
            <Image source={source} style={styles.dailyImage} contentFit="contain" transition={140} />
          )}
        </View>
        <View style={styles.dailyText}>
          <ThemedText type="title3">{sign.title}</ThemedText>
          <ThemedText type="subhead" color="textSecondary" numberOfLines={2}>
            {sign.cue}
          </ThemedText>
        </View>
        <Icon name="chevron-right" size={16} color={theme.textTertiary} strokeWidth={2.6} />
      </Pressable>
    </Section>
  );
}

function dayOfYear(): number {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  return Math.floor((now.getTime() - start.getTime()) / 86_400_000);
}

function time(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

const styles = StyleSheet.create({
  start: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.lg,
    padding: Space.lg,
    borderRadius: Radius.card,
    minHeight: 84,
  },
  startIcon: {
    width: 48,
    height: 48,
    borderRadius: Radius.control,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  startText: {
    flex: 1,
    gap: 2,
  },
  daily: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.lg,
    padding: Space.lg,
  },
  dailyArt: {
    width: 62,
    height: 62,
    borderRadius: Radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dailyImage: {
    width: 50,
    height: 50,
  },
  dailyText: {
    flex: 1,
    gap: 2,
  },
  emptyWrap: {
    paddingVertical: Space.sm,
  },
});

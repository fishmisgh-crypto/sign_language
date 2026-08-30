import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { HIT, Radius, Space } from '@/constants/theme';
import { SIGNS, illustrationName, type SignDefinition } from '@/data/content';
import { SIGN_ILLUSTRATIONS } from '@/data/illustrations.generated';
import { useTheme } from '@/hooks/use-theme';
import { DAILY_GOAL, ProgressStore, type Progress } from '@/storage/progress-store';

/**
 * The course.
 *
 * Structured as a path rather than a catalogue, because a grid of 32 tiles asks
 * somebody to decide where to start and a path answers it for them. Units are small
 * — five or six signs — so the next milestone is always visible from where you are
 * standing, and the one after that is the reason to keep going.
 *
 * The daily ring at the top is the only number in the section. A streak is a reason
 * to come back; a score is a reason to grind.
 */

type Unit = {
  id: string;
  title: string;
  caption: string;
  signs: SignDefinition[];
};

/** Signs, cut into units in teaching order rather than alphabetical order. */
function buildUnits(): Unit[] {
  const alphabet = SIGNS.filter((s) => s.category === 'Alphabet');
  const words = SIGNS.filter((s) => s.category !== 'Alphabet');

  const chunks: Unit[] = [];
  const size = 6;
  for (let i = 0; i < alphabet.length; i += size) {
    const slice = alphabet.slice(i, i + size);
    const first = slice[0]?.title ?? '';
    const last = slice[slice.length - 1]?.title ?? '';
    chunks.push({
      id: `letters-${i / size + 1}`,
      title: `Letters ${first}–${last}`,
      caption: `${slice.length} signs`,
      signs: slice,
    });
  }

  if (words.length > 0) {
    chunks.push({
      id: 'everyday',
      title: 'Everyday words',
      caption: `${words.length} signs`,
      signs: words,
    });
  }

  return chunks;
}

export default function LearnScreen() {
  const router = useRouter();
  const [progress, setProgress] = useState<Progress>(ProgressStore.get());
  const units = useMemo(buildUnits, []);

  useEffect(() => ProgressStore.subscribe(setProgress), []);

  const learned = new Set(progress.learned);
  const total = units.reduce((n, unit) => n + unit.signs.length, 0);

  // The first unit that is not finished. Everything before it is done, everything
  // after waits — which is what makes a path a path rather than a menu.
  const activeIndex = units.findIndex((unit) => unit.signs.some((s) => !learned.has(s.id)));
  const currentIndex = activeIndex === -1 ? units.length - 1 : activeIndex;

  return (
    <Screen title="Learn">
      <DailyCard progress={progress} learnedCount={learned.size} total={total} />

      <View style={styles.path}>
        {units.map((unit, index) => (
          <UnitRow
            key={unit.id}
            unit={unit}
            learned={learned}
            status={index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'ahead'}
            isLast={index === units.length - 1}
            onOpenSign={(id) => router.push({ pathname: '/learn/[id]', params: { id } })}
            onPractise={(id) => router.push({ pathname: '/learn/practice', params: { id } })}
          />
        ))}
      </View>
    </Screen>
  );
}

/**
 * Today's ring.
 *
 * A ring rather than a bar because it holds a number in its middle without needing a
 * second label, and a streak beside it because the two answer different questions:
 * how today is going, and how long this has been going.
 */
function DailyCard({
  progress,
  learnedCount,
  total,
}: {
  progress: Progress;
  learnedCount: number;
  total: number;
}) {
  const theme = useTheme();
  const done = Math.min(progress.todayCount, DAILY_GOAL);
  const complete = done >= DAILY_GOAL;

  return (
    <View style={[styles.daily, { backgroundColor: theme.surface }]}>
      <ProgressRing
        value={done / DAILY_GOAL}
        color={complete ? theme.live : theme.tint}
        track={theme.surfaceActive}>
        <ThemedText type="title3">{done}</ThemedText>
      </ProgressRing>

      <View style={styles.dailyText}>
        <ThemedText type="headline">
          {complete ? 'Today is done' : `${DAILY_GOAL - done} more today`}
        </ThemedText>
        <ThemedText type="subhead" color="textSecondary">
          {learnedCount} of {total} signs learned
        </ThemedText>
      </View>

      {progress.streak > 0 ? (
        <View style={[styles.streak, { backgroundColor: theme.surfaceRaised }]}>
          <Icon name="flame" size={17} color={theme.warning} strokeWidth={1.9} />
          <ThemedText type="headline">{progress.streak}</ThemedText>
        </View>
      ) : null}
    </View>
  );
}

/**
 * A real arc, not a rotated border.
 *
 * The border trick — a circle with two transparent edges, turned — only lands on the
 * quarters and lies everywhere between them. A dashed stroke is exact at any value
 * and costs one more element.
 */
function ProgressRing({
  value,
  color,
  track,
  children,
}: {
  value: number;
  color: string;
  track: string;
  children: React.ReactNode;
}) {
  const radius = (RING - RING_STROKE) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, value));

  return (
    <View style={styles.ring}>
      <Svg width={RING} height={RING}>
        <Circle
          cx={RING / 2}
          cy={RING / 2}
          r={radius}
          stroke={track}
          strokeWidth={RING_STROKE}
          fill="none"
        />
        {clamped > 0 ? (
          <Circle
            cx={RING / 2}
            cy={RING / 2}
            r={radius}
            stroke={color}
            strokeWidth={RING_STROKE}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={circumference * (1 - clamped)}
            transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
          />
        ) : null}
      </Svg>
      <View style={styles.ringLabel} pointerEvents="none">
        {children}
      </View>
    </View>
  );
}

function UnitRow({
  unit,
  learned,
  status,
  isLast,
  onOpenSign,
  onPractise,
}: {
  unit: Unit;
  learned: Set<string>;
  status: 'done' | 'current' | 'ahead';
  isLast: boolean;
  onOpenSign: (id: string) => void;
  onPractise: (id: string) => void;
}) {
  const theme = useTheme();
  const doneCount = unit.signs.filter((s) => learned.has(s.id)).length;

  const markColour =
    status === 'done' ? theme.live : status === 'current' ? theme.tint : theme.surfaceActive;

  return (
    <View style={styles.unit}>
      <View style={styles.spine}>
        <View style={[styles.mark, { backgroundColor: markColour }]}>
          {status === 'done' ? (
            <Icon name="check" size={15} color={theme.onTint} strokeWidth={3} />
          ) : status === 'current' ? (
            <View style={[styles.markDot, { backgroundColor: theme.onTint }]} />
          ) : null}
        </View>
        {!isLast ? <View style={[styles.thread, { backgroundColor: theme.surfaceActive }]} /> : null}
      </View>

      <View style={styles.unitBody}>
        <View style={styles.unitHead}>
          <ThemedText type="headline">{unit.title}</ThemedText>
          <ThemedText type="footnote" color="textSecondary">
            {doneCount === unit.signs.length
              ? 'Complete'
              : `${doneCount} of ${unit.signs.length}`}
          </ThemedText>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tiles}>
          {unit.signs.map((sign) => (
            <SignTile
              key={sign.id}
              sign={sign}
              learned={learned.has(sign.id)}
              onPress={() => onOpenSign(sign.id)}
            />
          ))}
        </ScrollView>

        {status !== 'ahead' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Practise ${unit.title}`}
            onPress={() => onPractise(unit.signs.find((s) => !learned.has(s.id))?.id ?? unit.signs[0].id)}
            style={({ pressed }) => [
              styles.practise,
              {
                backgroundColor: pressed
                  ? theme.surfaceActive
                  : status === 'current'
                    ? theme.tint
                    : theme.surface,
              },
            ]}>
            <Icon
              name="camera"
              size={17}
              color={status === 'current' ? theme.onTint : theme.tint}
              strokeWidth={2}
            />
            <ThemedText
              type="headline"
              style={{ color: status === 'current' ? theme.onTint : theme.tint }}>
              {doneCount === unit.signs.length ? 'Practise again' : 'Practise'}
            </ThemedText>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function SignTile({
  sign,
  learned,
  onPress,
}: {
  sign: SignDefinition;
  learned: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const art = illustrationName(sign);
  const source = art === null ? null : SIGN_ILLUSTRATIONS[art];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${sign.title}. ${sign.cue}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        {
          backgroundColor: pressed ? theme.surfaceActive : theme.surface,
          borderColor: learned ? theme.live : 'transparent',
        },
      ]}>
      {source === null || source === undefined ? (
        <View style={styles.tileArt}>
          <ThemedText type="footnote" numberOfLines={2} style={styles.tileWord}>
            {sign.title}
          </ThemedText>
        </View>
      ) : (
        <Image source={source} style={styles.tileArt} contentFit="contain" transition={120} />
      )}
      <ThemedText type="caption2" numberOfLines={1}>
        {sign.title.toUpperCase()}
      </ThemedText>
    </Pressable>
  );
}

const RING = 56;
const RING_STROKE = 5;

const styles = StyleSheet.create({
  daily: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.lg,
    padding: Space.lg,
    borderRadius: Radius.card,
  },
  ring: {
    width: RING,
    height: RING,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringLabel: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dailyText: {
    flex: 1,
    gap: 1,
  },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
    height: 34,
    paddingHorizontal: Space.md,
    borderRadius: Radius.pill,
  },
  path: {
    gap: 0,
  },
  unit: {
    flexDirection: 'row',
    gap: Space.lg,
  },
  spine: {
    alignItems: 'center',
    width: 28,
  },
  mark: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  thread: {
    flex: 1,
    width: 2,
    marginVertical: Space.xs,
  },
  unitBody: {
    flex: 1,
    gap: Space.md,
    paddingBottom: Space.xxl,
  },
  unitHead: {
    gap: 1,
  },
  tiles: {
    gap: Space.sm,
    paddingRight: Space.lg,
  },
  tile: {
    width: 78,
    padding: Space.sm,
    borderRadius: Radius.control,
    borderWidth: 1.5,
    alignItems: 'center',
    gap: Space.xs,
  },
  tileArt: {
    width: 58,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileWord: {
    textAlign: 'center',
  },
  practise: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.sm,
    minHeight: HIT,
    borderRadius: Radius.control,
  },
});

import * as Clipboard from 'expo-clipboard';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { Empty, Screen } from '@/components/ui/screen';
import { HIT, Radius, Space } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { Speaker } from '@/speech/speaker';
import { HistoryStore, type HistoryEntry } from '@/storage/history-store';
import { SettingsStore } from '@/storage/settings-store';
import { present } from '@/text/present';
import type { SpeechLanguage } from '@/speech/policy';

/**
 * Everything the camera has read.
 *
 * Grouped by day, because "when was that" is the only question anybody brings to a
 * history screen, and a flat list of timestamps answers it worst.
 */
export default function HistoryScreen() {
  const theme = useTheme();
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const speaker = useRef(new Speaker()).current;
  const [language, setLanguage] = useState<SpeechLanguage>(SettingsStore.get().speechLanguage);

  useEffect(() => HistoryStore.subscribe(setEntries), []);
  useEffect(() => SettingsStore.subscribe((s) => setLanguage(s.speechLanguage)), []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length === 0) return entries;
    return entries.filter(
      (entry) =>
        entry.text.toLowerCase().includes(q) ||
        entry.match?.entry.english.toLowerCase().includes(q) === true ||
        entry.match?.entry.oromo.toLowerCase().includes(q) === true ||
        entry.match?.entry.amharic.includes(query.trim()) === true,
    );
  }, [entries, query]);

  const days = useMemo(() => groupByDay(filtered), [filtered]);

  const clearAll = () => {
    const run = () => HistoryStore.clear();
    if (Platform.OS === 'web') {
      if (window.confirm('Clear every saved translation?')) run();
      return;
    }
    Alert.alert('Clear history', 'This removes every saved translation.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: run },
    ]);
  };

  const copy = async (entry: HistoryEntry) => {
    const text = entry.match?.entry
      ? `${entry.text} — ${entry.match.entry.amharic} / ${entry.match.entry.oromo}`
      : entry.text;
    try {
      await Clipboard.setStringAsync(text);
      setCopiedId(entry.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Nothing useful to say: the row simply does not flip to "copied".
    }
  };

  return (
    <Screen
      title="History"
      action={
        entries.length > 0
          ? { icon: 'trash', label: 'Clear history', onPress: clearAll }
          : undefined
      }>
      {entries.length > 0 ? (
        <View style={[styles.search, { backgroundColor: theme.surface }]}>
          <Icon name="search" size={16} color={theme.textTertiary} strokeWidth={2.2} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search"
            placeholderTextColor={theme.textSecondary}
            style={[styles.searchInput, { color: theme.text }]}
            accessibilityLabel="Search history"
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
        </View>
      ) : null}

      {entries.length === 0 ? (
        <Empty
          icon="clock"
          title="No translations yet"
          detail="Words the camera reads are saved here automatically."
        />
      ) : filtered.length === 0 ? (
        <Empty icon="search" title="No matches" detail={`Nothing here matches “${query.trim()}”.`} />
      ) : (
        days.map(([day, items]) => (
          <View key={day} style={styles.day}>
            <ThemedText type="caption2" color="textSecondary" style={styles.dayLabel}>
              {day.toUpperCase()}
            </ThemedText>
            <View style={[styles.group, { backgroundColor: theme.surface }]}>
              {items.map((entry, index) => (
                <View key={entry.id}>
                  {index > 0 ? (
                    <View
                      style={[styles.divider, { backgroundColor: theme.separator }]}
                    />
                  ) : null}
                  <HistoryRow
                    entry={entry}
                    language={language}
                    copied={copiedId === entry.id}
                    onSpeak={() =>
                      speaker.speak(
                        { text: entry.text, match: entry.match },
                        SettingsStore.get().speechLanguage,
                      )
                    }
                    onCopy={() => void copy(entry)}
                    onDelete={() => HistoryStore.deleteEntry(entry.id)}
                  />
                </View>
              ))}
            </View>
          </View>
        ))
      )}
    </Screen>
  );
}

function HistoryRow({
  entry,
  language,
  copied,
  onSpeak,
  onCopy,
  onDelete,
}: {
  entry: HistoryEntry;
  language: SpeechLanguage;
  copied: boolean;
  onSpeak: () => void;
  onCopy: () => void;
  onDelete: () => void;
}) {
  const theme = useTheme();
  const meaning = entry.match?.entry;
  const shown = meaning === undefined ? null : present(meaning, language);

  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        {shown !== null ? (
          <ThemedText type="title3" ethiopic={shown.lead.ethiopic} numberOfLines={1}>
            {shown.lead.text}
          </ThemedText>
        ) : null}
        <ThemedText
          type={shown !== null ? 'subhead' : 'headline'}
          color={shown !== null ? 'textSecondary' : 'text'}
          ethiopic={shown?.rest[0].ethiopic}
          numberOfLines={2}>
          {shown !== null ? `${entry.text} · ${shown.rest[0].text}` : entry.text}
        </ThemedText>
        <ThemedText type="footnote" color="textSecondary">
          {new Date(entry.timestamp).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </ThemedText>
      </View>

      <View style={styles.rowActions}>
        <RowAction icon="volume-2" label="Speak" onPress={onSpeak} />
        <RowAction
          icon={copied ? 'check' : 'copy'}
          label={copied ? 'Copied' : 'Copy'}
          tint={copied ? theme.live : undefined}
          onPress={onCopy}
        />
        <RowAction icon="trash" label="Delete" tint={theme.danger} onPress={onDelete} />
      </View>
    </View>
  );
}

function RowAction({
  icon,
  label,
  onPress,
  tint,
}: {
  icon: React.ComponentProps<typeof Icon>['name'];
  label: string;
  onPress: () => void;
  tint?: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.rowAction,
        { backgroundColor: pressed ? theme.surfaceActive : theme.surfaceRaised },
      ]}>
      <Icon name={icon} size={16} color={tint ?? theme.textSecondary} strokeWidth={2} />
    </Pressable>
  );
}

/** Today / Yesterday / a date, so the label answers the question directly. */
function groupByDay(entries: HistoryEntry[]): Array<[string, HistoryEntry[]]> {
  const today = new Date().toDateString();
  const yesterday = new Date(Date.now() - 86_400_000).toDateString();

  const buckets = new Map<string, HistoryEntry[]>();
  for (const entry of entries) {
    const stamp = new Date(entry.timestamp).toDateString();
    const label =
      stamp === today
        ? 'Today'
        : stamp === yesterday
          ? 'Yesterday'
          : new Date(entry.timestamp).toLocaleDateString([], {
              month: 'long',
              day: 'numeric',
            });
    const list = buckets.get(label) ?? [];
    list.push(entry);
    buckets.set(label, list);
  }
  return [...buckets.entries()];
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    height: 38,
    paddingHorizontal: Space.md,
    borderRadius: Radius.chip,
  },
  searchInput: {
    flex: 1,
    fontSize: 17,
    height: '100%',
    padding: 0,
  },
  day: {
    gap: Space.sm,
  },
  dayLabel: {
    paddingHorizontal: Space.lg,
  },
  group: {
    borderRadius: Radius.card,
    overflow: 'hidden',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: Space.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    minHeight: HIT,
    padding: Space.lg,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowActions: {
    flexDirection: 'row',
    gap: Space.sm,
  },
  rowAction: {
    width: 34,
    height: 34,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

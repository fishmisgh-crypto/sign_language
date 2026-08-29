import { useEffect, useRef, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { BottomTabInset, MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { Speaker } from '@/speech/speaker';
import { HistoryStore, type HistoryEntry } from '@/storage/history-store';
import { SettingsStore } from '@/storage/settings-store';

export default function HistoryScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const speaker = useRef(new Speaker()).current;

  useEffect(() => {
    const unsub = HistoryStore.subscribe((list) => setEntries(list));
    return () => unsub();
  }, []);

  const filtered = query.trim()
    ? entries.filter((e) =>
        e.text.toLowerCase().includes(query.toLowerCase()) ||
        e.match?.entry?.amharic?.includes(query) ||
        e.match?.entry?.oromo?.toLowerCase().includes(query.toLowerCase()),
      )
    : entries;

  const handleSpeak = (entry: HistoryEntry) => {
    const settings = SettingsStore.get();
    speaker.speak({ text: entry.text, match: entry.match }, settings.speechLanguage);
  };

  const handleCopy = async (entry: HistoryEntry) => {
    const text = entry.match?.entry
      ? `${entry.text} — ${entry.match.entry.amharic} / ${entry.match.entry.oromo}`
      : entry.text;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    }
    setCopiedId(entry.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleDelete = (id: string) => {
    HistoryStore.deleteEntry(id);
  };

  const handleClearAll = () => {
    if (Platform.OS === 'web') {
      if (window.confirm('Clear all translation history?')) HistoryStore.clear();
    } else {
      Alert.alert('Clear history', 'Remove all saved translations?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear all', style: 'destructive', onPress: () => HistoryStore.clear() },
      ]);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + Spacing.four, borderColor: theme.border }]}>
        <View style={styles.headerRow}>
          <ThemedText type="subtitle">History</ThemedText>
          {entries.length > 0 && (
            <Pressable
              onPress={handleClearAll}
              style={({ pressed }) => [styles.clearBtn, pressed && styles.pressed]}>
              <Icon name="trash" size={14} color={theme.danger} />
              <ThemedText type="label" themeColor="danger">
                CLEAR
              </ThemedText>
            </Pressable>
          )}
        </View>

        {/* Search */}
        <View style={[styles.searchBar, { backgroundColor: theme.surfaceInteractive, borderColor: theme.border }]}>
          <Icon name="search" size={16} color={theme.textTertiary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search translations…"
            placeholderTextColor={theme.textTertiary}
            style={[styles.searchInput, { color: theme.text }]}
            accessibilityLabel="Search history"
          />
          {query.length > 0 && (
            <Pressable onPress={() => setQuery('')} accessibilityLabel="Clear search">
              <Icon name="x" size={14} color={theme.textTertiary} />
            </Pressable>
          )}
        </View>
      </View>

      {/* List */}
      {filtered.length === 0 ? (
        <View style={styles.empty}>
          <Icon name="clock" size={32} color={theme.textTertiary} />
          <ThemedText type="default" themeColor="textSecondary" style={{ textAlign: 'center' }}>
            {query.length > 0
              ? 'No results for that search.'
              : 'No translations yet.\nStart signing to build your history.'}
          </ThemedText>
        </View>
      ) : (
        <ScrollView
          style={styles.list}
          contentContainerStyle={{ paddingBottom: insets.bottom + BottomTabInset + Spacing.four }}
          showsVerticalScrollIndicator={false}>
          {filtered.map((entry, idx) => (
            <HistoryRow
              key={entry.id}
              entry={entry}
              isCopied={copiedId === entry.id}
              isLast={idx === filtered.length - 1}
              onSpeak={() => handleSpeak(entry)}
              onCopy={() => { void handleCopy(entry); }}
              onDelete={() => handleDelete(entry.id)}
            />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function HistoryRow({
  entry,
  isCopied,
  isLast,
  onSpeak,
  onCopy,
  onDelete,
}: {
  entry: HistoryEntry;
  isCopied: boolean;
  isLast: boolean;
  onSpeak: () => void;
  onCopy: () => void;
  onDelete: () => void;
}) {
  const theme = useTheme();

  const time = new Date(entry.timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
  const date = new Date(entry.timestamp).toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  });

  return (
    <View style={[styles.row, !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: theme.border }]}>
      <View style={styles.rowMain}>
        <View style={styles.rowText}>
          <ThemedText type="default" style={{ fontWeight: '600' }}>{entry.text}</ThemedText>
          {entry.match?.entry && (
            <View style={styles.translations}>
              <ThemedText type="small" themeColor="textSecondary">
                {entry.match.entry.amharic}
              </ThemedText>
              <ThemedText type="label" themeColor="textTertiary">
                ·
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {entry.match.entry.oromo}
              </ThemedText>
            </View>
          )}
        </View>
        <ThemedText type="label" themeColor="textTertiary">
          {date}, {time}
        </ThemedText>
      </View>

      {/* Actions */}
      <View style={styles.rowActions}>
        <ActionBtn
          icon="volume-2"
          label="Speak"
          color={theme.textSecondary}
          onPress={onSpeak}
        />
        <ActionBtn
          icon={isCopied ? 'check' : 'copy'}
          label={isCopied ? 'Copied' : 'Copy'}
          color={isCopied ? theme.success : theme.textSecondary}
          onPress={onCopy}
        />
        <ActionBtn
          icon="trash"
          label="Delete"
          color={theme.danger}
          onPress={onDelete}
        />
      </View>
    </View>
  );
}

function ActionBtn({
  icon,
  label,
  color,
  onPress,
}: {
  icon: React.ComponentProps<typeof Icon>['name'];
  label: string;
  color: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionBtn,
        { backgroundColor: theme.surfaceInteractive },
        pressed && styles.pressed,
      ]}>
      <Icon name={icon} size={14} color={color} />
    </Pressable>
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
    gap: Spacing.three,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: MinTouchTarget,
    paddingHorizontal: Spacing.two,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.twoHalf,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    height: '100%',
  },
  list: {
    flex: 1,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  row: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.twoHalf,
    gap: Spacing.two,
  },
  rowMain: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
    justifyContent: 'space-between',
  },
  rowText: {
    flex: 1,
    gap: 3,
  },
  translations: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    flexWrap: 'wrap',
  },
  rowActions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  actionBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});

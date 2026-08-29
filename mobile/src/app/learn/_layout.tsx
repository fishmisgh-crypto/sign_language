import { Stack } from 'expo-router';

import { useTheme } from '@/hooks/use-theme';

/**
 * Learn is the one tab with depth: a dictionary list that opens into a single
 * sign. It needs a stack inside the tab so back navigation stays where the user
 * expects it.
 */
export default function LearnLayout() {
  const theme = useTheme();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.background },
      }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="[id]" options={{ presentation: 'card' }} />
    </Stack>
  );
}

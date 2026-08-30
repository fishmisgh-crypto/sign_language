import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import { DEFAULT_SETTINGS, SettingsStore } from './settings-store.ts';

beforeEach(() => {
  SettingsStore.reset();
});

test('SettingsStore initializes with defaults', () => {
  const settings = SettingsStore.get();
  assert.equal(settings.readingSpeed, DEFAULT_SETTINGS.readingSpeed);
  assert.equal(settings.speechLanguage, DEFAULT_SETTINGS.speechLanguage);
  assert.equal(settings.onboardingCompleted, false);
});

test('SettingsStore updates partial settings', () => {
  SettingsStore.update({ readingSpeed: 'quick', onboardingCompleted: true });
  const settings = SettingsStore.get();
  assert.equal(settings.readingSpeed, 'quick');
  assert.equal(settings.onboardingCompleted, true);
  // An untouched key keeps its value: `update` patches, it does not replace.
  assert.equal(settings.speechLanguage, DEFAULT_SETTINGS.speechLanguage);
});

test('SettingsStore reset restores defaults', () => {
  SettingsStore.update({ readingSpeed: 'relaxed' });
  assert.equal(SettingsStore.get().readingSpeed, 'relaxed');
  SettingsStore.reset();
  assert.equal(SettingsStore.get().readingSpeed, DEFAULT_SETTINGS.readingSpeed);
});

test('subscribers hear every change, starting with the current value', () => {
  const seen: string[] = [];
  const unsubscribe = SettingsStore.subscribe((s) => seen.push(s.readingSpeed));

  SettingsStore.update({ readingSpeed: 'quick' });
  SettingsStore.update({ readingSpeed: 'relaxed' });
  unsubscribe();
  SettingsStore.update({ readingSpeed: 'steady' });

  assert.deepEqual(seen, [DEFAULT_SETTINGS.readingSpeed, 'quick', 'relaxed']);
});

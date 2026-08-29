import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import { DEFAULT_SETTINGS, SettingsStore } from './settings-store.ts';

beforeEach(() => {
  SettingsStore.reset();
});

test('SettingsStore initializes with defaults', () => {
  const s = SettingsStore.get();
  assert.equal(s.minConfidence, DEFAULT_SETTINGS.minConfidence);
  assert.equal(s.speechLanguage, DEFAULT_SETTINGS.speechLanguage);
  assert.equal(s.onboardingCompleted, false);
});

test('SettingsStore updates partial settings', () => {
  SettingsStore.update({ minConfidence: 0.85, onboardingCompleted: true });
  const s = SettingsStore.get();
  assert.equal(s.minConfidence, 0.85);
  assert.equal(s.onboardingCompleted, true);
  assert.equal(s.speechLanguage, DEFAULT_SETTINGS.speechLanguage);
});

test('SettingsStore reset restores defaults', () => {
  SettingsStore.update({ minConfidence: 0.9 });
  assert.equal(SettingsStore.get().minConfidence, 0.9);
  SettingsStore.reset();
  assert.equal(SettingsStore.get().minConfidence, DEFAULT_SETTINGS.minConfidence);
});

import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import { HistoryStore } from './history-store.ts';

beforeEach(() => {
  HistoryStore.clear();
});

test('HistoryStore starts empty after clear', () => {
  assert.equal(HistoryStore.getEntries().length, 0);
});

test('HistoryStore adds entries and prepends recent', () => {
  HistoryStore.addEntry('WATER');
  HistoryStore.addEntry('HELLO');

  const entries = HistoryStore.getEntries();
  assert.equal(entries.length, 2);
  assert.equal(entries[0].text, 'HELLO');
  assert.equal(entries[1].text, 'WATER');
});

test('HistoryStore deletes specific entry', () => {
  const water = HistoryStore.addEntry('WATER');
  const hello = HistoryStore.addEntry('HELLO');

  HistoryStore.deleteEntry(water.id);
  const entries = HistoryStore.getEntries();
  assert.equal(entries.length, 1);
  assert.equal(entries[0].id, hello.id);
});

test('HistoryStore subscription notifies on mutation', () => {
  let callCount = 0;
  let lastLength = 0;

  const unsubscribe = HistoryStore.subscribe((entries) => {
    callCount += 1;
    lastLength = entries.length;
  });

  assert.equal(callCount, 1);
  assert.equal(lastLength, 0);

  HistoryStore.addEntry('TEST');
  assert.equal(callCount, 2);
  assert.equal(lastLength, 1);

  unsubscribe();
  HistoryStore.addEntry('ANOTHER');
  assert.equal(callCount, 2);
});

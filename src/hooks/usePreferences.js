import { useSyncExternalStore } from 'react';
import {
  DEFAULT_PREFERENCES, PREFERENCE_KEYS, observePreferenceWrites, readPreference, writePreference,
} from '../app/preferences.js';

const listeners = new Set();
const names = Object.keys(PREFERENCE_KEYS);
const legacyNames = new Set(['clockTheme', 'wordLanguage', 'ledStyle', 'ledShape', 'cursorGlow', 'cursorAnimation']);
let snapshot;

function storage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function getSnapshot() {
  if (!snapshot) {
    const source = storage();
    snapshot = Object.fromEntries(names.map(name => [name, readPreference(source, name)]));
  }
  return snapshot;
}

function publish(name, value) {
  if (getSnapshot()[name] === value) return;
  snapshot = { ...snapshot, [name]: value };
  listeners.forEach(listener => listener());
}

function notifyLegacy(source, name, value) {
  if (!legacyNames.has(name)) return;
  globalThis.dispatchEvent?.(new StorageEvent('storage', {
    key: PREFERENCE_KEYS[name], newValue: value, storageArea: source,
  }));
}

function handleStorage(event) {
  const source = storage();
  if (event.storageArea && event.storageArea !== source) return;
  for (const name of names) {
    if (event.key === null || event.key === PREFERENCE_KEYS[name]) {
      publish(name, readPreference(source, name));
      if (event.key === null) notifyLegacy(source, name, null);
    }
  }
}

function subscribe(listener) {
  listeners.add(listener);
  if (listeners.size === 1) globalThis.addEventListener?.('storage', handleStorage);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) globalThis.removeEventListener?.('storage', handleStorage);
  };
}

observePreferenceWrites((source, name, value) => {
  if (source !== storage()) return;
  publish(name, value);
  if (source && readPreference(source, name) === value) notifyLegacy(source, name, String(value));
});

function setPref(name, next) {
  const source = storage();
  const value = typeof next === 'function' ? next(getSnapshot()[name]) : next;
  const normalized = writePreference(source, name, value, { notify: false });
  publish(name, normalized);
  // The existing single-key hook listens only for storage events.
  if (legacyNames.has(name) && source && readPreference(source, name) === normalized) {
    notifyLegacy(source, name, String(normalized));
  }
}

export function usePreferences() {
  return [useSyncExternalStore(subscribe, getSnapshot, () => DEFAULT_PREFERENCES), setPref];
}

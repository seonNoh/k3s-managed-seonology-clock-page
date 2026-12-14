// STUB (W3 replaces): all persistent preferences as one object.
import { DEFAULT_PREFERENCES } from '../app/preferences.js';
export function usePreferences() { return [{ ...DEFAULT_PREFERENCES, designVersion: 'v2', uiLanguage: 'ko', timeZone: 'local', palette: 'sapphire', accent: '', uiZoom: '1', weatherEffect: 'auto', panelMode: 'panel' }, () => {}]; }

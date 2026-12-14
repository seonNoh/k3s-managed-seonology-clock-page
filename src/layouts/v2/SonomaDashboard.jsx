// STUB (W1 replaces): v2 shell.
import SettingsPanel from './SettingsPanel.jsx';
import SurfaceView from './SurfaceView.jsx';
import WeatherFxLayer from './WeatherFxLayer.jsx';
import { useWeatherSignal } from './useWeatherSignal.js';
import { paletteStyle } from './palette.js';
import './v2.css';

export default function SonomaDashboard({ prefs, setPref }) {
  const weather = useWeatherSignal();
  return (
    <main className="v2-root" data-color-mode={prefs.colorMode} style={paletteStyle(prefs)}>
      <WeatherFxLayer mode={prefs.weatherEffect} signal={weather} colorMode={prefs.colorMode} paused={false} />
      <SurfaceView id="briefing" lang={prefs.uiLanguage} colorMode={prefs.colorMode} onNavigate={() => {}} />
      <SettingsPanel prefs={prefs} setPref={setPref} section="palette" lang={prefs.uiLanguage} />
    </main>
  );
}

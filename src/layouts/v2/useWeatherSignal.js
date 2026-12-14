// STUB (W4 replaces): live weather signal shared by the menubar chip and the weather background effect.
// Returns { status: 'loading'|'ready'|'error', temperature, code, condition: 'clear'|'cloudy'|'rain'|'snow'|'typhoon'|null,
//           isDay, windSpeed, aqi, warningStorm, source: 'JMA'|'Open-Meteo'|null, place }
export function useWeatherSignal() {
  return { status: 'loading', temperature: null, code: null, condition: null, isDay: true, windSpeed: null, aqi: null, warningStorm: false, source: null, place: null };
}

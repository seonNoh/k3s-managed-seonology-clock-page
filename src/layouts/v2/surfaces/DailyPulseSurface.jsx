// The proposal's 'pulse' page combines the daily fortune and today in history
// (shared/clock-widgets.js renderDailyPulseHTML: "Fortune.jsx + TodayInHistory.jsx").
// Both production components are drawn as they are, one card each.
import Fortune from '../../../components/Fortune.jsx';
import TodayInHistory from '../../../components/TodayInHistory.jsx';

export default function DailyPulseSurface() {
  return (
    <div className="cw-brief-panel v2-pulse">
      <section className="ct-subcard"><Fortune /></section>
      <section className="ct-subcard"><TodayInHistory /></section>
    </div>
  );
}

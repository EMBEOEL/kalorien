'use client';

import { Icon } from '@/components/icon';
import { formatShortDate, lastDateKeys, todayKey } from '@/lib/date';
import { calculateTotals } from '@/lib/nutrition';
import type { Entry, Goal } from '@/lib/types';

type HistoryViewProps = {
  entries: Entry[];
  goal: Goal;
  onSelectDate: (date: string) => void;
};

export function HistoryView({ entries, goal, onSelectDate }: HistoryViewProps) {
  const week = lastDateKeys(7).map((date) => ({
    date,
    totals: calculateTotals(entries.filter((entry) => entry.consumedOn === date)),
  }));
  const month = lastDateKeys(30).reverse().map((date) => ({
    date,
    totals: calculateTotals(entries.filter((entry) => entry.consumedOn === date)),
  }));
  const weekTotal = week.reduce((sum, day) => sum + day.totals.calories, 0);
  const activeDays = week.filter((day) => day.totals.calories > 0);
  const average = activeDays.length ? Math.round(weekTotal / activeDays.length) : 0;
  const withinGoal = activeDays.filter((day) => day.totals.calories <= goal.dailyCalories).length;
  const maximum = Math.max(goal.dailyCalories, ...week.map((day) => day.totals.calories), 1);

  return (
    <div className="view-stack">
      <div className="view-heading">
        <div><span className="eyebrow">DEINE ENTWICKLUNG</span><h1>Verlauf</h1><p>Ein Blick auf deine Gewohnheiten der letzten Wochen.</p></div>
      </div>
      <section className="stats-grid" aria-label="Wochenstatistik">
        <article className="stat-card"><span className="stat-icon"><Icon name="chart" /></span><div><span>Ø an aktiven Tagen</span><strong>{average.toLocaleString('de-DE')} <small>kcal</small></strong></div></article>
        <article className="stat-card"><span className="stat-icon"><Icon name="flame" /></span><div><span>Summe in 7 Tagen</span><strong>{weekTotal.toLocaleString('de-DE')} <small>kcal</small></strong></div></article>
        <article className="stat-card"><span className="stat-icon"><Icon name="target" /></span><div><span>Im Tagesziel</span><strong>{withinGoal} <small>von {activeDays.length} Tagen</small></strong></div></article>
      </section>

      <section className="content-card chart-card">
        <div className="card-heading"><div><h2>Die letzten 7 Tage</h2><p>Kalorien pro Tag im Vergleich zu deinem Ziel</p></div><span className="legend"><i /> Tagesziel</span></div>
        <div className="bar-chart" aria-label="Balkendiagramm der letzten sieben Tage">
          <div className="goal-line" style={{ bottom: `${(goal.dailyCalories / maximum) * 100}%` }}><span>{goal.dailyCalories.toLocaleString('de-DE')} kcal</span></div>
          {week.map((day) => (
            <button type="button" className="bar-column" key={day.date} onClick={() => onSelectDate(day.date)} aria-label={`${formatShortDate(day.date)}: ${day.totals.calories} Kalorien`}>
              <span className="bar-value">{day.totals.calories > 0 ? `${(day.totals.calories / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })}k` : ''}</span>
              <span className="bar-track"><span className={`bar-fill ${day.totals.calories > goal.dailyCalories ? 'over-goal' : ''}`} style={{ height: `${Math.max((day.totals.calories / maximum) * 100, day.totals.calories > 0 ? 3 : 0)}%` }} /></span>
              <span className="bar-label">{new Date(`${day.date}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'short' }).slice(0, 2)}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="content-card">
        <div className="card-heading"><div><h2>Tägliche Übersicht</h2><p>Die letzten 30 Tage</p></div></div>
        <div className="history-list">
          {month.map((day) => (
            <button type="button" key={day.date} className="history-row" onClick={() => onSelectDate(day.date)}>
              <span className={`history-date ${day.date === todayKey() ? 'today' : ''}`}><Icon name="calendar" size={18} /><span>{formatShortDate(day.date)}{day.date === todayKey() && <small>Heute</small>}</span></span>
              <span className="history-macros">P {Math.round(day.totals.protein)} g · K {Math.round(day.totals.carbs)} g · F {Math.round(day.totals.fat)} g</span>
              <strong className={day.totals.calories > goal.dailyCalories ? 'text-over' : ''}>{day.totals.calories.toLocaleString('de-DE')} kcal</strong>
              <Icon name="right" size={17} />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

'use client';

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { AuthScreen } from '@/components/auth-screen';
import { EntryDialog } from '@/components/entry-dialog';
import { GoalsView } from '@/components/goals-view';
import { HistoryView } from '@/components/history-view';
import { Icon } from '@/components/icon';
import { api, ApiError, type AuthResponse, type EntriesResponse, type GoalResponse } from '@/lib/client-api';
import { formatDate, formatShortDate, shiftDateKey, todayKey } from '@/lib/date';
import { calculateTotals, formatMacro, MEAL_LABELS, MEAL_ORDER } from '@/lib/nutrition';
import type { BeforeInstallPromptEvent } from '@/lib/pwa';
import type { Entry, Goal, Meal, User } from '@/lib/types';

type View = 'day' | 'history' | 'goals';
type DialogState = { entry: Entry | null; meal: Meal } | null;

function suggestedMeal(): Meal {
  const hour = new Date().getHours();
  if (hour < 11) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 21) return 'dinner';
  return 'snack';
}

function subscribeToNetwork(callback: () => void): () => void {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function networkSnapshot(): boolean {
  return navigator.onLine;
}

function serverNetworkSnapshot(): boolean {
  return true;
}

export function KalorienApp() {
  const [user, setUser] = useState<User | null>(null);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const online = useSyncExternalStore(subscribeToNetwork, networkSnapshot, serverNetworkSnapshot);
  const [view, setView] = useState<View>('day');
  const [selectedDate, setSelectedDate] = useState(todayKey());
  const [dialog, setDialog] = useState<DialogState>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const synchronize = useCallback(async () => {
    setSyncing(true);
    try {
      const [entryData, goalData] = await Promise.all([
        api<EntriesResponse>('/api/entries'),
        api<GoalResponse>('/api/goal'),
      ]);
      setEntries(entryData.entries);
      setGoal(goalData.goal);
      setError('');
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.status === 401) {
        setUser(null);
        setGoal(null);
        setEntries([]);
      } else {
        setError(requestError instanceof Error ? requestError.message : 'Die Synchronisation ist fehlgeschlagen.');
      }
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function initialize() {
      try {
        const result = await api<AuthResponse>('/api/auth/me');
        if (cancelled) return;
        setUser(result.user);
        setGoal(result.goal);
        await synchronize();
      } catch (requestError) {
        if (!cancelled && !(requestError instanceof ApiError && requestError.status === 401)) {
          setError(requestError instanceof Error ? requestError.message : 'Die App konnte nicht geladen werden.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void initialize();
    return () => { cancelled = true; };
  }, [synchronize]);

  useEffect(() => {
    const handleOnline = () => {
      if (user) void synchronize();
    };
    const handleFocus = () => {
      if (user && navigator.onLine) void synchronize();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && user && navigator.onLine) void synchronize();
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [synchronize, user]);

  useEffect(() => {
    const handleInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstallPrompt(null);
      setNotice('Kalorien wurde installiert.');
    };
    window.addEventListener('beforeinstallprompt', handleInstallPrompt);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleInstallPrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(''), 3500);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const dayEntries = useMemo(
    () => entries.filter((entry) => entry.consumedOn === selectedDate),
    [entries, selectedDate],
  );
  const totals = useMemo(() => calculateTotals(dayEntries), [dayEntries]);
  const closeDialog = useCallback(() => setDialog(null), []);

  function authenticated(nextUser: User, nextGoal: Goal) {
    setUser(nextUser);
    setGoal(nextGoal);
    setEntries([]);
    setError('');
    void synchronize();
  }

  async function logout() {
    try {
      await api<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
      setGoal(null);
      setEntries([]);
      setView('day');
      setError('');
    }
  }

  function entrySaved(entry: Entry) {
    setEntries((current) => current.some((item) => item.id === entry.id)
      ? current.map((item) => item.id === entry.id ? entry : item)
      : [entry, ...current]);
    setSelectedDate(entry.consumedOn);
    setDialog(null);
    setNotice('Eintrag gespeichert und synchronisiert.');
  }

  async function removeEntry(entry: Entry) {
    if (!window.confirm(`„${entry.name}“ wirklich löschen?`)) return;
    setError('');
    try {
      await api<{ ok: boolean }>(`/api/entries/${entry.id}`, { method: 'DELETE' });
      setEntries((current) => current.filter((item) => item.id !== entry.id));
      setNotice('Eintrag gelöscht.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Der Eintrag konnte nicht gelöscht werden.');
    }
  }

  async function saveGoal(dailyCalories: number) {
    const result = await api<GoalResponse>('/api/goal', {
      method: 'PUT',
      body: JSON.stringify({ dailyCalories }),
    });
    setGoal(result.goal);
  }

  async function installApp() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') setInstallPrompt(null);
  }

  function selectDate(date: string) {
    setSelectedDate(date);
    setView('day');
  }

  if (loading) {
    return (
      <main className="loading-screen">
        <div className="brand"><span className="brand-mark"><Icon name="flame" size={25} /></span><span>kalorien<span className="brand-dot">.</span></span></div>
        <span className="spinner" />
        <p>Dein Tagebuch wird geladen …</p>
      </main>
    );
  }

  if (!user || !goal) {
    return (
      <>
        {error && <div className="global-error" role="alert">{error}<button type="button" onClick={() => setError('')} aria-label="Hinweis schließen"><Icon name="close" size={16} /></button></div>}
        <AuthScreen onAuthenticated={authenticated} />
      </>
    );
  }

  const firstName = user.displayName.trim().split(/\s+/)[0];
  const remaining = goal.dailyCalories - totals.calories;
  const progress = Math.min(100, Math.round((totals.calories / goal.dailyCalories) * 100));
  const circumference = 2 * Math.PI * 54;
  const macroEnergy = totals.protein * 4 + totals.carbs * 4 + totals.fat * 9;
  const macroShare = (grams: number, factor: number) => macroEnergy > 0 ? (grams * factor / macroEnergy) * 100 : 0;
  const isToday = selectedDate === todayKey();

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="container topbar-inner">
          <button type="button" className="brand brand-button" onClick={() => selectDate(todayKey())} aria-label="Zum heutigen Tag">
            <span className="brand-mark"><Icon name="flame" size={23} /></span>
            <span>kalorien<span className="brand-dot">.</span></span>
          </button>
          <div className="topbar-actions">
            <button type="button" className={`sync-pill ${online ? '' : 'is-offline'}`} onClick={() => void synchronize()} disabled={!online || syncing} title="Daten jetzt synchronisieren">
              <Icon name={online ? 'cloud' : 'offline'} size={17} />
              <span>{!online ? 'Offline' : syncing ? 'Sync …' : 'Synchronisiert'}</span>
            </button>
            <div className="user-chip"><span className="avatar">{user.displayName.slice(0, 1).toUpperCase()}</span><span>{firstName}</span></div>
            <button type="button" className="icon-button logout-button" onClick={() => void logout()} aria-label="Abmelden" title="Abmelden"><Icon name="logout" size={19} /></button>
          </div>
        </div>
      </header>

      <nav className="main-nav" aria-label="Hauptnavigation">
        <div className="container nav-inner">
          <button type="button" className={view === 'day' ? 'active' : ''} onClick={() => setView('day')}><Icon name="utensils" size={19} /><span>Tagebuch</span></button>
          <button type="button" className={view === 'history' ? 'active' : ''} onClick={() => setView('history')}><Icon name="chart" size={19} /><span>Verlauf</span></button>
          <button type="button" className={view === 'goals' ? 'active' : ''} onClick={() => setView('goals')}><Icon name="target" size={19} /><span>Ziele & Konto</span></button>
        </div>
      </nav>

      <main className="container app-main">
        {error && <div className="banner banner-error" role="alert"><span>{error}</span><button type="button" onClick={() => setError('')} aria-label="Fehlermeldung schließen"><Icon name="close" size={17} /></button></div>}
        {notice && <div className="banner banner-success" role="status"><Icon name="check" size={18} /><span>{notice}</span></div>}

        {view === 'day' && (
          <div className="view-stack">
            <section className="day-heading">
              <div><span className="eyebrow">{isToday ? 'DEIN HEUTIGER TAG' : 'DEIN TAGESBUCH'}</span><h1>{isToday ? `Guten Tag, ${firstName}.` : formatDate(selectedDate)}</h1><p>{isToday ? formatDate(selectedDate) : 'Deine erfassten Mahlzeiten im Überblick.'}</p></div>
              <button type="button" className="button button-primary add-entry-button" onClick={() => setDialog({ entry: null, meal: suggestedMeal() })} disabled={!online}><Icon name="plus" size={19} /> Eintrag hinzufügen</button>
            </section>

            <section className="summary-grid" aria-label="Tagesübersicht">
              <article className="calorie-summary">
                <div className="calorie-summary-top">
                  <div className="remaining-copy"><span>{remaining >= 0 ? 'Noch verfügbar' : 'Über dem Tagesziel'}</span><strong className={remaining < 0 ? 'text-over' : ''}>{Math.abs(remaining).toLocaleString('de-DE')} <small>kcal</small></strong><p>{remaining >= 0 ? `von ${goal.dailyCalories.toLocaleString('de-DE')} kcal Tagesziel` : `${Math.abs(remaining).toLocaleString('de-DE')} kcal über deinem Ziel`}</p></div>
                  <div className="progress-ring">
                    <svg viewBox="0 0 120 120" aria-hidden="true"><circle className="ring-track" cx="60" cy="60" r="54" /><circle className="ring-value" cx="60" cy="60" r="54" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - progress / 100)} /></svg>
                    <div><strong>{progress}%</strong><span>erreicht</span></div>
                  </div>
                </div>
                <div className="calorie-summary-footer"><span>Aufgenommen <strong>{totals.calories.toLocaleString('de-DE')} kcal</strong></span><span>Tagesziel <strong>{goal.dailyCalories.toLocaleString('de-DE')} kcal</strong></span></div>
              </article>

              <article className="content-card macro-summary">
                <div className="card-heading"><div><h2>Makros</h2><p>Anteil an der erfassten Makro-Energie</p></div><span className="macro-badge">Optional</span></div>
                <div className="macro-list">
                  <div className="macro-row"><span className="macro-dot protein" /><span>Protein</span><div className="macro-track"><span className="protein" style={{ width: `${macroShare(totals.protein, 4)}%` }} /></div><strong>{formatMacro(totals.protein)}</strong></div>
                  <div className="macro-row"><span className="macro-dot carbs" /><span>Kohlenhydrate</span><div className="macro-track"><span className="carbs" style={{ width: `${macroShare(totals.carbs, 4)}%` }} /></div><strong>{formatMacro(totals.carbs)}</strong></div>
                  <div className="macro-row"><span className="macro-dot fat" /><span>Fett</span><div className="macro-track"><span className="fat" style={{ width: `${macroShare(totals.fat, 9)}%` }} /></div><strong>{formatMacro(totals.fat)}</strong></div>
                </div>
                <p className="macro-hint">Erfasse Makros beim Eintrag, um deine Ernährung besser zu verstehen.</p>
              </article>
            </section>

            <section className="date-toolbar" aria-label="Datum auswählen">
              <div className="date-navigation">
                <button type="button" className="icon-button" onClick={() => setSelectedDate(shiftDateKey(selectedDate, -1))} aria-label="Vorheriger Tag"><Icon name="left" /></button>
                <label className="date-input"><Icon name="calendar" size={18} /><input type="date" value={selectedDate} max={todayKey()} onChange={(event) => event.target.value && setSelectedDate(event.target.value)} aria-label="Tagebuchdatum" /><span>{isToday ? 'Heute' : formatShortDate(selectedDate)}</span></label>
                <button type="button" className="icon-button" onClick={() => setSelectedDate(shiftDateKey(selectedDate, 1))} disabled={isToday} aria-label="Nächster Tag"><Icon name="right" /></button>
              </div>
              {!isToday && <button type="button" className="text-button" onClick={() => setSelectedDate(todayKey())}>Zurück zu heute</button>}
            </section>

            <section className="meals-section">
              <div className="section-heading"><h2>Mahlzeiten</h2><span>{dayEntries.length} {dayEntries.length === 1 ? 'Eintrag' : 'Einträge'}</span></div>
              <div className="meal-list">
                {MEAL_ORDER.map((meal) => {
                  const mealEntries = dayEntries.filter((entry) => entry.meal === meal);
                  const mealCalories = mealEntries.reduce((sum, entry) => sum + entry.calories, 0);
                  return (
                    <article className="content-card meal-card" key={meal}>
                      <div className="meal-header"><div><span className={`meal-icon ${meal}`}><Icon name="utensils" size={19} /></span><h3>{MEAL_LABELS[meal]}</h3><span className="meal-calories">{mealCalories > 0 ? `${mealCalories.toLocaleString('de-DE')} kcal` : 'Noch keine Einträge'}</span></div><button type="button" className="icon-button" onClick={() => setDialog({ entry: null, meal })} disabled={!online} aria-label={`${MEAL_LABELS[meal]} hinzufügen`}><Icon name="plus" size={19} /></button></div>
                      {mealEntries.length === 0 ? (
                        <button type="button" className="meal-empty" onClick={() => setDialog({ entry: null, meal })} disabled={!online}><Icon name="plus" size={16} /> {MEAL_LABELS[meal]} erfassen</button>
                      ) : (
                        <div className="entry-list">
                          {mealEntries.map((entry) => (
                            <div className="entry-row" key={entry.id}>
                              <span className="entry-time">{entry.consumedAt}</span>
                              <div className="entry-copy"><strong>{entry.name}</strong><span>{entry.protein > 0 || entry.carbs > 0 || entry.fat > 0 ? `P ${formatMacro(entry.protein)} · K ${formatMacro(entry.carbs)} · F ${formatMacro(entry.fat)}` : 'Keine Makros erfasst'}</span></div>
                              <strong className="entry-calories">{entry.calories.toLocaleString('de-DE')} <small>kcal</small></strong>
                              <div className="entry-actions"><button type="button" className="icon-button" onClick={() => setDialog({ entry, meal: entry.meal })} disabled={!online} aria-label={`${entry.name} bearbeiten`}><Icon name="edit" size={17} /></button><button type="button" className="icon-button delete-button" onClick={() => void removeEntry(entry)} disabled={!online} aria-label={`${entry.name} löschen`}><Icon name="trash" size={17} /></button></div>
                            </div>
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {view === 'history' && <HistoryView entries={entries} goal={goal} onSelectDate={selectDate} />}
        {view === 'goals' && <GoalsView user={user} goal={goal} online={online} syncing={syncing} installPrompt={installPrompt} onInstall={() => void installApp()} onSave={saveGoal} />}
      </main>

      <button type="button" className="mobile-add-fab" onClick={() => setDialog({ entry: null, meal: suggestedMeal() })} disabled={!online} aria-label="Eintrag hinzufügen"><Icon name="plus" size={25} /></button>
      {dialog && <EntryDialog key={dialog.entry?.id ?? `new-${dialog.meal}`} entry={dialog.entry} defaultDate={selectedDate} defaultMeal={dialog.meal} onClose={closeDialog} onSaved={entrySaved} />}
    </div>
  );
}

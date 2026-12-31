'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityDialog } from '@/components/activity-dialog';
import { DrinkDialog } from '@/components/drink-dialog';
import { EntryDialog } from '@/components/entry-dialog';
import { FoodDialog } from '@/components/food-dialog';
import { FoodsView } from '@/components/foods-view';
import { GoalsView } from '@/components/goals-view';
import { HistoryView } from '@/components/history-view';
import { Icon } from '@/components/icon';
import { formatDate, formatShortDate, shiftDateKey, todayKey } from '@/lib/date';
import { calculateRemainingCalories, calculateRemainingWater, calculateTotals, formatMacro, MEAL_LABELS, MEAL_ORDER } from '@/lib/nutrition';
import type { BeforeInstallPromptEvent } from '@/lib/pwa';
import type { Activity, Drink, Entry, Food, Meal } from '@/lib/types';
import { useOfflineData } from '@/lib/use-offline-data';

type View = 'day' | 'foods' | 'history' | 'goals';
type EntryDialogState = { entry: Entry | null; meal: Meal; template?: Food | null } | null;
type ActivityDialogState = { activity: Activity | null } | null;
type DrinkDialogState = { drink: Drink | null } | null;
type FoodDialogState = { food: Food | null } | null;

function suggestedMeal(): Meal {
  const hour = new Date().getHours();
  if (hour < 11) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 21) return 'dinner';
  return 'snack';
}

function entryDetails(entry: Entry): string {
  const details: string[] = [];
  if (entry.protein > 0 || entry.carbs > 0 || entry.fat > 0) {
    details.push(`P ${formatMacro(entry.protein)} · K ${formatMacro(entry.carbs)} · F ${formatMacro(entry.fat)}`);
  }
  if (entry.waterMl > 0) details.push(`Wasser ${entry.waterMl.toLocaleString('de-DE')} ml`);
  return details.length > 0 ? details.join(' · ') : 'Keine Zusatzangaben';
}

export function KalorienApp() {
  const {
    settings,
    entries,
    activities,
    drinks,
    foods,
    loading,
    error: storageError,
    clearError,
    refresh,
    saveEntry: persistEntry,
    removeEntry: deleteEntry,
    saveActivity: persistActivity,
    removeActivity: deleteActivity,
    saveDrink: persistDrink,
    removeDrink: deleteDrink,
    saveFood: persistFood,
    removeFood: deleteFood,
    saveSettings: persistSettings,
    exportData,
    importData,
  } = useOfflineData();
  const [view, setView] = useState<View>('day');
  const [selectedDate, setSelectedDate] = useState(todayKey());
  const [entryDialog, setEntryDialog] = useState<EntryDialogState>(null);
  const [activityDialog, setActivityDialog] = useState<ActivityDialogState>(null);
  const [drinkDialog, setDrinkDialog] = useState<DrinkDialogState>(null);
  const [foodDialog, setFoodDialog] = useState<FoodDialogState>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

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
    const handleFocus = () => void refresh();
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [refresh]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(''), 3500);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const dayEntries = useMemo(
    () => entries
      .filter((entry) => entry.consumedOn === selectedDate)
      .sort((first, second) => first.consumedAt.localeCompare(second.consumedAt) || first.createdAt.localeCompare(second.createdAt)),
    [entries, selectedDate],
  );
  const dayActivities = useMemo(
    () => activities
      .filter((activity) => activity.performedOn === selectedDate)
      .sort((first, second) => first.performedAt.localeCompare(second.performedAt) || first.createdAt.localeCompare(second.createdAt)),
    [activities, selectedDate],
  );
  const dayDrinks = useMemo(
    () => drinks
      .filter((drink) => drink.consumedOn === selectedDate)
      .sort((first, second) => first.consumedAt.localeCompare(second.consumedAt) || first.createdAt.localeCompare(second.createdAt)),
    [drinks, selectedDate],
  );
  const totals = useMemo(() => calculateTotals(dayEntries), [dayEntries]);
  const trainingCalories = useMemo(
    () => dayActivities.reduce((sum, activity) => sum + activity.calories, 0),
    [dayActivities],
  );
  const drinkMl = useMemo(() => dayDrinks.reduce((sum, drink) => sum + drink.amountMl, 0), [dayDrinks]);
  const foodWaterMl = useMemo(() => dayEntries.reduce((sum, entry) => sum + (entry.waterMl ?? 0), 0), [dayEntries]);
  const closeEntryDialog = useCallback(() => setEntryDialog(null), []);
  const closeActivityDialog = useCallback(() => setActivityDialog(null), []);
  const closeDrinkDialog = useCallback(() => setDrinkDialog(null), []);
  const closeFoodDialog = useCallback(() => setFoodDialog(null), []);

  function entrySaved(entry: Entry) {
    setSelectedDate(entry.consumedOn);
    setEntryDialog(null);
    setNotice('Eintrag lokal gespeichert.');
  }

  function activitySaved(activity: Activity) {
    setSelectedDate(activity.performedOn);
    setActivityDialog(null);
    setNotice('Training lokal gespeichert.');
  }

  function drinkSaved(drink: Drink) {
    setSelectedDate(drink.consumedOn);
    setDrinkDialog(null);
    setNotice('Getränk lokal gespeichert.');
  }

  function foodSaved(food: Food) {
    setFoodDialog(null);
    setNotice(`„${food.name}“ lokal gespeichert.`);
  }

  function useFood(food: Food) {
    setEntryDialog({ entry: null, meal: suggestedMeal(), template: food });
    setView('day');
  }

  async function removeEntry(entry: Entry) {
    if (!window.confirm(`„${entry.name}“ wirklich löschen?`)) return;
    setError('');
    try {
      await deleteEntry(entry.id);
      setNotice('Eintrag gelöscht.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Der Eintrag konnte nicht gelöscht werden.');
    }
  }

  async function removeActivity(activity: Activity) {
    if (!window.confirm(`„${activity.name}“ wirklich löschen?`)) return;
    setError('');
    try {
      await deleteActivity(activity.id);
      setNotice('Training gelöscht.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Das Training konnte nicht gelöscht werden.');
    }
  }

  async function removeDrink(drink: Drink) {
    if (!window.confirm(`„${drink.name}“ wirklich löschen?`)) return;
    setError('');
    try {
      await deleteDrink(drink.id);
      setNotice('Getränk gelöscht.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Das Getränk konnte nicht gelöscht werden.');
    }
  }

  async function removeFood(food: Food) {
    if (!window.confirm(`„${food.name}“ wirklich aus dem Katalog löschen?`)) return;
    setError('');
    try {
      await deleteFood(food.id);
      setNotice('Lebensmittel gelöscht.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Das Lebensmittel konnte nicht gelöscht werden.');
    }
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
        <p>Deine lokalen Daten werden geladen …</p>
      </main>
    );
  }

  const firstName = settings.displayName.trim().split(/\s+/)[0];
  const remaining = calculateRemainingCalories(settings.dailyCalories, totals.calories, trainingCalories);
  const formattedRemaining = `${remaining < 0 ? '−' : ''}${Math.abs(remaining).toLocaleString('de-DE')}`;
  const netCalories = totals.calories - trainingCalories;
  const progress = Math.min(100, Math.round((Math.max(0, netCalories) / settings.dailyCalories) * 100));
  const remainingWater = calculateRemainingWater(settings.dailyWaterMl, drinkMl, foodWaterMl);
  const formattedRemainingWater = `${remainingWater < 0 ? '−' : ''}${Math.abs(remainingWater).toLocaleString('de-DE')}`;
  const totalWaterMl = drinkMl + foodWaterMl;
  const waterProgress = Math.min(100, Math.round((Math.max(0, totalWaterMl) / settings.dailyWaterMl) * 100));
  const circumference = 2 * Math.PI * 54;
  const macroEnergy = totals.protein * 4 + totals.carbs * 4 + totals.fat * 9;
  const macroShare = (grams: number, factor: number) => macroEnergy > 0 ? (grams * factor / macroEnergy) * 100 : 0;
  const isToday = selectedDate === todayKey();
  const visibleError = error || storageError;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="container topbar-inner">
          <button type="button" className="brand brand-button" onClick={() => selectDate(todayKey())} aria-label="Zum heutigen Tag">
            <span className="brand-mark"><Icon name="flame" size={23} /></span>
            <span>kalorien<span className="brand-dot">.</span></span>
          </button>
          <div className="topbar-actions">
            <span className="sync-pill" title="Alle Daten liegen lokal in diesem Browser"><Icon name="database" size={17} /><span>Lokal gespeichert</span></span>
            {firstName && <div className="user-chip"><span className="avatar">{firstName.slice(0, 1).toUpperCase()}</span><span>{firstName}</span></div>}
          </div>
        </div>
      </header>

      <nav className="main-nav" aria-label="Hauptnavigation">
        <div className="container nav-inner">
          <button type="button" className={view === 'day' ? 'active' : ''} onClick={() => setView('day')}><Icon name="utensils" size={19} /><span>Tagebuch</span></button>
          <button type="button" className={view === 'foods' ? 'active' : ''} onClick={() => setView('foods')}><Icon name="search" size={19} /><span>Lebensmittel</span></button>
          <button type="button" className={view === 'history' ? 'active' : ''} onClick={() => setView('history')}><Icon name="chart" size={19} /><span>Verlauf</span></button>
          <button type="button" className={view === 'goals' ? 'active' : ''} onClick={() => setView('goals')}><Icon name="target" size={19} /><span>Ziele & Daten</span></button>
        </div>
      </nav>

      <main className="container app-main">
        {visibleError && <div className="banner banner-error" role="alert"><span>{visibleError}</span><button type="button" onClick={() => { setError(''); clearError(); }} aria-label="Fehlermeldung schließen"><Icon name="close" size={17} /></button></div>}
        {notice && <div className="banner banner-success" role="status"><Icon name="check" size={18} /><span>{notice}</span></div>}

        {view === 'day' && (
          <div className="view-stack">
            <section className="day-heading">
              <div><span className="eyebrow">{isToday ? 'DEIN HEUTIGER TAG' : 'DEIN TAGESBUCH'}</span><h1>{isToday ? (firstName ? `Guten Tag, ${firstName}.` : 'Guten Tag.') : formatDate(selectedDate)}</h1><p>{isToday ? formatDate(selectedDate) : 'Deine Mahlzeiten, Getränke und Aktivitäten im Überblick.'}</p></div>
              <button type="button" className="button button-primary add-entry-button" onClick={() => setEntryDialog({ entry: null, meal: suggestedMeal() })}><Icon name="plus" size={19} /> Eintrag hinzufügen</button>
            </section>

            <section className="summary-grid" aria-label="Tagesübersicht">
              <article className="calorie-summary">
                <div className="calorie-summary-top">
                  <div className="remaining-copy"><span>{remaining >= 0 ? 'Noch verfügbar' : 'Über dem Tagesziel'}</span><strong className={remaining < 0 ? 'text-over' : ''}>{formattedRemaining} <small>kcal</small></strong><p>{remaining >= 0 ? `${trainingCalories.toLocaleString('de-DE')} kcal Training sind eingerechnet.` : 'Verzehr minus Training liegt über deinem Tagesziel.'}</p></div>
                  <div className="progress-ring">
                    <svg viewBox="0 0 120 120" aria-hidden="true"><circle className="ring-track" cx="60" cy="60" r="54" /><circle className="ring-value" cx="60" cy="60" r="54" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - progress / 100)} /></svg>
                    <div><strong>{progress}%</strong><span>Netto-Ziel</span></div>
                  </div>
                </div>
                <div className="calorie-summary-footer"><span>Verzehr <strong>{totals.calories.toLocaleString('de-DE')} kcal</strong></span><span>Training <strong>+{trainingCalories.toLocaleString('de-DE')} kcal</strong></span><span>Bedarf <strong>{settings.dailyCalories.toLocaleString('de-DE')} kcal</strong></span></div>
              </article>

              <article className="content-card macro-summary">
                <div className="card-heading"><div><h2>Makros</h2><p>Anteil an der erfassten Makro-Energie</p></div><span className="macro-badge">Optional</span></div>
                <div className="macro-list">
                  <div className="macro-row"><span className="macro-dot protein" /><span>Protein</span><div className="macro-track"><span className="protein" style={{ width: `${macroShare(totals.protein, 4)}%` }} /></div><strong>{formatMacro(totals.protein)}</strong></div>
                  <div className="macro-row"><span className="macro-dot carbs" /><span>Kohlenhydrate</span><div className="macro-track"><span className="carbs" style={{ width: `${macroShare(totals.carbs, 4)}%` }} /></div><strong>{formatMacro(totals.carbs)}</strong></div>
                  <div className="macro-row"><span className="macro-dot fat" /><span>Fett</span><div className="macro-track"><span className="fat" style={{ width: `${macroShare(totals.fat, 9)}%` }} /></div><strong>{formatMacro(totals.fat)}</strong></div>
                </div>
                <p className="macro-hint">Bedarf − Verzehr + Training = verbleibende Kalorien.</p>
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

            <section className="meals-section training-section">
              <div className="section-heading"><h2>Training</h2><span>{trainingCalories.toLocaleString('de-DE')} kcal gutgeschrieben</span></div>
              <article className="content-card meal-card">
                <div className="meal-header"><div><span className="meal-icon lunch"><Icon name="chart" size={19} /></span><h3>Sport & Bewegung</h3><span className="meal-calories">{dayActivities.length === 0 ? 'Noch keine Aktivitäten' : `${dayActivities.length} ${dayActivities.length === 1 ? 'Eintrag' : 'Einträge'}`}</span></div><button type="button" className="icon-button" onClick={() => setActivityDialog({ activity: null })} aria-label="Training hinzufügen"><Icon name="plus" size={19} /></button></div>
                {dayActivities.length === 0 ? (
                  <button type="button" className="meal-empty" onClick={() => setActivityDialog({ activity: null })}><Icon name="plus" size={16} /> Training erfassen</button>
                ) : (
                  <div className="entry-list">
                    {dayActivities.map((activity) => (
                      <div className="entry-row" key={activity.id}>
                        <span className="entry-time">{activity.performedAt}</span>
                        <div className="entry-copy"><strong>{activity.name}</strong><span>{activity.durationMinutes ? `${activity.durationMinutes} Minuten` : 'Ohne Dauerangabe'}</span></div>
                        <strong className="entry-calories activity-calories">+{activity.calories.toLocaleString('de-DE')} <small>kcal</small></strong>
                        <div className="entry-actions"><button type="button" className="icon-button" onClick={() => setActivityDialog({ activity })} aria-label={`${activity.name} bearbeiten`}><Icon name="edit" size={17} /></button><button type="button" className="icon-button delete-button" onClick={() => void removeActivity(activity)} aria-label={`${activity.name} löschen`}><Icon name="trash" size={17} /></button></div>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            </section>

            <section className="meals-section water-section">
              <div className="section-heading"><h2>Wasser</h2><span>{totalWaterMl.toLocaleString('de-DE')} von {settings.dailyWaterMl.toLocaleString('de-DE')} ml</span></div>
              <article className="content-card water-card">
                <div className="water-card-heading">
                  <div><span className="eyebrow">WASSERBILANZ</span><h3 className={remainingWater < 0 ? 'text-over' : ''}>{formattedRemainingWater} <small>ml</small></h3><p>{remainingWater >= 0 ? 'verbleibend' : 'über deinem Wasserziel'}</p></div>
                  <span className="water-icon"><Icon name="drop" size={27} /></span>
                </div>
                <div className="water-track" role="progressbar" aria-label="Wasserziel erreicht" aria-valuemin={0} aria-valuemax={100} aria-valuenow={waterProgress}><span style={{ width: `${waterProgress}%` }} /></div>
                <div className="water-stats"><span>Getränke<strong>{drinkMl.toLocaleString('de-DE')} ml</strong></span><span>Lebensmittel<strong>{foodWaterMl.toLocaleString('de-DE')} ml</strong></span><span>Ziel<strong>{settings.dailyWaterMl.toLocaleString('de-DE')} ml</strong></span></div>
                <p className="water-formula">Wasserziel − Getränke − Flüssigkeit aus Lebensmitteln = verbleibende Menge.</p>
              </article>
              <article className="content-card meal-card water-drink-card">
                <div className="meal-header"><div><span className="meal-icon water"><Icon name="drop" size={19} /></span><h3>Getränke</h3><span className="meal-calories">{dayDrinks.length === 0 ? 'Noch keine Getränke' : `${dayDrinks.length} ${dayDrinks.length === 1 ? 'Eintrag' : 'Einträge'}`}</span></div><button type="button" className="icon-button" onClick={() => setDrinkDialog({ drink: null })} aria-label="Getränk hinzufügen"><Icon name="plus" size={19} /></button></div>
                {dayDrinks.length === 0 ? (
                  <button type="button" className="meal-empty" onClick={() => setDrinkDialog({ drink: null })}><Icon name="plus" size={16} /> Getränk erfassen</button>
                ) : (
                  <div className="entry-list">
                    {dayDrinks.map((drink) => (
                      <div className="entry-row" key={drink.id}>
                        <span className="entry-time">{drink.consumedAt}</span>
                        <div className="entry-copy"><strong>{drink.name}</strong><span>Getränk</span></div>
                        <strong className="entry-calories water-amount">{drink.amountMl.toLocaleString('de-DE')} <small>ml</small></strong>
                        <div className="entry-actions"><button type="button" className="icon-button" onClick={() => setDrinkDialog({ drink })} aria-label={`${drink.name} bearbeiten`}><Icon name="edit" size={17} /></button><button type="button" className="icon-button delete-button" onClick={() => void removeDrink(drink)} aria-label={`${drink.name} löschen`}><Icon name="trash" size={17} /></button></div>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            </section>

            <section className="meals-section">
              <div className="section-heading"><h2>Mahlzeiten</h2><span>{dayEntries.length} {dayEntries.length === 1 ? 'Eintrag' : 'Einträge'}</span></div>
              <div className="meal-list">
                {MEAL_ORDER.map((meal) => {
                  const mealEntries = dayEntries.filter((entry) => entry.meal === meal);
                  const mealCalories = mealEntries.reduce((sum, entry) => sum + entry.calories, 0);
                  return (
                    <article className="content-card meal-card" key={meal}>
                      <div className="meal-header"><div><span className={`meal-icon ${meal}`}><Icon name="utensils" size={19} /></span><h3>{MEAL_LABELS[meal]}</h3><span className="meal-calories">{mealCalories > 0 ? `${mealCalories.toLocaleString('de-DE')} kcal` : 'Noch keine Einträge'}</span></div><button type="button" className="icon-button" onClick={() => setEntryDialog({ entry: null, meal })} aria-label={`${MEAL_LABELS[meal]} hinzufügen`}><Icon name="plus" size={19} /></button></div>
                      {mealEntries.length === 0 ? (
                        <button type="button" className="meal-empty" onClick={() => setEntryDialog({ entry: null, meal })}><Icon name="plus" size={16} /> {MEAL_LABELS[meal]} erfassen</button>
                      ) : (
                        <div className="entry-list">
                          {mealEntries.map((entry) => (
                            <div className="entry-row" key={entry.id}>
                              <span className="entry-time">{entry.consumedAt}</span>
                              <div className="entry-copy"><strong>{entry.name}</strong><span>{entryDetails(entry)}</span></div>
                              <strong className="entry-calories">{entry.calories.toLocaleString('de-DE')} <small>kcal</small></strong>
                              <div className="entry-actions"><button type="button" className="icon-button" onClick={() => setEntryDialog({ entry, meal: entry.meal })} aria-label={`${entry.name} bearbeiten`}><Icon name="edit" size={17} /></button><button type="button" className="icon-button delete-button" onClick={() => void removeEntry(entry)} aria-label={`${entry.name} löschen`}><Icon name="trash" size={17} /></button></div>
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

        {view === 'foods' && <FoodsView foods={foods} onCreate={() => setFoodDialog({ food: null })} onEdit={(food) => setFoodDialog({ food })} onDelete={(food) => void removeFood(food)} onUse={useFood} />}
        {view === 'history' && <HistoryView entries={entries} dailyCalories={settings.dailyCalories} onSelectDate={selectDate} />}
        {view === 'goals' && <GoalsView settings={settings} installPrompt={installPrompt} onInstall={() => void installApp()} onSave={persistSettings} onExport={exportData} onImport={importData} />}
      </main>

      {view !== 'foods' && <button type="button" className="mobile-add-fab" onClick={() => setEntryDialog({ entry: null, meal: suggestedMeal() })} aria-label="Eintrag hinzufügen"><Icon name="plus" size={25} /></button>}
      {entryDialog && <EntryDialog key={entryDialog.entry?.id ?? entryDialog.template?.id ?? `new-${entryDialog.meal}`} entry={entryDialog.entry} defaultDate={selectedDate} defaultMeal={entryDialog.meal} template={entryDialog.template ?? null} onClose={closeEntryDialog} onSave={persistEntry} onSaved={entrySaved} />}
      {activityDialog && <ActivityDialog key={activityDialog.activity?.id ?? 'new'} activity={activityDialog.activity} defaultDate={selectedDate} onClose={closeActivityDialog} onSave={persistActivity} onSaved={activitySaved} />}
      {drinkDialog && <DrinkDialog key={drinkDialog.drink?.id ?? 'new'} drink={drinkDialog.drink} defaultDate={selectedDate} onClose={closeDrinkDialog} onSave={persistDrink} onSaved={drinkSaved} />}
      {foodDialog && <FoodDialog key={foodDialog.food?.id ?? 'new'} food={foodDialog.food} onClose={closeFoodDialog} onSave={persistFood} onSaved={foodSaved} />}
    </div>
  );
}

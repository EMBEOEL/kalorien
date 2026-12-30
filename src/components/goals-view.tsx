'use client';

import { useState, type FormEvent } from 'react';
import { Icon } from '@/components/icon';
import type { BeforeInstallPromptEvent } from '@/lib/pwa';
import type { Goal, User } from '@/lib/types';

type GoalsViewProps = {
  user: User;
  goal: Goal;
  online: boolean;
  syncing: boolean;
  installPrompt: BeforeInstallPromptEvent | null;
  onInstall: () => void;
  onSave: (dailyCalories: number) => Promise<void>;
};

export function GoalsView({ user, goal, online, syncing, installPrompt, onInstall, onSave }: GoalsViewProps) {
  const [dailyCalories, setDailyCalories] = useState(String(goal.dailyCalories));
  const [renderedGoal, setRenderedGoal] = useState(goal.dailyCalories);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  if (renderedGoal !== goal.dailyCalories) {
    setRenderedGoal(goal.dailyCalories);
    setDailyCalories(String(goal.dailyCalories));
    setSaved(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      await onSave(Number(dailyCalories));
      setSaved(true);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Das Ziel konnte nicht gespeichert werden.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="view-stack">
      <div className="view-heading"><div><span className="eyebrow">PERSÖNLICH EINSTELLEN</span><h1>Ziele & Konto</h1><p>Deine App, passend zu deinem Alltag.</p></div></div>
      <div className="settings-grid">
        <section className="content-card settings-card">
          <span className="settings-icon"><Icon name="target" size={24} /></span>
          <div className="card-heading"><div><h2>Tägliches Kalorienziel</h2><p>Diese Menge dient als Orientierung für jeden Tag.</p></div></div>
          <form onSubmit={submit} className="form-stack">
            <label className="field"><span>Dein Tagesziel</span><div className="input-suffix input-suffix-large"><input type="number" value={dailyCalories} onChange={(event) => { setDailyCalories(event.target.value); setSaved(false); }} min={500} max={20000} step={1} required /><span>kcal</span></div></label>
            <div className="goal-presets" aria-label="Schnellauswahl">
              {[1500, 1800, 2000, 2500].map((value) => <button key={value} type="button" className={Number(dailyCalories) === value ? 'active' : ''} onClick={() => { setDailyCalories(String(value)); setSaved(false); }}>{value.toLocaleString('de-DE')}</button>)}
            </div>
            {error && <div className="form-error" role="alert">{error}</div>}
            {saved && <div className="form-success" role="status"><Icon name="check" size={17} /> Tagesziel synchronisiert.</div>}
            <button className="button button-primary" type="submit" disabled={saving || !online}>{saving ? 'Speichern …' : 'Ziel speichern'}</button>
          </form>
          <p className="settings-note">Dein tatsächlicher Bedarf hängt unter anderem von Körper, Aktivität und Zielen ab. Lass dich bei Unsicherheit medizinisch oder ernährungsfachlich beraten.</p>
        </section>

        <div className="settings-side">
          <section className="content-card settings-card">
            <span className="settings-icon"><Icon name="cloud" size={24} /></span>
            <div className="card-heading"><div><h2>Synchronisation</h2><p>Ein Konto, überall aktueller Stand.</p></div></div>
            <div className={`sync-detail ${online ? '' : 'is-offline'}`}><span className="status-dot" /><div><strong>{!online ? 'Offline' : syncing ? 'Synchronisieren …' : 'Alles synchronisiert'}</strong><span>{online ? 'Änderungen werden beim Öffnen und bei jeder Eingabe aktualisiert.' : 'Verbinde dich mit dem Internet, um Daten zu laden oder zu speichern.'}</span></div></div>
          </section>

          <section className="content-card settings-card">
            <span className="settings-icon"><Icon name="download" size={24} /></span>
            <div className="card-heading"><div><h2>App installieren</h2><p>Nutze Kalorien wie eine native App auf Laptop und Android.</p></div></div>
            {installPrompt ? <button className="button button-secondary" type="button" onClick={onInstall}><Icon name="download" size={18} /> Jetzt installieren</button> : <p className="settings-note">Öffne das Browsermenü und wähle „App installieren“ oder „Zum Startbildschirm hinzufügen“.</p>}
          </section>

          <section className="content-card settings-card account-card">
            <span className="settings-icon"><span className="avatar">{user.displayName.slice(0, 1).toUpperCase()}</span></span>
            <div className="card-heading"><div><h2>{user.displayName}</h2><p>{user.email}</p></div></div>
            <span className="account-badge"><Icon name="check" size={14} /> Konto aktiv</span>
          </section>
        </div>
      </div>
    </div>
  );
}

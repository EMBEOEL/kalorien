'use client';

import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Icon } from '@/components/icon';
import { todayKey } from '@/lib/date';
import type { BeforeInstallPromptEvent } from '@/lib/pwa';
import type { ImportResult, Settings, SettingsInput } from '@/lib/types';

type GoalsViewProps = {
  settings: Settings;
  installPrompt: BeforeInstallPromptEvent | null;
  onInstall: () => void;
  onSave: (input: SettingsInput) => Promise<Settings>;
  onExport: () => Promise<string>;
  onImport: (text: string) => Promise<ImportResult>;
};

export function GoalsView({ settings, installPrompt, onInstall, onSave, onExport, onImport }: GoalsViewProps) {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [dataError, setDataError] = useState('');
  const [dataNotice, setDataNotice] = useState('');
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  function setFormValue(name: string, value: string) {
    const input = formRef.current?.elements.namedItem(name) as HTMLInputElement | null;
    if (input) input.value = value;
    setSaved(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      await onSave({
        displayName: String(formData.get('displayName') ?? ''),
        dailyCalories: Number(formData.get('dailyCalories')),
        dailyWaterMl: Number(formData.get('dailyWaterMl')),
      });
      setSaved(true);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Die Einstellungen konnten nicht gespeichert werden.');
    } finally {
      setSaving(false);
    }
  }

  async function exportData() {
    setExporting(true);
    setDataError('');
    setDataNotice('');
    try {
      const json = await onExport();
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `kalorien-${todayKey()}.json`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      setDataNotice('Die Sicherungsdatei wurde erstellt.');
    } catch (requestError) {
      setDataError(requestError instanceof Error ? requestError.message : 'Der Export ist fehlgeschlagen.');
    } finally {
      setExporting(false);
    }
  }

  async function importData(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setImporting(true);
    setDataError('');
    setDataNotice('');
    try {
      if (!window.confirm(`Daten aus „${file.name}“ mit den lokalen Daten zusammenführen? Bei gleicher ID gewinnt die jüngere Änderung.`)) return;
      const result = await onImport(await file.text());
      setDataNotice(`Import abgeschlossen: ${result.entries} Einträge, ${result.activities} Trainingseinträge, ${result.drinks} Getränke, ${result.foods} Lebensmittel, Einstellungen ${result.settings ? 'übernommen' : 'unverändert'}.`);
    } catch (requestError) {
      setDataError(requestError instanceof Error ? requestError.message : 'Der Import ist fehlgeschlagen.');
    } finally {
      setImporting(false);
      input.value = '';
    }
  }

  return (
    <div className="view-stack">
      <div className="view-heading"><div><span className="eyebrow">PERSÖNLICH EINSTELLEN</span><h1>Ziele & Daten</h1><p>Deine App, deine Daten, deine Sicherungsdateien.</p></div></div>
      <div className="settings-grid">
        <section className="content-card settings-card">
          <span className="settings-icon"><Icon name="target" size={24} /></span>
          <div className="card-heading"><div><h2>Profil und Tagesziele</h2><p>Diese Angaben bleiben lokal auf diesem Gerät.</p></div></div>
          <form key={settings.updatedAt} ref={formRef} onSubmit={submit} onChange={() => setSaved(false)} className="form-stack">
            <label className="field"><span>Name <small>optional</small></span><input name="displayName" defaultValue={settings.displayName} placeholder="Wie sollen wir dich begrüßen?" maxLength={60} /></label>
            <label className="field"><span>Dein Tagesziel</span><div className="input-suffix input-suffix-large"><input name="dailyCalories" type="number" defaultValue={settings.dailyCalories} min={500} max={20000} step={1} required /><span>kcal</span></div></label>
            <div className="goal-presets" aria-label="Schnellauswahl">
              {[1500, 1800, 2000, 2500].map((value) => <button key={value} type="button" onClick={() => setFormValue('dailyCalories', String(value))}>{value.toLocaleString('de-DE')}</button>)}
            </div>
            <label className="field"><span>Dein Wasserziel</span><div className="input-suffix input-suffix-large"><input name="dailyWaterMl" type="number" defaultValue={settings.dailyWaterMl} min={100} max={10000} step={1} required /><span>ml</span></div></label>
            {error && <div className="form-error" role="alert">{error}</div>}
            {saved && <div className="form-success" role="status"><Icon name="check" size={17} /> Lokal gespeichert.</div>}
            <button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Speichern …' : 'Einstellungen speichern'}</button>
          </form>
          <p className="settings-note">Dein tatsächlicher Bedarf hängt unter anderem von Körper, Aktivität und Zielen ab. Lass dich bei Unsicherheit medizinisch oder ernährungsfachlich beraten.</p>
        </section>

        <div className="settings-side">
          <section className="content-card settings-card">
            <span className="settings-icon"><Icon name="database" size={24} /></span>
            <div className="card-heading"><div><h2>Lokale Speicherung</h2><p>Keine Anmeldung und kein Server nötig.</p></div></div>
            <div className="sync-detail"><span className="status-dot" /><div><strong>Nur auf diesem Gerät</strong><span>Änderungen werden sofort in der lokalen Browser-Datenbank gespeichert.</span></div></div>
          </section>

          <section className="content-card settings-card">
            <span className="settings-icon"><Icon name="download" size={24} /></span>
            <div className="card-heading"><div><h2>Import & Export</h2><p>Sichern oder Daten auf ein anderes Gerät übertragen.</p></div></div>
            <p className="settings-note">Beim Import werden Datensätze zusammengeführt. Bei gleicher ID gewinnt die jüngere Änderung; Löschungen werden mitübertragen.</p>
            <div className="data-actions">
              <button className="button button-secondary" type="button" onClick={() => void exportData()} disabled={exporting || importing}><Icon name="download" size={18} />{exporting ? 'Exportieren …' : 'JSON exportieren'}</button>
              <button className="button button-secondary" type="button" onClick={() => fileInput.current?.click()} disabled={importing || exporting}><Icon name="upload" size={18} />{importing ? 'Importieren …' : 'JSON importieren'}</button>
              <input ref={fileInput} type="file" accept="application/json,.json" onChange={(event) => void importData(event)} hidden />
            </div>
            {dataError && <div className="form-error data-message" role="alert">{dataError}</div>}
            {dataNotice && <div className="form-success data-message" role="status"><Icon name="check" size={17} />{dataNotice}</div>}
          </section>

          <section className="content-card settings-card">
            <span className="settings-icon"><Icon name="download" size={24} /></span>
            <div className="card-heading"><div><h2>App installieren</h2><p>Nutze Kalorien wie eine native App auf Laptop und Android.</p></div></div>
            {installPrompt ? <button className="button button-secondary" type="button" onClick={onInstall}><Icon name="download" size={18} /> Jetzt installieren</button> : <p className="settings-note">Öffne das Browsermenü und wähle „App installieren“ oder „Zum Startbildschirm hinzufügen“.</p>}
          </section>
        </div>
      </div>
    </div>
  );
}

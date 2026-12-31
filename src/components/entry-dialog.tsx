'use client';

import { useEffect, useState, type FormEvent, type MouseEvent } from 'react';
import { Icon } from '@/components/icon';
import { currentTime, todayKey } from '@/lib/date';
import { MEAL_LABELS, MEAL_ORDER } from '@/lib/nutrition';
import type { Entry, EntryInput, Food, Meal } from '@/lib/types';
import { entrySchema } from '@/lib/validation';

type EntryDialogProps = {
  entry: Entry | null;
  defaultDate: string;
  defaultMeal: Meal;
  template: Food | null;
  onClose: () => void;
  onSave: (input: EntryInput, existing: Entry | null) => Promise<Entry>;
  onSaved: (entry: Entry) => void;
};

export function EntryDialog({ entry, defaultDate, defaultMeal, template, onClose, onSave, onSaved }: EntryDialogProps) {
  const [name, setName] = useState(entry?.name ?? template?.name ?? '');
  const [calories, setCalories] = useState(entry ? String(entry.calories) : template ? String(template.calories) : '');
  const [protein, setProtein] = useState(entry ? String(entry.protein) : template ? String(template.protein) : '');
  const [carbs, setCarbs] = useState(entry ? String(entry.carbs) : template ? String(template.carbs) : '');
  const [fat, setFat] = useState(entry ? String(entry.fat) : template ? String(template.fat) : '');
  const [waterMl, setWaterMl] = useState(entry?.waterMl ? String(entry.waterMl) : template?.waterMl ? String(template.waterMl) : '');
  const [meal, setMeal] = useState<Meal>(entry?.meal ?? defaultMeal);
  const [consumedOn, setConsumedOn] = useState(entry?.consumedOn ?? defaultDate);
  const [consumedAt, setConsumedAt] = useState(entry?.consumedAt ?? currentTime());
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [onClose, submitting]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    const parsed = entrySchema.safeParse({
      name,
      calories: Number(calories),
      protein: Number(protein || 0),
      carbs: Number(carbs || 0),
      fat: Number(fat || 0),
      waterMl: Number(waterMl || 0),
      meal,
      consumedOn,
      consumedAt,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Bitte prüfe deine Eingaben.');
      setSubmitting(false);
      return;
    }
    try {
      onSaved(await onSave(parsed.data, entry));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Der Eintrag konnte nicht gespeichert werden.');
      setSubmitting(false);
    }
  }

  function closeFromBackdrop(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget && !submitting) onClose();
  }

  return (
    <div className="dialog-backdrop" onMouseDown={closeFromBackdrop}>
      <section className="entry-dialog" role="dialog" aria-modal="true" aria-labelledby="entry-dialog-title">
        <div className="dialog-header">
          <div>
            <span className="eyebrow">{entry ? 'EINTRAG BEARBEITEN' : 'NEUER EINTRAG'}</span>
            <h2 id="entry-dialog-title">{entry ? 'Was hat sich geändert?' : 'Was hast du gegessen?'}</h2>
          </div>
          <button className="icon-button" type="button" onClick={onClose} disabled={submitting} aria-label="Dialog schließen"><Icon name="close" /></button>
        </div>
        <form onSubmit={submit} className="form-stack">
          {template && !entry && <div className="form-success"><Icon name="check" size={17} /> Vorlage „{template.name}“ übernommen: Werte pro {template.portion}. Du kannst alle Angaben anpassen.</div>}
          <label className="field">
            <span>Bezeichnung</span>
            <input value={name} onChange={(event) => setName(event.target.value)} placeholder="z. B. Haferflocken mit Beeren" maxLength={120} required autoFocus />
          </label>
          <div className="form-grid form-grid-two">
            <label className="field">
              <span>Kalorien</span>
              <div className="input-suffix"><input type="number" value={calories} onChange={(event) => setCalories(event.target.value)} placeholder="0" min={0} max={100000} step={1} required /><span>kcal</span></div>
            </label>
            <label className="field">
              <span>Mahlzeit</span>
              <select value={meal} onChange={(event) => setMeal(event.target.value as Meal)}>
                {MEAL_ORDER.map((item) => <option key={item} value={item}>{MEAL_LABELS[item]}</option>)}
              </select>
            </label>
          </div>
          <fieldset className="macro-fieldset">
            <legend>Makros <span>optional</span></legend>
            <div className="form-grid form-grid-three">
              <label className="field"><span>Protein</span><div className="input-suffix"><input type="number" value={protein} onChange={(event) => setProtein(event.target.value)} placeholder="0" min={0} max={10000} step={0.1} /><span>g</span></div></label>
              <label className="field"><span>Kohlenhydrate</span><div className="input-suffix"><input type="number" value={carbs} onChange={(event) => setCarbs(event.target.value)} placeholder="0" min={0} max={10000} step={0.1} /><span>g</span></div></label>
              <label className="field"><span>Fett</span><div className="input-suffix"><input type="number" value={fat} onChange={(event) => setFat(event.target.value)} placeholder="0" min={0} max={10000} step={0.1} /><span>g</span></div></label>
            </div>
          </fieldset>
          <label className="field"><span>Flüssigkeit aus diesem Lebensmittel <small>optional</small></span><div className="input-suffix"><input type="number" value={waterMl} onChange={(event) => setWaterMl(event.target.value)} placeholder="0" min={0} max={10000} step={1} /><span>ml</span></div></label>
          <p className="settings-note">Zum Beispiel bei Suppe, Obst oder anderen wasserreichen Lebensmitteln. Die Menge wird in deiner Wasserbilanz berücksichtigt.</p>
          <div className="form-grid form-grid-two">
            <label className="field"><span>Datum</span><input type="date" value={consumedOn} max={todayKey()} onChange={(event) => setConsumedOn(event.target.value)} required /></label>
            <label className="field"><span>Uhrzeit</span><input type="time" value={consumedAt} onChange={(event) => setConsumedAt(event.target.value)} required /></label>
          </div>
          {error && <div className="form-error" role="alert">{error}</div>}
          <div className="dialog-actions">
            <button className="button button-secondary" type="button" onClick={onClose} disabled={submitting}>Abbrechen</button>
            <button className="button button-primary" type="submit" disabled={submitting}><Icon name="check" size={18} />{submitting ? 'Speichern …' : 'Lokal speichern'}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

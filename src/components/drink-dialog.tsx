'use client';

import { useEffect, useState, type FormEvent, type MouseEvent } from 'react';
import { Icon } from '@/components/icon';
import { currentTime, todayKey } from '@/lib/date';
import type { Drink, DrinkInput } from '@/lib/types';
import { drinkSchema } from '@/lib/validation';

type DrinkDialogProps = {
  drink: Drink | null;
  defaultDate: string;
  onClose: () => void;
  onSave: (input: DrinkInput, existing: Drink | null) => Promise<Drink>;
  onSaved: (drink: Drink) => void;
};

export function DrinkDialog({ drink, defaultDate, onClose, onSave, onSaved }: DrinkDialogProps) {
  const [name, setName] = useState(drink?.name ?? 'Wasser');
  const [amountMl, setAmountMl] = useState(drink ? String(drink.amountMl) : '');
  const [consumedOn, setConsumedOn] = useState(drink?.consumedOn ?? defaultDate);
  const [consumedAt, setConsumedAt] = useState(drink?.consumedAt ?? currentTime());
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
    const parsed = drinkSchema.safeParse({
      name,
      amountMl: Number(amountMl),
      consumedOn,
      consumedAt,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Bitte prüfe deine Eingaben.');
      setSubmitting(false);
      return;
    }
    try {
      onSaved(await onSave(parsed.data, drink));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Das Getränk konnte nicht gespeichert werden.');
      setSubmitting(false);
    }
  }

  function closeFromBackdrop(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget && !submitting) onClose();
  }

  return (
    <div className="dialog-backdrop" onMouseDown={closeFromBackdrop}>
      <section className="entry-dialog" role="dialog" aria-modal="true" aria-labelledby="drink-dialog-title">
        <div className="dialog-header">
          <div><span className="eyebrow">{drink ? 'GETRÄNK BEARBEITEN' : 'NEUES GETRÄNK'}</span><h2 id="drink-dialog-title">Getränk erfassen</h2></div>
          <button className="icon-button" type="button" onClick={onClose} disabled={submitting} aria-label="Dialog schließen"><Icon name="close" /></button>
        </div>
        <form onSubmit={submit} className="form-stack">
          <label className="field"><span>Getränk</span><input value={name} onChange={(event) => setName(event.target.value)} placeholder="z. B. Wasser, Tee oder Kaffee" maxLength={120} required autoFocus /></label>
          <label className="field"><span>Menge</span><div className="input-suffix input-suffix-large"><input type="number" value={amountMl} onChange={(event) => setAmountMl(event.target.value)} placeholder="0" min={1} max={10000} step={1} required /><span>ml</span></div></label>
          <div className="goal-presets" aria-label="Schnellauswahl der Menge">
            {[200, 300, 500].map((value) => <button key={value} type="button" className={Number(amountMl) === value ? 'active' : ''} onClick={() => setAmountMl(String(value))}>{value} ml</button>)}
          </div>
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

'use client';

import { useEffect, useState, type FormEvent, type MouseEvent } from 'react';
import { Icon } from '@/components/icon';
import { currentTime, todayKey } from '@/lib/date';
import type { Activity, ActivityInput } from '@/lib/types';
import { activitySchema } from '@/lib/validation';

type ActivityDialogProps = {
  activity: Activity | null;
  defaultDate: string;
  onClose: () => void;
  onSave: (input: ActivityInput, existing: Activity | null) => Promise<Activity>;
  onSaved: (activity: Activity) => void;
};

export function ActivityDialog({ activity, defaultDate, onClose, onSave, onSaved }: ActivityDialogProps) {
  const [name, setName] = useState(activity?.name ?? '');
  const [calories, setCalories] = useState(activity ? String(activity.calories) : '');
  const [duration, setDuration] = useState(activity?.durationMinutes ? String(activity.durationMinutes) : '');
  const [performedOn, setPerformedOn] = useState(activity?.performedOn ?? defaultDate);
  const [performedAt, setPerformedAt] = useState(activity?.performedAt ?? currentTime());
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
    const parsed = activitySchema.safeParse({
      name,
      calories: Number(calories),
      durationMinutes: duration ? Number(duration) : null,
      performedOn,
      performedAt,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Bitte prüfe deine Eingaben.');
      setSubmitting(false);
      return;
    }
    try {
      onSaved(await onSave(parsed.data, activity));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Das Training konnte nicht gespeichert werden.');
      setSubmitting(false);
    }
  }

  function closeFromBackdrop(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget && !submitting) onClose();
  }

  return (
    <div className="dialog-backdrop" onMouseDown={closeFromBackdrop}>
      <section className="entry-dialog" role="dialog" aria-modal="true" aria-labelledby="activity-dialog-title">
        <div className="dialog-header">
          <div><span className="eyebrow">{activity ? 'TRAINING BEARBEITEN' : 'NEUES TRAINING'}</span><h2 id="activity-dialog-title">Bewegung erfassen</h2></div>
          <button className="icon-button" type="button" onClick={onClose} disabled={submitting} aria-label="Dialog schließen"><Icon name="close" /></button>
        </div>
        <form onSubmit={submit} className="form-stack">
          <label className="field"><span>Sportart</span><input value={name} onChange={(event) => setName(event.target.value)} placeholder="z. B. Radfahren, Schwimmen oder Spazieren" maxLength={120} required autoFocus /></label>
          <div className="form-grid form-grid-two">
            <label className="field"><span>Kalorienverbrauch</span><div className="input-suffix"><input type="number" value={calories} onChange={(event) => setCalories(event.target.value)} placeholder="0" min={0} max={100000} step={1} required /><span>kcal</span></div></label>
            <label className="field"><span>Dauer <small>optional</small></span><div className="input-suffix"><input type="number" value={duration} onChange={(event) => setDuration(event.target.value)} placeholder="0" min={1} max={1440} step={1} /><span>min</span></div></label>
          </div>
          <p className="settings-note">Übernimm den Verbrauch beispielsweise aus deiner Sportuhr oder schätze ihn selbst ein.</p>
          <div className="form-grid form-grid-two">
            <label className="field"><span>Datum</span><input type="date" value={performedOn} max={todayKey()} onChange={(event) => setPerformedOn(event.target.value)} required /></label>
            <label className="field"><span>Uhrzeit</span><input type="time" value={performedAt} onChange={(event) => setPerformedAt(event.target.value)} required /></label>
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

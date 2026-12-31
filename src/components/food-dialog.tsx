'use client';

import { useEffect, useState, type FormEvent, type MouseEvent } from 'react';
import { Icon } from '@/components/icon';
import { FOOD_CATEGORIES, type Food, type FoodInput } from '@/lib/types';
import { foodSchema } from '@/lib/validation';

type FoodDialogProps = {
  food: Food | null;
  onClose: () => void;
  onSave: (input: FoodInput, existing: Food | null) => Promise<Food>;
  onSaved: (food: Food) => void;
};

export function FoodDialog({ food, onClose, onSave, onSaved }: FoodDialogProps) {
  const [name, setName] = useState(food?.name ?? '');
  const [category, setCategory] = useState(food?.category ?? FOOD_CATEGORIES[0]);
  const [portion, setPortion] = useState(food?.portion ?? '');
  const [calories, setCalories] = useState(food ? String(food.calories) : '');
  const [protein, setProtein] = useState(food ? String(food.protein) : '');
  const [carbs, setCarbs] = useState(food ? String(food.carbs) : '');
  const [fat, setFat] = useState(food ? String(food.fat) : '');
  const [waterMl, setWaterMl] = useState(food?.waterMl ? String(food.waterMl) : '');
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
    const parsed = foodSchema.safeParse({
      name,
      category,
      portion,
      calories: Number(calories),
      protein: Number(protein || 0),
      carbs: Number(carbs || 0),
      fat: Number(fat || 0),
      waterMl: Number(waterMl || 0),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Bitte prüfe deine Eingaben.');
      setSubmitting(false);
      return;
    }
    try {
      onSaved(await onSave(parsed.data, food));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Das Lebensmittel konnte nicht gespeichert werden.');
      setSubmitting(false);
    }
  }

  function closeFromBackdrop(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget && !submitting) onClose();
  }

  const categories = food && !FOOD_CATEGORIES.includes(food.category as (typeof FOOD_CATEGORIES)[number])
    ? [food.category, ...FOOD_CATEGORIES]
    : FOOD_CATEGORIES;

  return (
    <div className="dialog-backdrop" onMouseDown={closeFromBackdrop}>
      <section className="entry-dialog" role="dialog" aria-modal="true" aria-labelledby="food-dialog-title">
        <div className="dialog-header">
          <div><span className="eyebrow">{food ? 'LEBENSMITTEL BEARBEITEN' : 'NEUES LEBENSMITTEL'}</span><h2 id="food-dialog-title">Vorlage anlegen</h2></div>
          <button className="icon-button" type="button" onClick={onClose} disabled={submitting} aria-label="Dialog schließen"><Icon name="close" /></button>
        </div>
        <form onSubmit={submit} className="form-stack">
          <label className="field"><span>Name</span><input value={name} onChange={(event) => setName(event.target.value)} placeholder="z. B. Apfel, Reis oder Joghurt" maxLength={120} required autoFocus /></label>
          <div className="form-grid form-grid-two">
            <label className="field"><span>Kategorie</span><select value={category} onChange={(event) => setCategory(event.target.value)}>{categories.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
            <label className="field"><span>Portionsbezeichnung</span><input value={portion} onChange={(event) => setPortion(event.target.value)} placeholder="z. B. 100 g oder 1 Glas (250 ml)" maxLength={80} required /></label>
          </div>
          <p className="settings-note">Alle Nährwerte und die Flüssigkeitsmenge beziehen sich auf diese eine Portion.</p>
          <div className="form-grid form-grid-two">
            <label className="field"><span>Kalorien pro Portion</span><div className="input-suffix"><input type="number" value={calories} onChange={(event) => setCalories(event.target.value)} placeholder="0" min={0} max={100000} step={1} required /><span>kcal</span></div></label>
            <label className="field"><span>Wasser pro Portion</span><div className="input-suffix"><input type="number" value={waterMl} onChange={(event) => setWaterMl(event.target.value)} placeholder="0" min={0} max={10000} step={1} /><span>ml</span></div></label>
          </div>
          <fieldset className="macro-fieldset">
            <legend>Makros pro Portion <span>optional</span></legend>
            <div className="form-grid form-grid-three">
              <label className="field"><span>Protein</span><div className="input-suffix"><input type="number" value={protein} onChange={(event) => setProtein(event.target.value)} placeholder="0" min={0} max={10000} step={0.1} /><span>g</span></div></label>
              <label className="field"><span>Kohlenhydrate</span><div className="input-suffix"><input type="number" value={carbs} onChange={(event) => setCarbs(event.target.value)} placeholder="0" min={0} max={10000} step={0.1} /><span>g</span></div></label>
              <label className="field"><span>Fett</span><div className="input-suffix"><input type="number" value={fat} onChange={(event) => setFat(event.target.value)} placeholder="0" min={0} max={10000} step={0.1} /><span>g</span></div></label>
            </div>
          </fieldset>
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

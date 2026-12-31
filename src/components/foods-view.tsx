'use client';

import { useMemo, useState } from 'react';
import { Icon } from '@/components/icon';
import { formatMacro } from '@/lib/nutrition';
import { FOOD_CATEGORIES, type Food } from '@/lib/types';

type FoodsViewProps = {
  foods: Food[];
  onCreate: () => void;
  onEdit: (food: Food) => void;
  onDelete: (food: Food) => void;
  onUse: (food: Food) => void;
};

export function FoodsView({ foods, onCreate, onEdit, onDelete, onUse }: FoodsViewProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const categories = useMemo(
    () => Array.from(new Set([...FOOD_CATEGORIES, ...foods.map((food) => food.category)])).sort((first, second) => first.localeCompare(second, 'de')),
    [foods],
  );
  const filteredFoods = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('de-DE');
    return foods
      .filter((food) => category === 'all' || food.category === category)
      .filter((food) => !normalizedQuery || food.name.toLocaleLowerCase('de-DE').includes(normalizedQuery))
      .sort((first, second) => first.name.localeCompare(second.name, 'de'));
  }, [foods, query, category]);

  return (
    <div className="view-stack">
      <div className="view-heading">
        <div><span className="eyebrow">DEINE VORLAGEN</span><h1>Lebensmittelkatalog</h1><p>Nährwerte und Wassergehalt einmal anlegen, später schnell übernehmen.</p></div>
        <button type="button" className="button button-primary add-entry-button" onClick={onCreate}><Icon name="plus" size={19} /> Lebensmittel hinzufügen</button>
      </div>

      <section className="content-card food-toolbar" aria-label="Lebensmittel filtern">
        <label className="food-search"><Icon name="search" size={19} /><span className="visually-hidden">Lebensmittel nach Name suchen</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Lebensmittel nach Name suchen …" /></label>
        <label className="food-category-filter"><span>Kategorie</span><select value={category} onChange={(event) => setCategory(event.target.value)}><option value="all">Alle Kategorien</option>{categories.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
      </section>

      <div className="section-heading"><h2>{filteredFoods.length} {filteredFoods.length === 1 ? 'Lebensmittel' : 'Lebensmittel'}</h2>{(query || category !== 'all') && <button type="button" className="text-button" onClick={() => { setQuery(''); setCategory('all'); }}>Filter zurücksetzen</button>}</div>

      {foods.length === 0 ? (
        <section className="content-card food-empty">
          <span className="settings-icon"><Icon name="utensils" size={25} /></span>
          <h2>Noch keine Lebensmittelvorlagen</h2>
          <p>Lege dein erstes Lebensmittel mit Portion, Nährwerten und Wassergehalt an.</p>
          <button type="button" className="button button-primary" onClick={onCreate}><Icon name="plus" size={18} /> Erstes Lebensmittel anlegen</button>
        </section>
      ) : filteredFoods.length === 0 ? (
        <section className="content-card food-empty"><h2>Keine passenden Lebensmittel</h2><p>Ändere den Suchbegriff oder wähle eine andere Kategorie.</p><button type="button" className="button button-secondary" onClick={() => { setQuery(''); setCategory('all'); }}>Filter zurücksetzen</button></section>
      ) : (
        <section className="food-grid" aria-label="Lebensmittelvorlagen">
          {filteredFoods.map((food) => (
            <article className="content-card food-card" key={food.id}>
              <div className="food-card-top"><span className="food-category">{food.category}</span><div className="entry-actions"><button type="button" className="icon-button" onClick={() => onEdit(food)} aria-label={`${food.name} bearbeiten`}><Icon name="edit" size={17} /></button><button type="button" className="icon-button delete-button" onClick={() => onDelete(food)} aria-label={`${food.name} löschen`}><Icon name="trash" size={17} /></button></div></div>
              <h2>{food.name}</h2>
              <p className="food-portion">Werte pro {food.portion}</p>
              <div className="food-nutrients"><span><strong>{food.calories.toLocaleString('de-DE')}</strong> kcal</span><span><strong>{food.waterMl.toLocaleString('de-DE')}</strong> ml Wasser</span></div>
              <p className="food-macros">P {formatMacro(food.protein)} · K {formatMacro(food.carbs)} · F {formatMacro(food.fat)}</p>
              <button type="button" className="button button-secondary button-full" onClick={() => onUse(food)}><Icon name="plus" size={17} /> Ins Tagebuch übernehmen</button>
            </article>
          ))}
        </section>
      )}

      <button type="button" className="mobile-add-fab" onClick={onCreate} aria-label="Lebensmittel hinzufügen"><Icon name="plus" size={25} /></button>
    </div>
  );
}

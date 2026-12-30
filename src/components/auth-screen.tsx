'use client';

import { useState, type FormEvent } from 'react';
import { Icon } from '@/components/icon';
import { api, type AuthResponse } from '@/lib/client-api';
import type { Goal, User } from '@/lib/types';

type AuthScreenProps = {
  onAuthenticated: (user: User, goal: Goal) => void;
};

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const result = await api<AuthResponse>(`/api/auth/${mode}`, {
        method: 'POST',
        body: JSON.stringify(mode === 'register' ? { displayName, email, password } : { email, password }),
      });
      onAuthenticated(result.user, result.goal);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Die Anmeldung ist fehlgeschlagen.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-layout">
      <section className="auth-hero">
        <div className="brand brand-light">
          <span className="brand-mark"><Icon name="flame" size={25} /></span>
          <span>kalorien<span className="brand-dot">.</span></span>
        </div>
        <div className="auth-hero-copy">
          <span className="eyebrow eyebrow-light">DEIN ALLTAG. DEIN ZIEL.</span>
          <h1>Iss bewusst.<br />Lebe leichter.</h1>
          <p>Behalte Kalorien und Makros im Blick – unterwegs auf dem Smartphone und entspannt am Laptop.</p>
          <ul className="hero-benefits">
            <li><Icon name="check" size={18} /> Schnelles Erfassen in wenigen Sekunden</li>
            <li><Icon name="check" size={18} /> Persönliche Tagesziele und Auswertungen</li>
            <li><Icon name="check" size={18} /> Sicherer Sync auf all deinen Geräten</li>
          </ul>
        </div>
        <div className="hero-preview" aria-hidden="true">
          <div className="preview-top"><span>Heutige Bilanz</span><Icon name="flame" size={20} /></div>
          <strong>1.450 <small>/ 2.000 kcal</small></strong>
          <div className="preview-track"><span /></div>
          <div className="preview-macros"><span>Protein <b>86 g</b></span><span>Carbs <b>164 g</b></span><span>Fett <b>48 g</b></span></div>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <div className="auth-mobile-brand brand">
            <span className="brand-mark"><Icon name="flame" size={24} /></span>
            <span>kalorien<span className="brand-dot">.</span></span>
          </div>
          <span className="eyebrow">WILLKOMMEN</span>
          <h2>{mode === 'login' ? 'Schön, dich zu sehen.' : 'Leg direkt los.'}</h2>
          <p className="auth-subtitle">
            {mode === 'login' ? 'Melde dich an, um mit deinem Tagebuch fortzufahren.' : 'Erstelle dein persönliches Kalorien-Konto.'}
          </p>

          <div className="auth-tabs" role="tablist" aria-label="Anmeldung oder Registrierung">
            <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError(''); }}>Anmelden</button>
            <button type="button" role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'active' : ''} onClick={() => { setMode('register'); setError(''); }}>Registrieren</button>
          </div>

          <form className="form-stack" onSubmit={submit}>
            {mode === 'register' && (
              <label className="field">
                <span>Name</span>
                <input value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="Wie dürfen wir dich nennen?" autoComplete="name" minLength={2} maxLength={60} required autoFocus />
              </label>
            )}
            <label className="field">
              <span>E-Mail-Adresse</span>
              <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@beispiel.de" autoComplete="email" required autoFocus={mode === 'login'} />
            </label>
            <label className="field">
              <span>Passwort</span>
              <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder={mode === 'register' ? 'Mindestens 8 Zeichen' : 'Dein Passwort'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={mode === 'register' ? 8 : 1} maxLength={128} required />
            </label>
            {error && <div className="form-error" role="alert">{error}</div>}
            <button className="button button-primary button-full" type="submit" disabled={submitting}>
              {submitting ? 'Einen Moment …' : mode === 'login' ? 'Anmelden' : 'Konto erstellen'}
              {!submitting && <Icon name="arrow" size={18} />}
            </button>
          </form>
          <p className="auth-footnote"><Icon name="cloud" size={16} /> Deine Einträge werden sicher mit deinem Konto synchronisiert.</p>
        </div>
      </section>
    </main>
  );
}

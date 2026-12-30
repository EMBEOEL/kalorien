import { describe, expect, it } from 'vitest';
import { createToken, hashPassword, hashToken, verifyPassword } from '@/lib/auth';

describe('Passwort-Hashing', () => {
  it('prüft das richtige Passwort und lehnt ein falsches ab', () => {
    const stored = hashPassword('sicheres-passwort');
    expect(stored).not.toContain('sicheres-passwort');
    expect(verifyPassword('sicheres-passwort', stored)).toBe(true);
    expect(verifyPassword('falsches-passwort', stored)).toBe(false);
  });

  it('verwendet für gleiche Passwörter unterschiedliche Salts', () => {
    expect(hashPassword('sicheres-passwort')).not.toBe(hashPassword('sicheres-passwort'));
  });

  it('behandelt beschädigte Hashes als ungültig', () => {
    expect(verifyPassword('passwort', 'beschädigt')).toBe(false);
  });
});

describe('Session-Token', () => {
  it('erzeugt eindeutige Tokens und deterministische Hashes', () => {
    const first = createToken();
    const second = createToken();
    expect(first).not.toBe(second);
    expect(first.length).toBeGreaterThan(40);
    expect(hashToken(first)).toBe(hashToken(first));
    expect(hashToken(first)).not.toBe(hashToken(second));
    expect(hashToken(first)).toMatch(/^[a-f0-9]{64}$/);
  });
});

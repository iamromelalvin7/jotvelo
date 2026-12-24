import { prefsForFocus } from '@/domain/prefs';
import { sampleWorkspace } from '@/domain/sample';

const base = sampleWorkspace('2026-12-24').mobilePrefs;

describe('onboarding', () => {
  it('Skip only marks onboarding done', () => {
    expect(prefsForFocus({ ...base, onboarded: false }, [])).toEqual({ ...base, onboarded: true });
  });

  it('moves chosen sections first, unhides them, and fills 1–4 shortcuts', () => {
    const p = prefsForFocus({ ...base, hidden: ['habits'], onboarded: false }, ['habits', 'journal']);
    expect(p.sections.slice(0, 2)).toEqual(['habits', 'reflection']);
    expect(new Set(p.sections)).toEqual(new Set(base.sections));
    expect(p.hidden).not.toContain('habits');
    expect(p.quick.slice(0, 2)).toEqual(['habit', 'journal']);
    expect(p.quick.length).toBeLessThanOrEqual(4);
    expect(new Set(p.quick).size).toBe(p.quick.length);
    expect(p.onboarded).toBe(true);
  });
});

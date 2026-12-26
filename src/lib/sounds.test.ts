import { describe, expect, it } from 'vitest';
import {
  AUTO_PROFILES,
  isSoundProfileId,
  previewSoundProfile,
  resolveSoundProfile,
  SOUND_PROFILE_GROUPS,
} from './sounds';

describe('sound profiles', () => {
  it('lists every picker profile in groups', () => {
    const ids = SOUND_PROFILE_GROUPS.flatMap((group) => group.profiles.map((profile) => profile.id));
    expect(ids).toEqual([
      'click',
      'thock',
      'typewriter',
      'pop',
      'beep',
      'osu',
      'hitmarker',
      'sine',
      'triangle',
      'square',
      'sawtooth',
      'pentatonic',
      'whole-tone',
    ]);
    for (const id of ids) expect(isSoundProfileId(id)).toBe(true);
    expect(isSoundProfileId('auto')).toBe(true);
    expect(isSoundProfileId('nope')).toBe(false);
  });

  it('resolves auto by difficulty and named profiles directly', () => {
    expect(resolveSoundProfile('auto', 'normal')).toBe(AUTO_PROFILES.normal);
    expect(resolveSoundProfile('auto', 'expert')).toBe(AUTO_PROFILES.expert);
    expect(resolveSoundProfile('auto', 'master')).toBe(AUTO_PROFILES.master);
    expect(resolveSoundProfile('thock', 'normal').label).toBe('Thock (Creams)');
    expect(resolveSoundProfile(undefined, 'normal')).toBe(AUTO_PROFILES.normal);
  });

  it('gives every profile distinct key, wrong, and correct cues', () => {
    const profiles = SOUND_PROFILE_GROUPS.flatMap((group) =>
      group.profiles.map((profile) => resolveSoundProfile(profile.id, 'normal')),
    );
    for (const profile of profiles) {
      expect(profile.key.length).toBeGreaterThan(0);
      expect(profile.wrong.length).toBeGreaterThan(0);
      expect(profile.correct.length).toBeGreaterThan(0);
      expect(JSON.stringify(profile.key)).not.toBe(JSON.stringify(profile.correct));
      expect(JSON.stringify(profile.wrong)).not.toBe(JSON.stringify(profile.correct));
    }
  });

  it('no-ops preview outside a browser audio context', () => {
    expect(() => previewSoundProfile('click', 'normal')).not.toThrow();
  });
});

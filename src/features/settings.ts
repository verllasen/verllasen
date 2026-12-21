import { load, save } from '../core/storage';
import type { Settings } from '../core/types';

export function getSettings(): Settings {
  return {
    sound: load<boolean>('sound', true),
    anim: load<boolean>('anim', true),
    shuffle: load<boolean>('shuffle', true),
    count: load<number>('count', 20)
  };
}

export function updateSetting<K extends keyof Settings>(key: K, value: Settings[K]): Settings {
  save(key, value);
  return getSettings();
}

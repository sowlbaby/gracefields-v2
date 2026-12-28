import { useEffect, useState } from 'react';
import { INITIAL_PEOPLE } from '../data/peopleData';

/*
 * Photos of leaders for the organograms. There is no server yet, so an added photo is shrunk to a
 * small square and kept in this browser, keyed by the leader's name. A photo on the person's People
 * record is used when there is one.
 */

const KEY = 'gf-leader-photos';
const EVENT = 'gf-leader-photos-change';
const SIZE = 160;

function readAll(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, string>;
  } catch {
    return {};
  }
}

const norm = (name: string) => name.trim().toLowerCase().replace(/^(rev\.?|pastor|dcns?\.?|elder|dr\.?)\s+/, '');

export function photoFor(name: string | null | undefined, all = readAll()): string | undefined {
  if (!name) return undefined;
  const key = norm(name);
  return all[key] ?? INITIAL_PEOPLE.find((p) => p.photoUrl && norm(p.fullName) === key)?.photoUrl;
}

/** Shrinks the picked image to a centred square and saves it. Resolves false if it could not be saved. */
export async function setLeaderPhoto(name: string, file: File): Promise<boolean> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    canvas.getContext('2d')!.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, SIZE, SIZE);
    const all = readAll();
    all[norm(name)] = canvas.toDataURL('image/jpeg', 0.82);
    localStorage.setItem(KEY, JSON.stringify(all));
    window.dispatchEvent(new Event(EVENT));
    return true;
  } catch {
    return false;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function removeLeaderPhoto(name: string) {
  try {
    const all = readAll();
    delete all[norm(name)];
    localStorage.setItem(KEY, JSON.stringify(all));
    window.dispatchEvent(new Event(EVENT));
  } catch {
    // Storage blocked: nothing was saved, so nothing to remove.
  }
}

/** Re-renders when a photo is added or removed, here or in another tab. */
export function useLeaderPhotos(): (name: string | null | undefined) => string | undefined {
  const [all, setAll] = useState(readAll);
  useEffect(() => {
    const sync = () => setAll(readAll());
    const onStorage = (e: StorageEvent) => e.key === KEY && sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  return (name) => photoFor(name, all);
}

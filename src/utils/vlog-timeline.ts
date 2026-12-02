import type { SavedVlog } from '../types/vlog';

export type VlogHour = { hour: number; post: SavedVlog | null };
export type VlogDaySlot = { slot: number; post: SavedVlog | null };
export const MAX_PERSONAL_VLOGS_PER_DAY = 4;

export function dayStart(time: number): number {
  const date = new Date(time);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function hourStart(time: number): number {
  const date = new Date(time);
  // Arithmetic preserves the two distinct 1am hours when daylight saving ends.
  return time - date.getMinutes() * 60_000 - date.getSeconds() * 1000 - date.getMilliseconds();
}

export function hasVlogForHour(posts: SavedVlog[], capturedAt: string): boolean {
  const captured = Date.parse(capturedAt);
  if (!Number.isFinite(captured)) throw new Error('The clip has an invalid recording time.');
  const hour = hourStart(captured);
  return posts.some(post => {
    const previous = Date.parse(post.capturedAt);
    return Number.isFinite(previous) && hourStart(previous) === hour;
  });
}

export function sameLocalDay(left: number, right: number): boolean {
  return dayStart(left) === dayStart(right);
}

/** The personal portfolio always has four stable daily slots, newest first. */
export function dayVlogSlots(posts: SavedVlog[], selectedDay: number, now: number, count = MAX_PERSONAL_VLOGS_PER_DAY): VlogDaySlot[] {
  const day = Math.min(dayStart(selectedDay), dayStart(now));
  const visible = posts
    .map(post => ({ post, captured: Date.parse(post.capturedAt) }))
    .filter(item => Number.isFinite(item.captured) && item.captured <= now && dayStart(item.captured) === day)
    .sort((a, b) => b.captured - a.captured)
    .slice(0, count)
    .map(item => item.post);
  return Array.from({ length: count }, (_, slot) => ({ slot, post: visible[slot] ?? null }));
}

/** All mutations share a queue so edits/deletes cannot overwrite another save. */
export function createVlogStore(
  read: () => Promise<SavedVlog[]>,
  write: (posts: SavedVlog[]) => Promise<void>,
  removeFile: (uri: string) => void = () => {},
) {
  let pending: Promise<void> = Promise.resolve();
  function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const operation = pending.then(task);
    pending = operation.then(() => undefined, () => undefined);
    return operation;
  }

  return {
    save: (capturedAt: string, createPost: () => Promise<SavedVlog>) => enqueue(async () => {
      const posts = await read();
      const post = await createPost();
      const captured = Date.parse(post.capturedAt);
      const sameDay = Number.isFinite(captured)
        ? posts.filter(previous => {
          const previousTime = Date.parse(previous.capturedAt);
          return Number.isFinite(previousTime) && sameLocalDay(previousTime, captured);
        }).sort((a, b) => Date.parse(a.capturedAt) - Date.parse(b.capturedAt))
        : [];
      const evicted = sameDay.length >= MAX_PERSONAL_VLOGS_PER_DAY ? sameDay[0] : null;
      const updated = evicted ? posts.filter(previous => previous.id !== evicted.id) : posts;
      await write([post, ...updated]);
      if (evicted && ![post, ...updated].some(previous => previous.uri === evicted.uri)) removeFile(evicted.uri);
      return { saved: true, post } as const;
    }),
    updateCaption: (id: string, caption: string) => enqueue(async () => {
      const posts = await read();
      if (!posts.some(post => post.id === id)) throw new Error('This vlog is no longer available.');
      const updated = posts.map(post => post.id === id ? { ...post, caption: caption.trim().slice(0, 70) } : post);
      await write(updated);
      return updated;
    }),
    remove: (id: string) => enqueue(async () => {
      const posts = await read();
      const deleted = posts.find(post => post.id === id);
      if (!deleted) return posts;
      const updated = posts.filter(post => post.id !== id);
      // Commit first: a storage failure must leave the existing video playable.
      await write(updated);
      if (!updated.some(post => post.uri === deleted.uri)) removeFile(deleted.uri);
      return updated;
    }),
  };
}

export function moveDay(day: number, direction: -1 | 1, now: number): number {
  const date = new Date(day);
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + direction).getTime();
  return Math.min(next, dayStart(now));
}

/** One latest clip per recorded local hour, plus today's current-hour placeholder. */
export function dayHours(posts: SavedVlog[], selectedDay: number, now: number): VlogHour[] {
  const day = Math.min(dayStart(selectedDay), dayStart(now));
  const byHour = new Map<number, SavedVlog>();
  for (const post of posts) {
    const captured = Date.parse(post.capturedAt);
    if (!Number.isFinite(captured) || captured > now || dayStart(captured) !== day) continue;
    const hour = hourStart(captured);
    const previous = byHour.get(hour);
    if (!previous || captured > Date.parse(previous.capturedAt)) byHour.set(hour, post);
  }
  const hours: VlogHour[] = [...byHour].map(([hour, post]) => ({ hour, post }));
  if (day === dayStart(now) && !byHour.has(hourStart(now))) {
    hours.push({ hour: hourStart(now), post: null });
  }
  if (!hours.length) hours.push({ hour: day, post: null });
  return hours.sort((a, b) => a.hour - b.hour);
}

export function moveHour(index: number, direction: -1 | 1, count: number): number {
  return Math.max(0, Math.min(count - 1, index + direction));
}

export type GroupVlogHour = { hour: number; posts: Record<string, SavedVlog>; complete: boolean };

/** One shared time axis; absent members get a blank card rather than a fake vlog. */
export function groupDayHours(posts: SavedVlog[], memberIds: string[], selectedDay: number, now: number): GroupVlogHour[] {
  const members = new Set(memberIds);
  const visible = posts.filter(post => post.userId && members.has(post.userId));
  return dayHours(visible, selectedDay, now).map(slot => {
    const perMember: Record<string, SavedVlog> = {};
    for (const post of visible) {
      const time = Date.parse(post.capturedAt);
      if (!post.userId || !Number.isFinite(time) || time > now || hourStart(time) !== slot.hour) continue;
      const previous = perMember[post.userId];
      if (!previous || time > Date.parse(previous.capturedAt)) perMember[post.userId] = post;
    }
    return { hour: slot.hour, posts: perMember, complete: memberIds.length > 0 && memberIds.every(id => !!perMember[id]) };
  });
}

export function dayLabel(day: number, now: number): string {
  if (dayStart(day) === dayStart(now)) return 'today';
  if (dayStart(day) === moveDay(dayStart(now), -1, now)) return 'yesterday';
  return new Date(day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function vlogGesture(dx: number, dy: number, x: number, width: number): {
  kind: 'day' | 'hour'; direction: -1 | 1;
} | null {
  if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
    return { kind: 'day', direction: dx > 0 ? -1 : 1 };
  }
  if (Math.abs(dx) < 12 && Math.abs(dy) < 12 && width > 0) {
    return { kind: 'hour', direction: x < width / 2 ? -1 : 1 };
  }
  return null;
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import { File } from 'expo-file-system';
import { fetch } from 'expo/fetch';
import { Platform } from 'react-native';
import { DEMO_PROFILE_KEY } from '@/constants/storage';
import type { DemoGroup, DemoProfile, GroupFeed } from '@/types/demo';
import type { SavedVlog } from '@/types/vlog';
import type { CalendarEvent } from '@/types/calendar';
import { hourStart } from '@/utils/vlog-timeline';

export class DemoApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export function hasDemoBackend(): boolean {
  const value = process.env.EXPO_PUBLIC_API_URL?.trim();
  return Boolean(value && /^https?:\/\//i.test(value));
}

export function demoBaseUrl(): string {
  const value = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
  if (!value || !/^https?:\/\//i.test(value)) throw new Error('Set EXPO_PUBLIC_API_URL to your Mac’s backend address in .env.local.');
  return value;
}

export function mediaUrl(uri: string): string {
  const relative = uri.startsWith('/') ? uri : /^https?:\/\/[^/]+(\/demo\/.*)$/.exec(uri)?.[1];
  return relative ? `${demoBaseUrl()}${relative}` : uri;
}

export async function demoRequest<T>(path: string, options: { method?: string; body?: unknown; userId?: string | null } = {}): Promise<T> {
  const saved = options.userId === undefined ? await AsyncStorage.getItem(DEMO_PROFILE_KEY) : null;
  const userId = options.userId === undefined ? (saved ? JSON.parse(saved).id as string | undefined : undefined) : options.userId;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.body instanceof FormData ? 180_000 : 20_000);
  try {
    // Mobile PWAs are web builds. Using the browser fetch path avoids the
    // native Expo fetch adapter hanging on large multipart video uploads.
    const request = Platform.OS === 'web' ? globalThis.fetch : fetch;
    const response = await request(`${demoBaseUrl()}/demo${path}`, {
      method: options.method ?? 'GET', signal: controller.signal,
      headers: { ...(userId ? { 'X-Demo-User': userId } : {}), ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}) },
      body: options.body instanceof FormData ? options.body : options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    const payload = await response.json().catch(() => null) as (T & { detail?: unknown }) | null;
    if (!response.ok) throw new DemoApiError(typeof payload?.detail === 'string' ? payload.detail : `The demo service returned ${response.status}. Check the Mac's backend terminal.`, response.status);
    if (payload === null) throw new Error('The demo service returned an invalid response. Check the backend address.');
    return payload;
  } catch (error) {
    if (controller.signal.aborted) throw new Error('The demo service timed out. Check your Wi-Fi and try again.');
    if (error instanceof TypeError) throw new Error('Cannot reach the demo service. Keep FastAPI running on your Mac and connect both phones to the same Wi-Fi.');
    throw error;
  } finally { clearTimeout(timer); }
}

export const normalizeProfile = (profile: DemoProfile): DemoProfile => ({ ...profile, photoUri: profile.photoUri ? mediaUrl(profile.photoUri) : null });
export const normalizeGroup = (group: DemoGroup): DemoGroup => ({ ...group, members: group.members.map(member => ({ ...member, photoUri: member.photoUri ? mediaUrl(member.photoUri) : null })) });
export const normalizeVlog = (post: SavedVlog): SavedVlog => ({ ...post, uri: mediaUrl(post.uri) });
export type LibraryMedia = { id: string; kind: 'photo' | 'video'; caption: string; capturedAt: string; uri: string };
export const normalizeLibraryMedia = (item: LibraryMedia): LibraryMedia => ({ ...item, uri: mediaUrl(item.uri) });

export async function listLibraryMedia(): Promise<LibraryMedia[]> {
  return (await demoRequest<LibraryMedia[]>('/library')).map(normalizeLibraryMedia);
}

export async function uploadLibraryMedia(uri: string, kind: 'photo' | 'video', capturedAt = new Date().toISOString(), caption = ''): Promise<LibraryMedia> {
  const form = new FormData();
  if (Platform.OS === 'web') {
    const response = await globalThis.fetch(uri);
    const blob = await response.blob();
    form.append('file', blob, `library-${Date.now()}.${kind === 'photo' ? 'jpg' : 'mp4'}`);
  } else {
    form.append('file', new File(uri));
  }
  form.append('kind', kind);
  form.append('capturedAt', capturedAt);
  form.append('caption', caption);
  return normalizeLibraryMedia(await demoRequest<LibraryMedia>('/library', { method: 'POST', body: form }));
}

export async function deleteLibraryMedia(id: string): Promise<void> {
  const encodedId = encodeURIComponent(id);
  try {
    await demoRequest(`/library/${encodedId}`, { method: 'DELETE' });
  } catch (error) {
    // Recorded clips are returned by /library but are stored as vlogs rather
    // than library_media rows. Fall back to the vlog endpoint for those IDs.
    if (error instanceof DemoApiError && error.status === 404) {
      await demoRequest(`/vlogs/${encodedId}`, { method: 'DELETE' });
      return;
    }
    throw error;
  }
}

export async function listGroups(): Promise<DemoGroup[]> {
  return (await demoRequest<DemoGroup[]>('/groups')).map(normalizeGroup);
}
export async function createGroup(name: string): Promise<DemoGroup> {
  return normalizeGroup(await demoRequest<DemoGroup>('/groups', { method: 'POST', body: { name } }));
}
export async function joinGroup(code: string): Promise<DemoGroup> {
  return normalizeGroup(await demoRequest<DemoGroup>('/groups/join', { method: 'POST', body: { code } }));
}
export type GroupInviteResult = { groupId: string; code: string; invited: number; sent: number; emailConfigured: boolean };
export async function inviteToGroup(groupId: string, emails: string[]): Promise<GroupInviteResult> {
  return demoRequest<GroupInviteResult>(`/groups/${groupId}/invites`, { method: 'POST', body: { emails } });
}
export async function updateGroup(id: string, changes: { name?: string; locked?: boolean }): Promise<DemoGroup> {
  return normalizeGroup(await demoRequest<DemoGroup>(`/groups/${id}`, { method: 'PATCH', body: changes }));
}
export async function getGroupFeed(id: string): Promise<GroupFeed> {
  const feed = await demoRequest<GroupFeed>(`/groups/${id}/vlogs`);
  return { group: normalizeGroup(feed.group), posts: feed.posts.map(normalizeVlog), media: (feed.media ?? []).map(normalizeLibraryMedia) };
}
export async function shareLibraryMediaWithGroup(groupId: string, mediaId: string): Promise<void> {
  await demoRequest(`/groups/${encodeURIComponent(groupId)}/media/${encodeURIComponent(mediaId)}`, { method: 'POST' });
}
export async function removeLibraryMediaFromGroup(groupId: string, mediaId: string): Promise<void> {
  await demoRequest(`/groups/${encodeURIComponent(groupId)}/media/${encodeURIComponent(mediaId)}`, { method: 'DELETE' });
}
export async function removeVlogFromGroup(groupId: string, vlogId: string): Promise<void> {
  await demoRequest(`/groups/${encodeURIComponent(groupId)}/vlogs/${encodeURIComponent(vlogId)}`, { method: 'DELETE' });
}
export async function getGroupCalendar(id: string): Promise<CalendarEvent[]> {
  return demoRequest<CalendarEvent[]>(`/groups/${id}/calendar`);
}
export async function addGroupCalendarEvent(groupId: string, event: CalendarEvent): Promise<CalendarEvent> {
  return demoRequest<CalendarEvent>(`/groups/${groupId}/calendar`, { method: 'POST', body: event });
}
export async function updateGroupCalendarEvent(groupId: string, event: CalendarEvent): Promise<CalendarEvent> {
  return demoRequest<CalendarEvent>(`/groups/${groupId}/calendar/${encodeURIComponent(event.id)}`, { method: 'PATCH', body: event });
}
export async function deleteGroupCalendarEvent(groupId: string, id: string): Promise<void> {
  await demoRequest(`/groups/${groupId}/calendar/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
export async function uploadSharedVlog(post: SavedVlog, groupIds: string[], userId: string, saveToPersonal = true, replaceGroupIds: string[] = []): Promise<SavedVlog> {
  const form = new FormData();
  if (Platform.OS === 'web') {
    const response = await globalThis.fetch(post.uri);
    if (!response.ok) throw new Error('The recorded clip could not be read from this device. Please record it again.');
    form.append('file', await response.blob(), `vlog-${post.id}.mp4`);
  } else {
    form.append('file', new File(post.uri));
  }
  form.append('id', post.id);
  form.append('capturedAt', post.capturedAt);
  form.append('hourKey', new Date(hourStart(Date.parse(post.capturedAt))).toISOString());
  form.append('utcOffsetMinutes', String(new Date(post.capturedAt).getTimezoneOffset()));
  form.append('caption', post.caption);
  form.append('groupIds', JSON.stringify(groupIds));
  form.append('saveToPersonal', String(saveToPersonal));
  form.append('replaceGroupIds', JSON.stringify(replaceGroupIds));
  return normalizeVlog(await demoRequest<SavedVlog>('/vlogs', { method: 'POST', body: form, userId }));
}

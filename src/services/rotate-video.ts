import { File, Paths } from 'expo-file-system';
import { fetch } from 'expo/fetch';
import { Platform } from 'react-native';

export function deleteTemporaryVideo(uri: string) {
  if (uri.startsWith('blob:')) {
    try { globalThis.URL.revokeObjectURL(uri); } catch (error) { console.warn('Unable to release temporary browser video', error); }
    return;
  }
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch (error) {
    console.warn('Unable to remove temporary vlog', error);
  }
}

/** Returns a cache URI; the review screen copies it to documents when saved. */
export async function rotateVideo(uri: string, signal: AbortSignal): Promise<string> {
  const baseUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
  if (!baseUrl || !/^https?:\/\//i.test(baseUrl)) {
    throw new Error('Set EXPO_PUBLIC_API_URL in .env.local to your Mac’s backend address, then reload the app.');
  }

  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal.addEventListener('abort', cancel);
  if (signal.aborted) controller.abort();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 180_000);
  let output: File | undefined;

  try {
    const form = new FormData();
    if (Platform.OS === 'web') {
      const source = await globalThis.fetch(uri);
      form.append('file', await source.blob(), `recording-${Date.now()}.mp4`);
    } else {
      form.append('file', new File(uri));
    }
    const request = Platform.OS === 'web' ? globalThis.fetch : fetch;
    const response = await request(`${baseUrl}/rotate`, {
      method: 'POST', body: form, signal: controller.signal,
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => null) as { detail?: unknown } | null;
      throw new Error(typeof payload?.detail === 'string' ? payload.detail : `Rotation failed (${response.status}). Please try again.`);
    }
    if (!response.headers.get('content-type')?.startsWith('video/mp4')) {
      throw new Error('The backend did not return an MP4 video. Check the backend address.');
    }
    if (controller.signal.aborted) throw new Error('Video processing was cancelled.');
    if (Platform.OS === 'web') {
      const blob = await response.blob();
      if (!blob.size) throw new Error('The backend returned an empty video. Please try again.');
      return globalThis.URL.createObjectURL(blob);
    }
    const bytes = await response.bytes();
    if (!bytes.length) throw new Error('The backend returned an empty video. Please try again.');
    output = new File(Paths.cache, `rotated-${Date.now()}-${Math.random().toString(36).slice(2)}.mp4`);
    output.write(bytes);
    return output.uri;
  } catch (error) {
    if (output) deleteTemporaryVideo(output.uri);
    if (timedOut) throw new Error('Video processing timed out. Check your Wi-Fi and try again.');
    if (error instanceof TypeError) {
      throw new Error('Cannot reach the video service. Check that the backend is running, both devices are on the same Wi-Fi, and Local Network access is allowed.');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', cancel);
  }
}

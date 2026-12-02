import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { StyleSheet } from 'react-native';

export type WebCameraHandle = {
  recordAsync: (options?: { maxDuration?: number }) => Promise<{ uri: string }>;
  stopRecording: () => void;
  takePictureAsync: (options?: { quality?: number; skipProcessing?: boolean }) => Promise<{ uri: string }>;
  getAvailableLensesAsync: () => Promise<string[]>;
};

type Props = {
  facing: 'front' | 'back';
  style?: unknown;
  enableTorch?: boolean;
  zoom?: number;
  onCameraReady?: () => void;
  onMountError?: (error: { message: string }) => void;
};

const WebCameraView = forwardRef<WebCameraHandle, Props>(function WebCameraView({ facing, style, enableTorch, zoom = 0, onCameraReady, onMountError }, ref) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resolveRecordingRef = useRef<((result: { uri: string }) => void) | null>(null);
  const onCameraReadyRef = useRef(onCameraReady);
  const onMountErrorRef = useRef(onMountError);

  useEffect(() => {
    onCameraReadyRef.current = onCameraReady;
    onMountErrorRef.current = onMountError;
  }, [onCameraReady, onMountError]);

  useEffect(() => {
    let cancelled = false;
    async function openCamera() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('This browser does not support camera access. Use the latest Chrome or Safari over HTTPS.');
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing === 'front' ? 'user' : 'environment' },
          audio: true,
        });
        if (cancelled) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        onCameraReadyRef.current?.();
      } catch (error) {
        onMountErrorRef.current?.({ message: error instanceof Error ? error.message : 'Unable to access the camera and microphone.' });
      }
    }
    void openCamera();
    return () => {
      cancelled = true;
      if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    };
  }, [facing]);

  useEffect(() => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || typeof track.applyConstraints !== 'function') return;
    const advanced = [{ zoom: 1 + zoom * 2, torch: Boolean(enableTorch) }] as unknown as MediaTrackConstraintSet[];
    void track.applyConstraints({ advanced }).catch(() => {
      // Some browsers do not expose hardware zoom/torch controls. The preview
      // still reflects the requested zoom, and native Expo Camera handles both.
    });
  }, [enableTorch, zoom]);

  useImperativeHandle(ref, () => ({
    async getAvailableLensesAsync() { return []; },
    async takePictureAsync(options: { quality?: number; skipProcessing?: boolean } = {}) {
      const video = videoRef.current;
      if (!video || video.readyState < HTMLMediaElement.HAVE_ENOUGH_DATA) throw new Error('Camera is not ready yet.');
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('The snapshot could not be created.')), 'image/jpeg', options.quality ?? 0.9));
      return { uri: URL.createObjectURL(blob) };
    },
    recordAsync(options = {}) {
      const stream = streamRef.current;
      if (!stream) return Promise.reject(new Error('Camera is not ready yet.'));
      if (recorderRef.current?.state === 'recording') return Promise.reject(new Error('A recording is already in progress.'));
      if (typeof MediaRecorder === 'undefined') return Promise.reject(new Error('This browser does not support video recording. Use the latest Chrome or Safari.'));
      const mimeType = ['video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(type => MediaRecorder.isTypeSupported(type)) ?? '';
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      recorderRef.current = recorder;
      const promise = new Promise<{ uri: string }>(resolve => { resolveRecordingRef.current = resolve; });
      recorder.ondataavailable = event => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.onerror = () => { resolveRecordingRef.current = null; };
      recorder.onstop = () => {
        if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
        stopTimerRef.current = null;
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'video/webm' });
        const resolve = resolveRecordingRef.current;
        resolveRecordingRef.current = null;
        recorderRef.current = null;
        if (resolve) resolve({ uri: URL.createObjectURL(blob) });
      };
      recorder.start(250);
      const duration = Math.min(Math.max(options.maxDuration ?? 20, 1), 20) * 1000;
      stopTimerRef.current = setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop();
      }, duration);
      return promise;
    },
    stopRecording() {
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    },
  }), []);

  const videoStyle = StyleSheet.flatten([
    styles.video,
    style,
    {
      transform: `${facing === 'front' ? 'scaleX(-1) ' : ''}scale(${1 + zoom * 1.5})`,
      filter: enableTorch ? 'brightness(1.15)' : undefined,
    },
  ]) as React.CSSProperties;

  return <video ref={videoRef} autoPlay playsInline muted style={videoStyle} />;
});

const styles = StyleSheet.create({ video: { width: '100%', height: '100%', objectFit: 'cover' } });

export default WebCameraView;

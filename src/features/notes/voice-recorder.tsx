import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { useEffect, useRef } from 'react';
import { Platform, View } from 'react-native';

import { IconButton } from '@/components/forms';
import { Icon } from '@/components/icon';
import { notify } from '@/components/overlays';
import { Press } from '@/components/press';
import { T } from '@/components/ui';
import { MAX_FILE_BYTES } from '@/domain/notes';
import type { Attachment } from '@/domain/types';
import { uriToDataUrl } from '@/lib/files';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

export const MAX_CLIP_MS = 45_000;
const MIME = Platform.OS === 'web' ? 'audio/webm' : 'audio/mp4';
const EXT = Platform.OS === 'web' ? 'webm' : 'm4a';

/**
 * Records one voice clip (up to 45 s) and hands it back as an attachment. Recording starts on
 * mount; Stop, the time limit, or closing the note all finish the clip, so nothing is lost, and
 * the microphone is always released.
 */
export function VoiceRecorder({ onDone, onCancel }: { onDone: (a: Attachment) => void; onCancel: () => void }) {
  const t = useTheme();
  const recorder = useAudioRecorder(RecordingPresets.LOW_QUALITY);
  const state = useAudioRecorderState(recorder, 250);
  const finished = useRef(false);
  const cb = useRef({ onDone, onCancel });
  useEffect(() => {
    cb.current = { onDone, onCancel };
  });

  const finish = async (keep: boolean) => {
    if (finished.current) return;
    finished.current = true;
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
      if (!keep || !recorder.uri) return cb.current.onCancel();
      const data = await uriToDataUrl(recorder.uri, MIME);
      if (data.length * 0.75 > MAX_FILE_BYTES) {
        notify('Recording too large', 'This clip is over the 750 KB attachment limit and was not attached.');
        return cb.current.onCancel();
      }
      const stamp = new Date().toTimeString().slice(0, 5).replace(':', '.');
      cb.current.onDone({ name: `Voice ${stamp}.${EXT}`, type: MIME, size: Math.round(data.length * 0.75), data });
    } catch (e) {
      notify('Recording failed', e instanceof Error ? e.message : undefined);
      cb.current.onCancel();
    }
  };
  const finishRef = useRef(finish);
  useEffect(() => {
    finishRef.current = finish;
  });

  useEffect(() => {
    (async () => {
      try {
        const p = await AudioModule.requestRecordingPermissionsAsync();
        if (!p.granted) {
          finished.current = true;
          notify('Microphone access is off', Platform.OS === 'web' ? 'Allow microphone access for this site to record.' : 'Turn on the microphone for Jotvelo in the Settings app to record.');
          return cb.current.onCancel();
        }
        await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
        await recorder.prepareToRecordAsync();
        recorder.record();
      } catch (e) {
        finished.current = true;
        notify('Recording is unavailable', e instanceof Error ? e.message : undefined);
        cb.current.onCancel();
      }
    })();
    // Closing the note while recording keeps the clip.
    return () => void finishRef.current(true);
  }, [recorder]);

  useEffect(() => {
    if (state.isRecording && state.durationMillis >= MAX_CLIP_MS) void finish(true);
  });

  const secs = Math.floor((state.durationMillis ?? 0) / 1000);
  return (
    <View role="status" aria-live="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: t.soft, borderRadius: radius.pill, paddingLeft: 14, paddingRight: 4, minHeight: 44 }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: state.isRecording ? t.danger : t.textMuted }} />
      <T kind="callout" style={{ flex: 1, fontVariant: ['tabular-nums'] }}>
        {state.isRecording ? `Recording 0:${String(secs).padStart(2, '0')} / 0:45` : 'Starting…'}
      </T>
      <IconButton icon="close" label="Discard recording" onPress={() => finish(false)} />
      <Press aria-label="Stop and attach" haptic="light" onPress={() => finish(true)} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="stop" size={16} color={t.onPrimary} />
      </Press>
    </View>
  );
}

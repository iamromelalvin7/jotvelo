import { useEffect, useState, useSyncExternalStore } from 'react';
import { ActionSheetIOS, Alert, Platform, Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/theme';

import { Press } from './press';
import { T } from './ui';

/**
 * Native iOS overlays (action sheets, alerts, prompts) with web fallbacks rendered by
 * <OverlayHost/>. Toasts confirm actions and can offer Undo.
 */

export type SheetAction = { label: string; onPress: () => void; destructive?: boolean };

type State = {
  sheet: { title?: string; actions: SheetAction[] } | null;
  toast: { message: string; undo?: () => void; id: number } | null;
  prompt?: { title: string; initial: string; placeholder: string; onSubmit: (v: string) => void } | null;
};
let state: State = { sheet: null, toast: null };
const listeners = new Set<() => void>();
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => (listeners.add(l), () => listeners.delete(l));

export function showActions(title: string | undefined, actions: SheetAction[]) {
  if (Platform.OS === 'ios') {
    const labels = [...actions.map((a) => a.label), 'Cancel'];
    const destructiveButtonIndex = actions.map((a, i) => (a.destructive ? i : -1)).filter((i) => i >= 0);
    ActionSheetIOS.showActionSheetWithOptions({ title, options: labels, cancelButtonIndex: labels.length - 1, destructiveButtonIndex }, (i) => actions[i]?.onPress());
  } else set({ sheet: { title, actions } });
}

export function confirmAction(title: string, message: string, confirmLabel: string, onConfirm: () => void, destructive = true) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: onConfirm },
  ]);
}

export function notify(title: string, message?: string) {
  if (Platform.OS === 'web') window.alert(message ? `${title}\n\n${message}` : title);
  else Alert.alert(title, message);
}

export function promptText(title: string, initial: string, onSubmit: (v: string) => void, placeholder = '') {
  if (Platform.OS === 'ios') {
    Alert.prompt(
      title,
      undefined,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Save', onPress: (v?: string) => onSubmit(v ?? '') },
      ],
      'plain-text',
      initial,
      'default',
    );
    void placeholder;
  } else if (Platform.OS === 'android') {
    set({ prompt: { title, initial, placeholder, onSubmit } }); // Android has no native text prompt
  } else {
    const v = window.prompt(title, initial);
    if (v !== null) onSubmit(v);
  }
}

let toastId = 0;
export function toast(message: string, undo?: () => void) {
  set({ toast: { message, undo, id: ++toastId } });
}

export function OverlayHost() {
  const s = useSyncExternalStore(subscribe, () => state);
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  useEffect(() => {
    if (!s.toast) return;
    const id = s.toast.id;
    const timer = setTimeout(() => state.toast?.id === id && set({ toast: null }), s.toast.undo ? 5000 : 2600);
    return () => clearTimeout(timer);
  }, [s.toast]);
  return (
    <>
      {s.toast && (
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 92, alignItems: 'center', zIndex: 60 }}>
          <View
            role="status"
            aria-live="polite"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 14,
              backgroundColor: t.scheme === 'dark' ? '#EEF3FC' : '#14213D',
              borderRadius: 999,
              paddingVertical: 12,
              paddingHorizontal: 18,
              boxShadow: '0 8px 24px rgba(0,0,0,0.22)',
            }}>
            <T kind="callout" color={t.scheme === 'dark' ? '#14213D' : '#fff'} style={{ fontWeight: '600' }}>
              {s.toast.message}
            </T>
            {s.toast.undo && (
              <Press
                onPress={() => {
                  s.toast?.undo?.();
                  set({ toast: null });
                }}>
                <T kind="callout" color={t.scheme === 'dark' ? '#3659A4' : '#AEC2FF'} style={{ fontWeight: '700' }}>
                  Undo
                </T>
              </Press>
            )}
          </View>
        </View>
      )}
      {s.prompt && <PromptCard key={s.prompt.title + s.prompt.initial} {...s.prompt} />}
      {s.sheet && (
        <View style={{ position: 'absolute', inset: 0, zIndex: 70, justifyContent: 'flex-end', backgroundColor: 'rgba(8,14,28,0.38)' }}>
          <Pressable aria-label="Dismiss" style={{ flex: 1 }} onPress={() => set({ sheet: null })} />
          <View style={{ padding: 10, paddingBottom: insets.bottom + 10, gap: 8 }}>
            <View style={{ backgroundColor: t.surface, borderRadius: 16, overflow: 'hidden' }}>
              {s.sheet.title && (
                <T kind="footnote" color="muted" style={{ textAlign: 'center', padding: 12 }}>
                  {s.sheet.title}
                </T>
              )}
              <ScrollView style={{ maxHeight: height * 0.62 }} showsVerticalScrollIndicator={false} bounces={false} contentContainerStyle={{ flexGrow: 0 }}>
                {s.sheet.actions.map((a) => (
                  <Press
                    key={a.label}
                    role="button"
                    pressedScale={1}
                    onPress={() => {
                      set({ sheet: null });
                      a.onPress();
                    }}
                    style={{ minHeight: 54, alignItems: 'center', justifyContent: 'center', borderTopWidth: 0.5, borderColor: t.line }}>
                    <T kind="body" color={a.destructive ? t.danger : 'accent'}>
                      {a.label}
                    </T>
                  </Press>
                ))}
              </ScrollView>
            </View>
            <Press role="button" pressedScale={1} onPress={() => set({ sheet: null })} style={{ minHeight: 54, alignItems: 'center', justifyContent: 'center', backgroundColor: t.surface, borderRadius: 16 }}>
              <T kind="body" color="accent" style={{ fontWeight: '700' }}>
                Cancel
              </T>
            </Press>
          </View>
        </View>
      )}
    </>
  );
}

function PromptCard({ title, initial, placeholder, onSubmit }: NonNullable<State['prompt']>) {
  const t = useTheme();
  const [value, setValue] = useState(initial);
  const close = () => set({ prompt: null });
  const save = () => {
    close();
    onSubmit(value);
  };
  return (
    <View style={{ position: 'absolute', inset: 0, zIndex: 80, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(8,14,28,0.38)' }}>
      <View role="dialog" aria-label={title} style={{ backgroundColor: t.surface, borderRadius: 20, padding: 18, gap: 14 }}>
        <T kind="headline">{title}</T>
        <TextInput
          autoFocus
          value={value}
          onChangeText={setValue}
          onSubmitEditing={save}
          placeholder={placeholder}
          placeholderTextColor={t.textMuted}
          aria-label={title}
          style={{ fontSize: 17, color: t.text, backgroundColor: t.fill, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 }}
        />
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 22 }}>
          <Press role="button" onPress={close}>
            <T kind="body" color="accent">
              Cancel
            </T>
          </Press>
          <Press role="button" onPress={save}>
            <T kind="body" color="accent" style={{ fontWeight: '700' }}>
              Save
            </T>
          </Press>
        </View>
      </View>
    </View>
  );
}

import { useEffect, useImperativeHandle, useMemo, useRef } from 'react';

import { sanitizeHtml } from '@/security/sanitize';

import { dispatch, type RichEditorProps } from './bridge';
import { editorHtml } from './editor-html';

type JvWindow = Window & { __jv?: (m: object) => void };

/** Web: the same editing document in a sandboxed same-origin srcdoc iframe. */
export function RichEditor({ ref, ...props }: RichEditorProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const latest = useRef<Omit<RichEditorProps, 'ref'>>(props);
  useEffect(() => {
    latest.current = props;
  });
  const srcDoc = useMemo(() => editorHtml(props.colors, props.placeholder), [props.colors, props.placeholder]);
  const send = (m: object) => (frame.current?.contentWindow as JvWindow | null)?.__jv?.(m);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || typeof e.data?.__jv !== 'string') return;
      const raw: string = e.data.__jv;
      if (raw.includes('"ready"')) send({ type: 'set', html: sanitizeHtml(latest.current.initialHtml) });
      dispatch(raw, latest.current);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useImperativeHandle(ref, () => ({
    exec: (cmd, arg) => send({ type: 'exec', cmd, arg }),
    find: (q, replace, all) => send({ type: 'find', q, replace, all }),
    clearFind: () => send({ type: 'clearFind' }),
    focus: () => {
      frame.current?.focus();
      send({ type: 'focus' });
    },
    blur: () => send({ type: 'blur' }),
  }));

  return (
    <iframe
      ref={frame}
      title="Note editor"
      srcDoc={srcDoc}
      sandbox="allow-scripts allow-same-origin"
      style={{ flex: 1, border: 0, width: '100%', minHeight: 420, background: props.colors.bg, colorScheme: 'normal' }}
    />
  );
}

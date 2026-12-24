import { useEffect, useImperativeHandle, useMemo, useRef, type ComponentRef } from 'react';
import { Linking } from 'react-native';
import { WebView } from 'react-native-webview';

import { sanitizeHtml } from '@/security/sanitize';

import { dispatch, type RichEditorProps } from './bridge';
import { editorHtml } from './editor-html';

/** iOS: the editing surface runs in a WKWebView; toolbar and chrome stay native. */
export function RichEditor({ ref, ...props }: RichEditorProps) {
  const web = useRef<ComponentRef<typeof WebView>>(null);
  const latest = useRef<Omit<RichEditorProps, 'ref'>>(props);
  useEffect(() => {
    latest.current = props;
  });
  // The document is built once per colour scheme; content is pushed in after `ready`.
  const source = useMemo(() => ({ html: editorHtml(props.colors, props.placeholder) }), [props.colors, props.placeholder]);
  const send = (m: object) => web.current?.injectJavaScript(`window.__jv && window.__jv(${JSON.stringify(m)});true;`);

  useImperativeHandle(ref, () => ({
    exec: (cmd, arg) => send({ type: 'exec', cmd, arg }),
    find: (q, replace, all) => send({ type: 'find', q, replace, all }),
    clearFind: () => send({ type: 'clearFind' }),
    focus: () => {
      web.current?.requestFocus();
      send({ type: 'focus' });
    },
    blur: () => send({ type: 'blur' }),
  }));

  return (
    <WebView
      ref={web}
      source={source}
      originWhitelist={['about:blank', 'about:srcdoc']}
      style={{ flex: 1, backgroundColor: props.colors.bg }}
      containerStyle={{ backgroundColor: props.colors.bg }}
      hideKeyboardAccessoryView
      keyboardDisplayRequiresUserAction={false}
      automaticallyAdjustContentInsets={false}
      contentInsetAdjustmentBehavior="never"
      allowsLinkPreview={false}
      javaScriptEnabled
      onShouldStartLoadWithRequest={(r) => {
        if (r.url === 'about:blank' || r.url.startsWith('about:')) return true;
        if (/^https?:\/\//i.test(r.url) && r.navigationType === 'click') Linking.openURL(r.url);
        return false;
      }}
      onMessage={(e) => {
        const raw = e.nativeEvent.data;
        if (raw.includes('"ready"')) send({ type: 'set', html: sanitizeHtml(latest.current.initialHtml) });
        dispatch(raw, latest.current);
      }}
    />
  );
}

import type { Ref } from 'react';

import type { EditorColors } from './editor-html';

export type EditorState = { bold: boolean; italic: boolean; underline: boolean; block: string; list: string };
export type EditorCommand =
  | 'bold' | 'italic' | 'underline' | 'h1' | 'h2' | 'h3' | 'quote' | 'code' | 'ul' | 'ol' | 'checkbox'
  | 'table' | 'hr' | 'toggle' | 'undo' | 'redo' | 'image' | 'link' | 'insertHtml' | 'text' | 'paragraph' | 'moveUp' | 'moveDown' | 'draw';

export type EditorHandle = {
  exec: (cmd: EditorCommand, arg?: unknown) => void;
  find: (q: string, replace?: string, all?: boolean) => void;
  clearFind: () => void;
  focus: () => void;
  blur: () => void;
};

export type RichEditorProps = {
  ref?: Ref<EditorHandle>;
  initialHtml: string;
  colors: EditorColors;
  placeholder: string;
  onChange: (html: string) => void;
  onState?: (s: EditorState) => void;
  onSelection?: (text: string) => void;
  onFound?: (count: number) => void;
  onReady?: () => void;
};

export type EditorMessage =
  | { type: 'ready' }
  | { type: 'change'; html: string }
  | { type: 'state'; s: EditorState }
  | { type: 'selection'; text: string }
  | { type: 'found'; count: number };

export function dispatch(raw: string, p: Omit<RichEditorProps, 'ref'>) {
  let m: EditorMessage;
  try {
    m = JSON.parse(raw);
  } catch {
    return;
  }
  if (m.type === 'change') p.onChange(m.html);
  else if (m.type === 'state') p.onState?.(m.s);
  else if (m.type === 'selection') p.onSelection?.(m.text);
  else if (m.type === 'found') p.onFound?.(m.count);
  else if (m.type === 'ready') p.onReady?.();
}

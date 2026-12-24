import { isSafeWebUrl, sanitizeHtml } from '@/security/sanitize';

describe('sanitizeHtml', () => {
  it('keeps the allowed rich-text structure', () => {
    const html = '<h2>Title</h2><p><b>bold</b> <i>it</i> <u>u</u></p><ul><li>a</li></ul><blockquote>q</blockquote><pre><code>x</code></pre><hr>';
    expect(sanitizeHtml(html)).toBe(html);
  });

  it('keeps tables, toggles and checklist state', () => {
    expect(sanitizeHtml('<table><tbody><tr><th>H</th></tr><tr><td>T</td></tr></tbody></table>')).toBe('<table><tbody><tr><th>H</th></tr><tr><td>T</td></tr></tbody></table>');
    expect(sanitizeHtml('<details><summary>S</summary><p>C</p></details>')).toBe('<details><summary>S</summary><p>C</p></details>');
    expect(sanitizeHtml('<div><input type="checkbox" checked> done</div><div><input type="checkbox"> todo</div>')).toBe(
      '<div><input type="checkbox" checked=""> done</div><div><input type="checkbox"> todo</div>',
    );
  });

  it('removes scripts, styles and their content', () => {
    expect(sanitizeHtml('a<script>alert(1)</script>b')).toBe('ab');
    expect(sanitizeHtml('<style>body{}</style>x')).toBe('x');
    expect(sanitizeHtml('<SCRIPT src=x></SCRIPT>y')).toBe('y');
    expect(sanitizeHtml('<iframe src="https://evil"></iframe>z')).toBe('z');
  });

  it('strips event handlers and dangerous attributes', () => {
    expect(sanitizeHtml('<p onclick="steal()" style="x" class="y">hi</p>')).toBe('<p>hi</p>');
    expect(sanitizeHtml('<img src="x" onerror="alert(1)">')).toBe('');
    expect(sanitizeHtml('<img src=x onerror=alert(1)//>')).toBe('');
  });

  it('only keeps http(s) links', () => {
    expect(sanitizeHtml('<a href="javascript:alert(1)">x</a>')).toBe('<a>x</a>');
    expect(sanitizeHtml('<a href="JaVaScRiPt&colon;alert(1)">x</a>')).toBe('<a>x</a>');
    expect(sanitizeHtml('<a href="https://example.com/a?b=1&amp;c=2">x</a>')).toBe(
      '<a href="https://example.com/a?b=1&amp;c=2" rel="noopener noreferrer" target="_blank">x</a>',
    );
    expect(isSafeWebUrl('https://example.com')).toBe(true);
    expect(isSafeWebUrl('data:text/html,hi')).toBe(false);
  });

  it('only keeps base64 raster images or local files', () => {
    expect(sanitizeHtml('<img src="data:image/png;base64,iVBORw0KGgo=">')).toBe('<img src="data:image/png;base64,iVBORw0KGgo=">');
    expect(sanitizeHtml('<img src="data:image/svg+xml;base64,PHN2Zz4=">')).toBe('');
    expect(sanitizeHtml('<img src="file:///var/mobile/a.jpg">')).toBe('<img src="file:///var/mobile/a.jpg">');
    expect(sanitizeHtml('<svg><script>x</script></svg>ok')).toBe('ok');
  });

  it('unwraps unknown tags but keeps their text, and closes unbalanced tags', () => {
    expect(sanitizeHtml('<font color=red>text</font>')).toBe('text');
    expect(sanitizeHtml('<b>open')).toBe('<b>open</b>');
    expect(sanitizeHtml('a < b and c > d')).toBe('a &lt; b and c &gt; d');
    expect(sanitizeHtml('<!-- hidden -->shown')).toBe('shown');
  });
});

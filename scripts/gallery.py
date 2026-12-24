"""Build .playwright-artifacts/progress/index.html: every progress screenshot, newest first."""
import html, os, pathlib
d = pathlib.Path(__file__).resolve().parent.parent / '.playwright-artifacts' / 'progress'
shots = sorted(d.glob('*.png'), key=lambda p: p.name, reverse=True)
cards = ''.join(f'<figure><img src="{html.escape(p.name)}" loading="lazy"><figcaption>{html.escape(p.stem)}</figcaption></figure>' for p in shots)
(d / 'index.html').write_text(f'''<!DOCTYPE html><meta charset="utf-8"><title>Jotvelo build screenshots</title>
<style>body{{font:15px system-ui;background:#0E1728;color:#EEF3FC;margin:0;padding:32px}}h1{{font-family:Georgia;font-weight:400}}
main{{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:24px}}figure{{margin:0}}img{{width:100%;border-radius:18px;border:1px solid #34435D}}figcaption{{margin-top:8px;color:#B0BED5}}</style>
<h1>Jotvelo — build screenshots ({len(shots)})</h1><main>{cards}</main>''', encoding='utf-8')
print(d / 'index.html')

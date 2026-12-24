"""UI prototipini bitta HTML faylga yig'adi: CSS, shriftlar (base64), JS va soxta server ichida."""
import base64, re, sys, pathlib
root = pathlib.Path(__file__).resolve().parent.parent / 'DilMed-Navbat' / 'static'
d = pathlib.Path(__file__).resolve().parent
fonts = (root / 'fonts/fonts.css').read_text()
fonts = re.sub(r'url\(/fonts/([\w.-]+)\)', lambda m: 'url(data:font/woff2;base64,' + base64.b64encode((root / 'fonts' / m.group(1)).read_bytes()).decode() + ')', fonts)
html = (root / 'index.html').read_text()
html = html.replace('<link rel="stylesheet" href="/fonts/fonts.css">', f'<style>{fonts}</style>')
html = html.replace('<link rel="stylesheet" href="/css/app.css">', f'<style>{(root/"css/app.css").read_text()}</style>')
for js in ['ui', 'api', 'app']:
    html = html.replace(f'<script src="/js/{js}.js"></script>', f'<script>{(root/"js"/(js+".js")).read_text()}</script>')
html = html.replace('<!--MOCK-->', f'<script>{(d/"mock.js").read_text()}</script>')
html = html.replace('<title>DilMed-Navbat</title>', '<title>DilMed-Navbat — UI prototip</title>')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else d / 'DilMed-Navbat-UI.html')
out.write_text(html); print(out, len(html))

#!/usr/bin/env python3
"""Génère, à partir de l'index statique `archives/news.json`, les archives du blog et le bloc « Latest updates » de la page d'accueil.

    python3 tools/news.py          écrit archives/index.html, archives/AAAA-MM.html et le bloc de index.html
    python3 tools/news.py --check  ne modifie rien ; sort en erreur si un fichier généré n'est pas à jour

Pour ajouter une news : l'ajouter EN TÊTE de `archives/news.json` (plus récente d'abord), avec ses tags (`themes`, `langages`,
déclarés dans `tags`), puis relancer ce script. Aucune dépendance : la bibliothèque standard de Python suffit.
"""
import html, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JSON = ROOT / 'archives' / 'news.json'
HOME = ROOT / 'index.html'
START, END = '<!-- NEWS:START (généré par tools/news.py, ne pas éditer à la main) -->', '<!-- NEWS:END -->'
CARDS = 4                                   # les plus récentes s'affichent en cartes, les autres en liste
MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']


def load():
    d = json.loads(JSON.read_text(encoding='utf-8'))
    news = sorted(d['news'], key=lambda e: e['date'], reverse=True)       # tri stable : à date égale, l'ordre du fichier
    labels = {}
    for group in ('themes', 'langages'):
        for k, v in d['tags'][group].items():
            if k in labels: sys.exit('tag en double : ' + k)
            labels[k] = v
    for e in news:
        for t in e.get('themes', []) + e.get('langages', []):
            if t not in labels: sys.exit('tag inconnu « %s » dans %s' % (t, e['id']))
        if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', e['date']): sys.exit('date invalide : ' + e['id'])
    return d, news, labels


def month_label(m):
    return '%s %s' % (MONTHS[int(m[5:7]) - 1], m[:4])


def esc(s):
    return html.escape(s, quote=True)


def tag_links(e, labels, prefix):
    return ''.join('<a class="tag" href="%sarchives/?tag=%s">%s</a>' % (prefix, esc(t), esc(labels[t])) for t in e.get('themes', []) + e.get('langages', []))


def visual(e, prefix):
    if e.get('image'): return '<img src="%s" alt="" loading="lazy">' % esc(prefix + e['image'])
    t = e.get('thumb', {})
    if 'img' in t: return '<img src="%s" alt="" loading="lazy">' % esc(prefix + t['img'])
    return t.get('svg', '')


def link(url, prefix):
    return url if re.match(r'^[a-z]+:', url) else prefix + url


def desc_html(e):
    # même structure qu'avant (le bandeau et la recherche de la page d'accueil lisent .log-date et .log-desc) ; le séparateur est masqué dans les cartes
    return '<a href="%s" target="_blank" rel="noopener">%s</a><span class="sep"> — </span>%s' % (esc(link(e['url'], '')), esc(e['title']), e['text'])


def home_block(news, labels):
    out = [START, '<div class="news-cards">']
    for e in news[:CARDS]:
        out.append('''      <article class="log-row news-card">
        <div class="news-visual">%s</div>
        <div class="log-body">
          <div class="news-tags"><span class="log-date tag tag-date">%s</span>%s</div>
          <div class="log-desc">%s</div>
        </div>
      </article>''' % (visual(e, ''), e['date'], tag_links(e, labels, ''), desc_html(e)))
    out.append('    </div>\n    <div class="log">')
    for e in news[CARDS:]:
        out.append('''      <div class="log-row">
        <div class="log-thumb">%s</div>
        <div class="log-body">
          <div class="news-tags"><span class="log-date tag tag-date">%s</span>%s</div>
          <div class="log-desc">%s</div>
        </div>
      </div>''' % (visual(e, ''), e['date'], tag_links(e, labels, ''), desc_html(e)))
    out.append('    </div>\n    <p class="news-more"><a href="archives/">Archives</a> — every news by month, with search and tag filters</p>\n    ' + END)
    return '\n'.join(out)


ARCHIVE_CSS = """
:root{--bg:#0b1220;--panel:#0f1a30;--line:#25375c;--ink:#e8edf5;--muted:#a9b6d0;--muted-2:#5d6f92;--amber:#ffb454;--cyan:#5eead4;color-scheme:dark}
*{box-sizing:border-box}
html{background:var(--bg);color:var(--ink);font:15px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;scrollbar-width:thin;scrollbar-color:var(--line) var(--bg)}
body{margin:0;padding:24px}
main{width:min(960px,100%);margin:0 auto}
a{color:inherit}
header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:8px 20px;margin-bottom:18px}
h1{margin:0;font:800 clamp(1.5rem,4vw,2.1rem)/1.1 "Barlow Condensed","Arial Narrow",sans-serif;letter-spacing:.06em;text-transform:uppercase}
h1 span{color:var(--amber)}
.back{color:var(--cyan);font:.85rem ui-monospace,Menlo,Consolas,monospace;text-decoration:none}
.search{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:12px}
.search input{flex:1 1 260px;min-height:2.6rem;padding:.5rem .8rem;background:var(--panel);color:var(--ink);border:1px solid var(--line);border-radius:0;font:inherit}
.search input:focus{outline:2px solid var(--cyan);outline-offset:1px}
.count{color:var(--muted);font:.8rem ui-monospace,Menlo,Consolas,monospace}
.filters{border:1px solid var(--line);background:var(--panel);padding:10px 14px;margin-bottom:16px}
.filters h2{margin:0 0 6px;font:700 .7rem ui-monospace,Menlo,Consolas,monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--muted-2)}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
.chips button,.tag{font:.72rem/1 ui-monospace,Menlo,Consolas,monospace;padding:5px 9px;border:1px solid var(--line);background:transparent;color:var(--muted);text-decoration:none;cursor:pointer;border-radius:0}
.chips button:hover,.chips button:focus-visible,.tag:hover{border-color:var(--amber);color:var(--amber);outline:none}
.chips button[aria-pressed="true"]{background:var(--amber);border-color:var(--amber);color:#0b1220;font-weight:700}
.clear{margin-left:auto;font:.72rem ui-monospace,Menlo,Consolas,monospace;background:none;border:none;color:var(--cyan);cursor:pointer;text-decoration:underline}
nav.months{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:18px}
nav.months a{font:.78rem ui-monospace,Menlo,Consolas,monospace;padding:5px 10px;border:1px solid var(--line);text-decoration:none;color:var(--muted)}
nav.months a:hover,nav.months a[aria-current]{border-color:var(--amber);color:var(--amber)}
h3.month{margin:22px 0 8px;font:700 .8rem ui-monospace,Menlo,Consolas,monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--amber)}
.log{border:1px solid var(--line);background:var(--panel)}
.row{display:flex;gap:16px;align-items:flex-start;padding:14px 18px;border-bottom:1px solid var(--line);font-size:14px}
.row:last-child{border-bottom:none}
.thumb{flex:none;width:56px;height:56px;border:1px solid var(--line);background:#0b1220;overflow:hidden}
.thumb img,.thumb svg{display:block;width:100%;height:100%;object-fit:cover}
.body{flex:1;min-width:0}
.tags{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:6px}
.tag-date{color:var(--cyan);border-color:rgba(94,234,212,.45)}
.desc{color:var(--muted)}
.desc a{color:var(--ink);border-bottom:1px dotted var(--muted-2);text-decoration:none}
.desc a:hover{color:var(--amber);border-color:var(--amber)}
.empty{padding:24px;color:var(--muted);text-align:center}
.pager{display:flex;justify-content:space-between;margin-top:18px;font:.8rem ui-monospace,Menlo,Consolas,monospace}
.pager a{color:var(--cyan)}
footer{margin-top:30px;border-top:1px solid var(--line);padding-top:14px;color:var(--muted-2);font:.8rem ui-monospace,Menlo,Consolas,monospace}
@media (max-width:480px){.thumb{width:44px;height:44px}.row{padding:12px}}
"""

ARCHIVE_JS = r"""
(function () {
  var PAGE = document.body.dataset.month || '';            // '' pour l'index, 'AAAA-MM' pour une archive mensuelle
  var MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  var $ = function (id) { return document.getElementById(id); };
  var state = { q: '', tags: [] }, data = null;

  function monthLabel(m) { return MONTHS[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4); }
  function url(u) { return /^[a-z]+:/.test(u) ? u : '../' + u; }
  function plain(h) { var d = document.createElement('div'); d.innerHTML = h; return d.textContent; }

  function prepare(d) {
    data = d; data.labels = {};
    ['themes', 'langages'].forEach(function (g) { Object.keys(d.tags[g]).forEach(function (k) { data.labels[k] = d.tags[g][k]; }); });
    data.news.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    data.news.forEach(function (e) {
      e.all = (e.themes || []).concat(e.langages || []);
      e.hay = (e.date + ' ' + e.title + ' ' + plain(e.text) + ' ' + e.all.map(function (t) { return t + ' ' + data.labels[t]; }).join(' ')).toLowerCase();
    });
  }

  function chips() {
    [['themes', 'chipThemes'], ['langages', 'chipLangs']].forEach(function (g) {
      var box = $(g[1]); box.textContent = '';
      Object.keys(data.tags[g[0]]).forEach(function (k) {
        var b = document.createElement('button'); b.type = 'button'; b.textContent = data.tags[g[0]][k]; b.dataset.tag = k;
        b.addEventListener('click', function () { var i = state.tags.indexOf(k); if (i < 0) state.tags.push(k); else state.tags.splice(i, 1); render(true); });
        box.appendChild(b);
      });
    });
  }

  function match(e) {
    if (!state.tags.every(function (t) { return e.all.indexOf(t) >= 0; })) return false;
    return state.q.toLowerCase().split(/\s+/).filter(Boolean).every(function (w) { return e.hay.indexOf(w) >= 0; });
  }

  function row(e) {
    var r = document.createElement('div'); r.className = 'row';
    var th = document.createElement('div'); th.className = 'thumb';
    if (e.thumb && e.thumb.img) { var im = document.createElement('img'); im.src = url(e.thumb.img); im.alt = ''; im.loading = 'lazy'; th.appendChild(im); }
    else if (e.thumb && e.thumb.svg) th.innerHTML = e.thumb.svg;
    var body = document.createElement('div'); body.className = 'body';
    var tg = document.createElement('div'); tg.className = 'tags';
    var d = document.createElement('span'); d.className = 'tag tag-date'; d.textContent = e.date; tg.appendChild(d);
    e.all.forEach(function (t) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'tag'; b.textContent = data.labels[t];
      b.addEventListener('click', function () { if (state.tags.indexOf(t) < 0) state.tags.push(t); render(true); window.scrollTo({ top: 0 }); });
      tg.appendChild(b);
    });
    var ds = document.createElement('div'); ds.className = 'desc';
    ds.innerHTML = '<a href="' + url(e.url).replace(/"/g, '&quot;') + '" target="_blank" rel="noopener"></a> — ' + e.text.replace(/href="(?![a-z]+:|[#\/.])/g, 'href="../');   // liens relatifs à la racine du blog
    ds.firstChild.textContent = e.title;
    body.appendChild(tg); body.appendChild(ds); r.appendChild(th); r.appendChild(body);
    return r;
  }

  function render(push) {
    var active = state.q.trim() !== '' || state.tags.length > 0;
    document.querySelectorAll('.chips button').forEach(function (b) { b.setAttribute('aria-pressed', String(state.tags.indexOf(b.dataset.tag) >= 0)); });
    $('clear').hidden = !active;
    var list = data.news.filter(function (e) { return active ? match(e) : (!PAGE || e.date.slice(0, 7) === PAGE); });
    var out = $('results'); out.textContent = '';
    $('count').textContent = active ? list.length + (list.length === 1 ? ' result' : ' results') + ' in all the archives' : '';
    if (!list.length) { var em = document.createElement('div'); em.className = 'empty'; em.textContent = 'No news matches.'; out.appendChild(em); }
    var cur = '', box = null;
    list.forEach(function (e) {
      var m = e.date.slice(0, 7);
      if (!PAGE || active) { if (m !== cur) { cur = m; var h = document.createElement('h3'); h.className = 'month'; h.textContent = monthLabel(m); out.appendChild(h); box = document.createElement('div'); box.className = 'log'; out.appendChild(box); } }
      else if (!box) { box = document.createElement('div'); box.className = 'log'; out.appendChild(box); }
      box.appendChild(row(e));
    });
    if (push) {
      var p = new URLSearchParams(); if (state.q.trim()) p.set('q', state.q.trim()); state.tags.forEach(function (t) { p.append('tag', t); });
      history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : ''));
    }
  }

  function start(d) {
    prepare(d); chips();
    var p = new URLSearchParams(location.search);
    state.q = p.get('q') || ''; state.tags = p.getAll('tag').filter(function (t) { return data.labels[t]; });
    $('q').value = state.q;
    $('q').addEventListener('input', function () { state.q = this.value; render(true); });
    $('clear').addEventListener('click', function () { state.q = ''; state.tags = []; $('q').value = ''; render(true); });
    render(false);
  }

  fetch('news.json').then(function (r) { if (!r.ok) throw 0; return r.json(); })
    .catch(function () { return JSON.parse($('news-data').textContent); })          // ouvert hors serveur (file://) : copie intégrée à la page
    .then(start);
})();
"""


def archive_page(d, news, labels, month, months):
    cnt = {m: sum(1 for e in news if e['date'][:7] == m) for m in months}
    nav = ['<a href="./"%s>All</a>' % (' aria-current="page"' if not month else '')]
    nav += ['<a href="%s.html"%s>%s (%d)</a>' % (m, ' aria-current="page"' if m == month else '', esc(month_label(m)), cnt[m]) for m in months]
    pager = ''
    if month:
        i = months.index(month)
        pager = '<div class="pager"><span>%s</span><span>%s</span></div>' % (
            ('<a href="%s.html">← %s</a>' % (months[i + 1], esc(month_label(months[i + 1])))) if i + 1 < len(months) else '',
            ('<a href="%s.html">%s →</a>' % (months[i - 1], esc(month_label(months[i - 1])))) if i > 0 else '')
    title = 'Archives — ' + (month_label(month) if month else 'all news')
    data = json.dumps(d, ensure_ascii=False).replace('</', '<\\/')
    return """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>%(title)s — csblog</title>
<meta name="description" content="Archives of the csblog news by month, searchable and filterable by theme and language.">
<!-- Fichier généré par tools/news.py à partir de archives/news.json : ne pas éditer à la main. -->
<style>%(css)s</style>
</head>
<body data-month="%(month)s">
<main>
  <header>
    <h1>Archives <span>/</span> %(label)s</h1>
    <a class="back" href="../">← back to the blog</a>
  </header>
  <div class="search">
    <input id="q" type="search" placeholder="Search the news…" aria-label="Search the news" autocomplete="off">
    <span class="count" id="count" aria-live="polite"></span>
  </div>
  <div class="filters">
    <h2>Themes</h2><div class="chips" id="chipThemes"></div>
    <h2>Languages</h2><div class="chips" id="chipLangs"></div>
    <button class="clear" id="clear" type="button" hidden>clear search and tags</button>
  </div>
  <nav class="months" aria-label="Months">%(nav)s</nav>
  <div id="results"></div>
  %(pager)s
  <footer>© 2026 Frédéric Delorme — mcgivrer · news index: <a href="news.json">news.json</a></footer>
</main>
<script type="application/json" id="news-data">%(data)s</script>
<script>%(js)s</script>
</body>
</html>
""" % dict(title=esc(title), css=ARCHIVE_CSS, month=month, label=esc(month_label(month) if month else 'all news'), nav=''.join(nav), pager=pager, data=data, js=ARCHIVE_JS)


def main():
    check = '--check' in sys.argv
    d, news, labels = load()
    months = sorted({e['date'][:7] for e in news}, reverse=True)
    files = {ROOT / 'archives' / 'index.html': archive_page(d, news, labels, '', months)}
    for m in months:
        files[ROOT / 'archives' / ('%s.html' % m)] = archive_page(d, news, labels, m, months)
    home = HOME.read_text(encoding='utf-8')
    if START not in home or END not in home: sys.exit('marqueurs NEWS:START / NEWS:END absents de index.html')
    a, b = home.index(START), home.index(END) + len(END)
    files[HOME] = home[:a] + home_block(news, labels) + home[b:]
    stale = [p for p, c in files.items() if not p.exists() or p.read_text(encoding='utf-8') != c]
    if check:
        if stale: sys.exit('à régénérer (python3 tools/news.py) : ' + ', '.join(str(p.relative_to(ROOT)) for p in stale))
        print('à jour (%d fichiers)' % len(files)); return
    for p in stale: p.write_text(files[p], encoding='utf-8')
    print('%d fichiers générés, %d inchangés ; %d news, %d mois' % (len(stale), len(files) - len(stale), len(news), len(months)))


if __name__ == '__main__':
    main()

// Post viewer: list with search / category filter, and a detail view routed by #post-<id>.
import { sanitizeWordPressContent, toPlainText } from './sanitize-wordpress-content.js';

const PAGE_SIZE = 12;
const SPAM_CATEGORY = 'Uncategorized'; // in this database it holds injected casino spam
const app = document.getElementById('app');
const state = { posts: [], query: '', cat: '', showSpam: false, shown: PAGE_SIZE };

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmtDate = (d) => new Date(d.replace(' ', 'T')).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
const isSpam = (p) => p.cats.length === 0 || p.cats.every((c) => c === SPAM_CATEGORY || c === 'public');

async function loadPosts() {
  const res = await fetch('data/colanh-posts.json');
  if (!res.ok) throw new Error(`Không đọc được data/colanh-posts.json (HTTP ${res.status})`);
  const data = await res.json();
  return data.posts.map((p) => {
    const text = toPlainText(p.content);
    return { ...p, text, search: norm(`${p.title} ${text}`), summary: (p.excerpt || text).slice(0, 180) };
  });
}

function visiblePosts() {
  const q = norm(state.query.trim());
  return state.posts.filter((p) =>
    (state.showSpam || !isSpam(p)) &&
    (!state.cat || p.cats.includes(state.cat)) &&
    (!q || p.search.includes(q)));
}

function categoryOptions() {
  const counts = {};
  state.posts.filter((p) => state.showSpam || !isSpam(p)).forEach((p) => p.cats.forEach((c) => (counts[c] = (counts[c] || 0) + 1)));
  return Object.entries(counts).sort((a, b) => b[1] - a[1])
    .map(([c, n]) => `<option value="${esc(c)}" ${c === state.cat ? 'selected' : ''}>${esc(c)} (${n})</option>`).join('');
}

function card(p) {
  return `<a class="card ${isSpam(p) ? 'is-spam' : ''}" href="#post-${p.id}">
    <div class="thumb"><div class="thumb-missing">Cỏ Lành</div></div>
    <div class="card-body">
      <div class="meta">${fmtDate(p.date)} · ${esc(p.cats.join(', ') || 'Không chuyên mục')}</div>
      <h2>${esc(p.title)}</h2>
      <p>${esc(p.summary)}…</p>
    </div></a>`;
}

function renderList() {
  const list = visiblePosts();
  app.innerHTML = `
    <section class="toolbar">
      <input id="q" type="search" placeholder="Tìm theo tiêu đề hoặc nội dung…" value="${esc(state.query)}">
      <select id="cat"><option value="">Tất cả chuyên mục</option>${categoryOptions()}</select>
      ${state.posts.some(isSpam) ? `<label class="spam-toggle"><input id="spam" type="checkbox" ${state.showSpam ? 'checked' : ''}> Hiện bài nghi spam</label>` : ''}
    </section>
    <p class="count">${list.length} bài viết</p>
    <section class="grid">${list.slice(0, state.shown).map(card).join('') || '<p class="empty">Không có bài nào khớp.</p>'}</section>
    ${list.length > state.shown ? `<button id="more" class="more">Xem thêm (${list.length - state.shown} bài)</button>` : ''}`;

  const q = document.getElementById('q');
  q.addEventListener('input', () => { state.query = q.value; state.shown = PAGE_SIZE; renderList(); document.getElementById('q').focus(); });
  document.getElementById('cat').addEventListener('change', (e) => { state.cat = e.target.value; state.shown = PAGE_SIZE; renderList(); });
  document.getElementById('spam')?.addEventListener('change', (e) => { state.showSpam = e.target.checked; state.cat = ''; state.shown = PAGE_SIZE; renderList(); });
  document.getElementById('more')?.addEventListener('click', () => { state.shown += PAGE_SIZE; renderList(); });
}

function renderPost(id) {
  const p = state.posts.find((x) => x.id === id);
  if (!p) { app.innerHTML = '<p class="empty">Không tìm thấy bài viết. <a href="#">Về danh sách</a></p>'; return; }
  app.innerHTML = `
    <article class="post">
      <a class="back" href="#">← Danh sách bài viết</a>
      ${isSpam(p) ? '<div class="warn">Bài này nằm trong nhóm nghi spam (Uncategorized). Không bấm vào link trong bài.</div>' : ''}
      <div class="meta">${fmtDate(p.date)} · ${esc(p.author || '')} · ${esc(p.cats.join(', '))} · ID ${p.id}</div>
      <h1>${esc(p.title)}</h1>
      <div class="content">${sanitizeWordPressContent(p.content)}</div>
    </article>`;
  window.scrollTo(0, 0);
}

// "Về chúng tôi" page, taken from the old WordPress About us page (ID 31, Elementor content).
async function renderAbout() {
  app.innerHTML = '<p class="empty">Đang tải…</p>';
  try {
    const res = await fetch('data/colanh-about-us.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const about = await res.json();
    app.innerHTML = `
      <article class="post">
        <a class="back" href="#">← Danh sách bài viết</a>
        <h1>${esc(about.title)}</h1>
        <div class="content">${sanitizeWordPressContent(about.content)}</div>
      </article>`;
    window.scrollTo(0, 0);
  } catch (err) {
    app.innerHTML = `<p class="empty">Không tải được trang Về chúng tôi (${esc(err.message)}).</p>`;
  }
}

function route() {
  const m = location.hash.match(/^#post-(\d+)$/);
  if (location.hash === '#ve-chung-toi') renderAbout();
  else if (m) renderPost(Number(m[1]));
  else renderList();
}

loadPosts()
  .then((posts) => { state.posts = posts; window.addEventListener('hashchange', route); route(); })
  .catch((err) => { app.innerHTML = `<p class="empty">${esc(err.message)}. Hãy mở trang qua máy chủ cục bộ: node serve-local-static-files.js</p>`; });

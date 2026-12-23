const $ = (s) => document.querySelector(s);
const MB = 1024 * 1024;
const LARGE = 25 * MB;
const CHUNK = 8 * MB;
const mediaInput = $('#mediaInput'), fileInput = $('#fileInput'), dialog = $('#guideDialog');
let items = [], activeFilter = 'all', toastTimer, busy = false, filterAfterPick = null;

const EMPTY = {
  start: ['Seu espaço começa aqui', 'Selecione fotos, vídeos ou documentos. Vamos analisar tudo localmente.'],
  large: ['Nenhum arquivo grande', 'Nenhum dos arquivos selecionados tem 25 MB ou mais.'],
  duplicate: ['Nenhum duplicado encontrado', 'Os arquivos selecionados têm conteúdos diferentes entre si.']
};

function formatBytes(bytes) {
  const n = (value, digits) => value.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < MB) return `${n(bytes / 1024, 0)} KB`;
  if (bytes < 1024 * MB) return `${n(bytes / MB, 1)} MB`;
  return `${n(bytes / 1024 / MB, 2)} GB`;
}
function toast(message) {
  const el = $('#toast'); el.textContent = message; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}
function pick(input, filter = 'all') {
  if (busy) return toast('Aguarde a análise terminar');
  filterAfterPick = filter; input.click();
}
function setFilter(filter) {
  activeFilter = filter;
  document.querySelectorAll('[data-filter]').forEach((b) => {
    const on = b.dataset.filter === filter;
    b.classList.toggle('active', on); b.setAttribute('aria-pressed', on);
  });
  render();
}
function showResults() {
  const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  $('#results').scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
}

$('#pickHero').onclick = $('#pickPhotos').onclick = () => pick(mediaInput);
$('#pickEmpty').onclick = () => pick(fileInput);
$('#pickFiles').onclick = () => pick(fileInput, 'large');
$('#showDuplicates').onclick = () => { setFilter('duplicate'); showResults(); };
$('#whatsappInfo').onclick = $('#waGuide').onclick = () => dialog.showModal();
$('#closeDialog').onclick = $('#doneDialog').onclick = () => dialog.close();
dialog.onclick = (e) => { if (e.target === dialog) dialog.close(); };
$('#clearAll').onclick = clearAll;
document.querySelectorAll('[data-filter]').forEach((b) => { b.onclick = () => setFilter(b.dataset.filter); });
mediaInput.onchange = fileInput.onchange = fileEvent;

const keyOf = (f) => `${f.name}|${f.size}|${f.lastModified}`;

async function fileEvent(e) {
  const incoming = [...e.target.files];
  e.target.value = '';
  if (!incoming.length || busy) return;
  const known = new Set(items.map(keyOf));
  const fresh = incoming.filter((f) => !known.has(keyOf(f)));
  if (!fresh.length) return toast('Esses arquivos já estão na lista');

  setBusy(true);
  let failed = 0;
  try {
    for (const file of fresh) {
      items.push({
        file, name: file.name, size: file.size, type: file.type, lastModified: file.lastModified, hash: '',
        url: file.type.startsWith('image/') ? URL.createObjectURL(file) : null
      });
    }
    failed = await hashCandidates();
  } finally {
    setBusy(false);
    updateStats();
    setFilter(filterAfterPick || 'all');
    showResults();
  }
  const n = fresh.length;
  const done = n === 1 ? '1 arquivo analisado' : `${n} arquivos analisados`;
  toast(failed ? `${done}. ${failed} não puderam ser comparados` : `${done} no seu dispositivo`);
}

// Tamanhos diferentes nunca são duplicados: só lê arquivos com o mesmo tamanho.
async function hashCandidates() {
  const sizes = new Map();
  items.forEach((x) => sizes.set(x.size, (sizes.get(x.size) || 0) + 1));
  const todo = items.filter((x) => x.size > 0 && !x.hash && sizes.get(x.size) > 1);
  let failed = 0;
  for (const [i, item] of todo.entries()) {
    $('#progress').textContent = `Comparando ${i + 1} de ${todo.length}…`;
    try { item.hash = await hashFile(item.file); } catch { failed++; }
  }
  return failed;
}

// Lê em blocos de 8 MB para não carregar vídeos inteiros na memória.
async function hashFile(file) {
  const digests = [];
  for (let start = 0; start < file.size; start += CHUNK) {
    const data = await file.slice(start, start + CHUNK).arrayBuffer();
    digests.push(new Uint8Array(await crypto.subtle.digest('SHA-256', data)));
  }
  const all = await new Blob(digests).arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', all);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function setBusy(value) {
  busy = value;
  $('#progress').hidden = !value;
  $('#progress').textContent = 'Analisando…';
  $('#clearAll').disabled = value;
}
function clearAll() {
  if (busy) return;
  items.forEach((x) => x.url && URL.revokeObjectURL(x.url));
  items = []; updateStats(); setFilter('all');
}
function duplicateSet() {
  const counts = new Map();
  items.forEach((x) => { if (x.hash) counts.set(x.hash, (counts.get(x.hash) || 0) + 1); });
  return new Set([...counts].filter(([, n]) => n > 1).map(([h]) => h));
}
function updateStats() {
  const [value, unit] = formatBytes(items.reduce((s, x) => s + x.size, 0)).split(' ');
  const small = document.createElement('small'); small.textContent = unit;
  $('#fileCount').textContent = items.length;
  $('#totalSize').replaceChildren(`${value} `, small);
  $('#clearAll').hidden = !items.length;
}
function render() {
  const dup = duplicateSet();
  let list = [...items].sort((a, b) => b.size - a.size);
  if (activeFilter === 'large') list = list.filter((x) => x.size >= LARGE);
  if (activeFilter === 'duplicate') {
    // Mantém as cópias do mesmo arquivo lado a lado.
    list = list.filter((x) => dup.has(x.hash)).sort((a, b) => b.size - a.size || a.hash.localeCompare(b.hash));
  }
  const [title, text] = EMPTY[items.length ? activeFilter : 'start'] || EMPTY.start;
  $('#emptyState').hidden = list.length > 0;
  $('#emptyTitle').textContent = title; $('#emptyText').textContent = text;
  $('#resultCount').textContent = `${list.length} ${list.length === 1 ? 'item' : 'itens'}`;
  $('#fileList').replaceChildren(...list.map((item) => fileRow(item, dup.has(item.hash))));
}
function el(className, text = '') {
  const node = document.createElement('div'); node.className = className; node.textContent = text; return node;
}
function fileRow(item, isDuplicate) {
  const row = el('file-row'), thumb = el('file-thumb'), meta = el('file-meta');
  const fallback = item.type.startsWith('video/') ? '▶' : '▤';
  if (item.url) {
    const img = document.createElement('img');
    img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
    img.onerror = () => { thumb.textContent = fallback; };
    img.src = item.url; thumb.append(img);
  } else thumb.textContent = fallback;
  meta.append(el('file-name', item.name), el('file-sub', item.type || 'Arquivo'));
  row.append(thumb, meta, el('file-size', formatBytes(item.size)));
  if (isDuplicate) row.append(el('tag', 'Duplicado'));
  return row;
}

updateStats(); setFilter('all');
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('Service Worker:', err)));
}

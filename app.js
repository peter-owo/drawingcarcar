const REPO = 'peter-owo/drawingcarcar';
const BRANCH = 'main';
const API_FILE = `https://api.github.com/repos/${REPO}/contents/progress.json`;
const API_HEADERS = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };

let parts = [];
let progress = { version: 1, items: {} };
let token = sessionStorage.getItem('drawingcarcar-token') || '';
let saveQueue = [];
let saving = false;

const $ = id => document.getElementById(id);
const status = (message, mode = '') => {
  $('sync-status').textContent = message;
  $('sync-status').className = `sync-status ${mode ? `is-${mode}` : ''}`;
};
const apiHeaders = () => token ? { ...API_HEADERS, Authorization: `Bearer ${token}` } : API_HEADERS;
const decode = content => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(content.replace(/\s/g, '')), c => c.charCodeAt(0))));
const encode = value => {
  const bytes = new TextEncoder().encode(JSON.stringify(value, null, 2) + '\n');
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
};

async function readRemote() {
  const response = await fetch(`${API_FILE}?ref=${BRANCH}&t=${Date.now()}`, { headers: apiHeaders(), cache: 'no-store' });
  if (!response.ok) throw new Error(`GitHub 回應 ${response.status}`);
  const file = await response.json();
  return { sha: file.sha, data: decode(file.content) };
}

function mergedProgress(remote) {
  const items = {};
  for (const part of parts) items[part.id] = remote.items?.[part.id] || progress.items[part.id] || { done: part.initiallyDone, by: '' };
  return { version: 1, items };
}

function refreshFilters() {
  const personSelect = $('person-filter');
  const previous = personSelect.value;
  personSelect.replaceChildren(new Option('全部完成者', 'all'), new Option('未填寫', '__blank__'));
  const people = [...new Set(Object.values(progress.items).map(item => item.by?.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'zh-Hant'));
  for (const person of people) personSelect.add(new Option(person, person));
  personSelect.value = [...personSelect.options].some(option => option.value === previous) ? previous : 'all';
}

function render() {
  const query = $('search').value.trim().toLocaleLowerCase();
  const statusFilter = $('status-filter').value;
  const personFilter = $('person-filter').value;
  const groupFilter = $('group-filter').value;
  const filtered = parts.filter(part => {
    const item = progress.items[part.id];
    if (query && !`${part.number} ${part.name} ${part.group}`.toLocaleLowerCase().includes(query)) return false;
    if (statusFilter === 'done' && !item.done) return false;
    if (statusFilter === 'todo' && item.done) return false;
    if (personFilter === '__blank__' && item.by?.trim()) return false;
    if (personFilter !== 'all' && personFilter !== '__blank__' && item.by?.trim() !== personFilter) return false;
    if (groupFilter !== 'all' && part.group !== groupFilter) return false;
    return true;
  });
  const done = parts.filter(part => progress.items[part.id].done).length;
  $('total-count').textContent = parts.length;
  $('done-count').textContent = done;
  $('todo-count').textContent = parts.length - done;
  $('percent-count').textContent = `${Math.round(done / parts.length * 100)}%`;
  $('progress-fill').style.width = `${done / parts.length * 100}%`;
  $('result-count').textContent = `顯示 ${filtered.length} / ${parts.length} 項`;
  $('empty-state').hidden = filtered.length > 0;

  const fragment = document.createDocumentFragment();
  for (const part of filtered) {
    const item = progress.items[part.id];
    const row = document.createElement('tr');
    const number = row.insertCell();
    number.className = 'part-number'; number.textContent = part.number;
    const imageCell = row.insertCell();
    const image = document.createElement('img');
    image.className = 'part-image'; image.src = part.image; image.alt = `${part.name}零件圖`; image.loading = 'lazy';
    imageCell.append(image);
    const nameCell = row.insertCell();
    const name = document.createElement('div'); name.className = 'part-name'; name.textContent = part.name;
    const meta = document.createElement('div'); meta.className = 'part-meta';
    const pageLink = document.createElement('a'); pageLink.href = `manual.pdf#page=${part.page}`; pageLink.target = '_blank'; pageLink.rel = 'noopener'; pageLink.textContent = `說明書 p.${part.page}`;
    meta.append(pageLink);
    if (part.cad) meta.append(document.createTextNode(' · 有 CAD 檔'));
    nameCell.append(name, meta);
    const doneCell = row.insertCell();
    const doneLabel = document.createElement('label'); doneLabel.className = 'done-label';
    const checkbox = document.createElement('input'); checkbox.type = 'checkbox'; checkbox.checked = !!item.done; checkbox.disabled = !token;
    checkbox.setAttribute('aria-label', `${part.name}已完成`);
    checkbox.addEventListener('change', () => updatePart(part.id, { done: checkbox.checked }));
    const doneText = document.createElement('span'); doneText.textContent = item.done ? '已完成' : '未完成';
    doneLabel.append(checkbox, doneText); doneCell.append(doneLabel);
    const personCell = row.insertCell();
    const input = document.createElement('input'); input.className = 'person-input'; input.type = 'text'; input.maxLength = 60; input.value = item.by || ''; input.placeholder = token ? '填寫姓名' : '尚未登記'; input.disabled = !token;
    input.setAttribute('aria-label', `${part.name}完成者`);
    input.addEventListener('change', () => updatePart(part.id, { by: input.value.trim() }));
    input.addEventListener('keydown', event => { if (event.key === 'Enter') input.blur(); });
    personCell.append(input);
    fragment.append(row);
  }
  $('parts-body').replaceChildren(fragment);
  $('connect-button').textContent = token ? '編輯已啟用' : '啟用編輯';
}

function updatePart(id, patch) {
  progress.items[id] = { ...progress.items[id], ...patch };
  saveQueue.push({ id, snapshot: { ...progress.items[id] } });
  refreshFilters(); render();
  void flushQueue();
}

async function flushQueue() {
  if (saving || !token) return;
  saving = true;
  $('retry-button').hidden = true;
  while (saveQueue.length) {
    const change = saveQueue[0];
    status('正在同步變更');
    let saved = false;
    for (let attempt = 0; attempt < 4 && !saved; attempt++) {
      try {
        const latest = await readRemote();
        const data = mergedProgress(latest.data);
        data.items[change.id] = change.snapshot;
        const response = await fetch(API_FILE, {
          method: 'PUT', headers: { ...apiHeaders(), 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: `Update ${change.id} progress`, content: encode(data), sha: latest.sha, branch: BRANCH })
        });
        if (response.status === 409) continue;
        if (!response.ok) throw new Error(`儲存失敗（${response.status}）`);
        saved = true;
      } catch (error) {
        status(error.message, 'error');
        break;
      }
    }
    if (!saved) {
      status('同步失敗，請重試', 'error');
      $('retry-button').hidden = false;
      saving = false;
      return;
    }
    saveQueue.shift();
  }
  saving = false;
  status('已同步至 GitHub', 'online');
}

async function refreshRemote() {
  if (saving || saveQueue.length || document.activeElement?.classList.contains('person-input')) return;
  try {
    const remote = await readRemote();
    progress = mergedProgress(remote.data);
    $('retry-button').hidden = true;
    refreshFilters(); render();
    status('已與 GitHub 同步', 'online');
  } catch (error) {
    status(`無法讀取共用進度：${error.message}`, 'error');
    $('retry-button').hidden = false;
  }
}

async function connect(event) {
  event.preventDefault();
  const candidate = $('github-token').value.trim();
  $('connect-error').textContent = '';
  try {
    const response = await fetch('https://api.github.com/user', { headers: { ...API_HEADERS, Authorization: `Bearer ${candidate}` } });
    if (!response.ok) throw new Error('Token 無效，請重新檢查。');
    token = candidate;
    await readRemote();
    sessionStorage.setItem('drawingcarcar-token', token);
    $('connect-dialog').close();
    $('github-token').value = '';
    render();
    if (saveQueue.length) void flushQueue();
    else await refreshRemote();
  } catch (error) {
    token = '';
    $('connect-error').textContent = `${error.message} 請確認此帳號也有儲存庫存取權。`;
  }
}

async function init() {
  try {
    const [partResponse, progressResponse] = await Promise.all([fetch('parts.json'), fetch('progress.json')]);
    if (!partResponse.ok || !progressResponse.ok) throw new Error('無法載入清單檔案');
    parts = await partResponse.json();
    progress = mergedProgress(await progressResponse.json());
    const groups = [...new Set(parts.map(part => part.group))];
    for (const group of groups) $('group-filter').add(new Option(group, group));
    refreshFilters(); render();
    await refreshRemote();
    setInterval(refreshRemote, 90000);
  } catch (error) {
    status(`無法載入：${error.message}`, 'error');
  }
}

$('search').addEventListener('input', render);
for (const id of ['status-filter', 'person-filter', 'group-filter']) $(id).addEventListener('change', render);
$('clear-filters').addEventListener('click', () => {
  $('search').value = ''; $('status-filter').value = 'all'; $('person-filter').value = 'all'; $('group-filter').value = 'all'; render();
});
$('connect-button').addEventListener('click', () => token ? (sessionStorage.removeItem('drawingcarcar-token'), token = '', render(), status('編輯已關閉')) : $('connect-dialog').showModal());
$('close-dialog').addEventListener('click', () => $('connect-dialog').close());
$('retry-button').addEventListener('click', () => { if (saveQueue.length) void flushQueue(); else void refreshRemote(); });
$('connect-form').addEventListener('submit', connect);
void init();

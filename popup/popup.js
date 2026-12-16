import { addClip, clearReadClips, getClips, getSettings, markClipRead, removeClip, toggleClipRead } from '../utils/storage.js';

const clipsNode = document.querySelector('#clips');
const searchNode = document.querySelector('#search');
const filterNode = document.querySelector('#filter');
const messageNode = document.querySelector('#message');
let clips = [];
let settings = {};

function dateLabel(value) {
  return new Date(value).toLocaleString('ru-RU');
}

function render() {
  const query = searchNode.value.trim().toLowerCase();
  const mode = filterNode.value;
  const visible = clips.filter((clip) => {
    const matchesQuery = `${clip.text} ${clip.title} ${clip.url}`.toLowerCase().includes(query);
    const matchesMode = mode === 'all' || (mode === 'unread' && !clip.read) || (mode === 'quote' && clip.type === 'quote');
    return matchesQuery && matchesMode;
  });
  clipsNode.replaceChildren();

  if (!visible.length) {
    const empty = document.createElement('p');
    empty.textContent = 'Записей нет';
    clipsNode.append(empty);
    return;
  }

  for (const clip of visible) {
    const card = document.createElement('article');
    card.className = `clip${clip.read ? '' : ' unread'}`;
    card.dataset.id = clip.id;
    const type = document.createElement('span');
    type.className = 'meta';
    type.textContent = clip.type === 'quote' ? 'Цитата' : 'Страница';
    const link = document.createElement('a');
    link.className = 'clip-title';
    link.href = clip.url;
    link.textContent = clip.type === 'quote' ? clip.text : clip.title || clip.url;
    link.dataset.action = 'open';
    const source = document.createElement('div');
    source.className = 'meta';
    try { source.textContent = `${new URL(clip.url).hostname} · ${dateLabel(clip.createdAt)}`; }
    catch { source.textContent = dateLabel(clip.createdAt); }
    const actions = document.createElement('div');
    actions.className = 'actions';
    actions.append(
      actionButton(clip.read ? 'Не прочитано' : 'Прочитано', 'read'),
      actionButton('Копировать', 'copy'),
      actionButton('Удалить', 'delete')
    );
    card.append(type, link, source, actions);
    clipsNode.append(card);
  }
}

function actionButton(label, action) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.dataset.action = action;
  return button;
}

async function refresh() {
  [clips, settings] = await Promise.all([getClips(), getSettings()]);
  render();
}

document.querySelector('#save-page').addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url || /^(chrome|edge|about):\/\//i.test(tab.url)) {
    messageNode.textContent = 'Эту системную страницу сохранить нельзя';
    return;
  }
  const result = await addClip({ type: 'page', title: tab.title, url: tab.url, text: tab.title || tab.url });
  messageNode.textContent = result.added ? 'Страница сохранена' : result.reason === 'duplicate' ? 'Страница уже сохранена' : 'Не удалось сохранить страницу';
  await refresh();
});

searchNode.addEventListener('input', render);
filterNode.addEventListener('change', render);

clipsNode.addEventListener('click', async (event) => {
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const card = target.closest('.clip');
  const clip = clips.find((item) => item.id === card?.dataset.id);
  if (!clip) return;

  if (target.dataset.action === 'open') {
    event.preventDefault();
    await chrome.tabs.create({ url: clip.url });
    if (settings.autoMarkRead && !clip.read) await markClipRead(clip.id);
  } else if (target.dataset.action === 'read') {
    await toggleClipRead(clip.id);
  } else if (target.dataset.action === 'copy') {
    await navigator.clipboard.writeText(clip.type === 'quote' ? clip.text : clip.url);
    messageNode.textContent = 'Скопировано';
  } else if (target.dataset.action === 'delete') {
    await removeClip(clip.id);
  }
  await refresh();
});

document.querySelector('#clear-read').addEventListener('click', async () => {
  await clearReadClips();
  await refresh();
});

document.querySelector('#export').addEventListener('click', async () => {
  const blob = new Blob([JSON.stringify(clips, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'web-clipper-export.json';
  link.click();
  messageNode.textContent = 'Экспорт создан: web-clipper-export.json';
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

document.querySelector('#options').addEventListener('click', () => chrome.runtime.openOptionsPage());
chrome.storage.onChanged.addListener((changes, areaName) => {
  if ((areaName === 'local' && changes.clips) || (areaName === 'sync' && changes.settings)) refresh();
});

refresh();


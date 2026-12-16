import { addClip, getClips, getSettings } from './utils/storage.js';

async function updateBadge() {
  const [clips, settings] = await Promise.all([getClips(), getSettings()]);
  const unread = clips.filter((clip) => !clip.read).length;
  await chrome.action.setBadgeBackgroundColor({ color: settings.badgeColor });
  await chrome.action.setBadgeText({ text: unread === 0 ? '' : unread > 99 ? '99+' : String(unread) });
}

async function flashBadge(text) {
  await chrome.action.setBadgeBackgroundColor({ color: '#219653' });
  await chrome.action.setBadgeText({ text });
  setTimeout(() => updateBadge().catch(() => {}), 800);
}

async function storeFromTab(type, text, tab) {
  if (!tab?.url || /^(chrome|edge|about):\/\//i.test(tab.url)) return { added: false, reason: 'restricted' };
  const result = await addClip({
    type,
    text: type === 'quote' ? text : tab.title || tab.url,
    title: tab.title || '',
    url: tab.url
  });
  if (result.added) await flashBadge('OK');
  return result;
}

chrome.runtime.onInstalled.addListener(async () => {
  await chrome.contextMenus.removeAll();
  chrome.contextMenus.create({ id: 'save-selection', title: 'Сохранить цитату в Web Clipper', contexts: ['selection'] });
  chrome.contextMenus.create({ id: 'save-page', title: 'Сохранить страницу в Web Clipper', contexts: ['page'] });
  await updateBadge();
});

chrome.runtime.onStartup.addListener(() => updateBadge().catch(() => {}));

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'save-selection' && info.selectionText) {
    const result = await storeFromTab('quote', info.selectionText, tab);
    if (!result.added && result.reason === 'duplicate') await flashBadge('DUP');
    else if (!result.added) await updateBadge();
  }
  if (info.menuItemId === 'save-page') {
    const result = await storeFromTab('page', '', tab);
    if (!result.added && result.reason === 'duplicate') await flashBadge('DUP');
    else if (!result.added) await updateBadge();
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'save-current-tab') return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const result = await storeFromTab('page', '', tab);
  if (!result.added && result.reason === 'duplicate') await flashBadge('DUP');
  else if (!result.added) await updateBadge();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if ((areaName === 'local' && changes.clips) || (areaName === 'sync' && changes.settings)) {
    updateBadge().catch(() => {});
  }
});

updateBadge().catch(() => {});

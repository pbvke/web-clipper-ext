const DEFAULT_SETTINGS = {
  badgeColor: '#1f1f1f',
  maxItems: 50,
  autoMarkRead: true
};

export async function getClips() {
  const { clips = [] } = await chrome.storage.local.get({ clips: [] });
  return clips;
}

export async function addClip(data) {
  const clips = await getClips();
  const type = data.type === 'quote' ? 'quote' : 'page';
  const text = String(data.text || '');
  const url = String(data.url || '');

  if (clips.some((clip) => clip.url === url && clip.text === text)) {
    return { added: false, reason: 'duplicate' };
  }

  const settings = await getSettings();
  const clip = {
    id: crypto.randomUUID(),
    type,
    text,
    title: String(data.title || ''),
    url,
    createdAt: new Date().toISOString(),
    read: false
  };
  const updated = [clip, ...clips].slice(0, settings.maxItems);
  await chrome.storage.local.set({ clips: updated });
  return { added: true, clip };
}

export async function removeClip(id) {
  const clips = await getClips();
  await chrome.storage.local.set({ clips: clips.filter((clip) => clip.id !== id) });
}

export async function toggleClipRead(id) {
  const clips = await getClips();
  await chrome.storage.local.set({ clips: clips.map((clip) => clip.id === id ? { ...clip, read: !clip.read } : clip) });
}

export async function markClipRead(id) {
  const clips = await getClips();
  await chrome.storage.local.set({ clips: clips.map((clip) => clip.id === id ? { ...clip, read: true } : clip) });
}

export async function clearReadClips() {
  const clips = await getClips();
  await chrome.storage.local.set({ clips: clips.filter((clip) => !clip.read) });
}

export async function getSettings() {
  const { settings = {} } = await chrome.storage.sync.get({ settings: {} });
  return { ...DEFAULT_SETTINGS, ...settings };
}

export async function saveSettings(settings) {
  const maxItems = Math.min(200, Math.max(10, Number(settings.maxItems) || DEFAULT_SETTINGS.maxItems));
  const value = {
    badgeColor: /^#[0-9a-f]{6}$/i.test(settings.badgeColor) ? settings.badgeColor : DEFAULT_SETTINGS.badgeColor,
    maxItems,
    autoMarkRead: Boolean(settings.autoMarkRead)
  };
  await chrome.storage.sync.set({ settings: value });
  const clips = await getClips();
  if (clips.length > maxItems) await chrome.storage.local.set({ clips: clips.slice(0, maxItems) });
  return value;
}

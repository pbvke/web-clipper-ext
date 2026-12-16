import { getSettings, saveSettings } from '../utils/storage.js';

const colorInput = document.querySelector('#badge-color');
const maxInput = document.querySelector('#max-items');
const autoReadInput = document.querySelector('#auto-read');
const message = document.querySelector('#message');

const settings = await getSettings();
colorInput.value = settings.badgeColor;
maxInput.value = settings.maxItems;
autoReadInput.checked = settings.autoMarkRead;

document.querySelector('#settings-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const value = await saveSettings({
    badgeColor: colorInput.value,
    maxItems: maxInput.value,
    autoMarkRead: autoReadInput.checked
  });
  maxInput.value = value.maxItems;
  message.textContent = 'Настройки сохранены';
});

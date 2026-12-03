// Clique no ícone: no Mermaid Live abre/fecha o painel; em qualquer outra aba abre o Mermaid Live.
chrome.action.onClicked.addListener(async (tab) => {
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'jm-toggle' });
  } catch {
    await chrome.storage.local.set({ jm_open: true });
    await chrome.tabs.create({ url: 'https://mermaid.live/edit' });
  }
});

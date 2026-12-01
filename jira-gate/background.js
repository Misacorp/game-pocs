const render = (enabled) => {
  chrome.action.setBadgeText({ text: enabled ? 'ON' : '' });
  chrome.action.setBadgeBackgroundColor({ color: '#0C66E4' });
  chrome.action.setTitle({ title: `Jira Gate: ${enabled ? 'ON' : 'OFF'}` });
};

const sync = () => chrome.storage.local.get({ enabled: true }, ({ enabled }) => render(enabled));

chrome.runtime.onInstalled.addListener(sync);
chrome.runtime.onStartup.addListener(sync);

chrome.action.onClicked.addListener(() => {
  chrome.storage.local.get({ enabled: true }, ({ enabled }) => {
    chrome.storage.local.set({ enabled: !enabled }, () => render(!enabled));
  });
});

// Background service worker

chrome.runtime.onInstalled.addListener(() => {
  chrome.action.setBadgeBackgroundColor({ color: '#89b4fa' });
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'UPDATE_BADGE') {
    const text = msg.count > 0 ? String(msg.count) : '';
    chrome.action.setBadgeText({ text });
  }
});

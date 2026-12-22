chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "KOKOMI_CAPTURE_JOB" || !message.payload || !sender.tab?.id) return;

  chrome.tabs.query({ url: ["http://localhost:3000/assistant*", "https://kokomi-tan.vercel.app/assistant*"] }, (tabs) => {
    const tab = tabs.find((item) => item.id !== sender.tab.id);
    if (!tab?.id) {
      sendResponse({ ok: false });
      return;
    }
    chrome.tabs.sendMessage(tab.id, { type: "KOKOMI_JOB_CAPTURED", payload: message.payload }, () => {
      sendResponse({ ok: !chrome.runtime.lastError });
    });
  });
  return true;
});

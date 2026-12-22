chrome.runtime.onMessage.addListener((message) => {
  if (message?.type !== "KOKOMI_JOB_CAPTURED" || !message.payload) return;
  window.postMessage({ source: "kokomi-job-capture-extension", payload: message.payload }, location.origin);
});

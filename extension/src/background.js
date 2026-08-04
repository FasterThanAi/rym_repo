// MV3 service workers are ephemeral — Chrome unloads them whenever idle, so
// no app state should ever live here. This file only handles lifecycle
// logging; all real state lives in chrome.storage.local or the backend.
chrome.runtime.onInstalled.addListener((details) => {
  console.log(`[MeetSum] ${details.reason}`, details);
});

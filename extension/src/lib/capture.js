const RESTRICTED_PREFIXES = [
  'chrome://',
  'chrome-extension://',
  'edge://',
  'about:',
  'devtools://',
  'view-source:',
  'https://chrome.google.com/webstore',
  'https://chromewebstore.google.com',
];

function isRestrictedUrl(url) {
  return RESTRICTED_PREFIXES.some((prefix) => url.startsWith(prefix));
}

/**
 * Reads the current tab's selected text (if any), title, and URL by
 * injecting a tiny function into the page. Chrome cannot inject scripts
 * into chrome://, extension, or web-store pages — those are guarded
 * up front with a friendly error rather than letting the raw
 * "Cannot access contents of..." error reach the UI.
 *
 * @returns {Promise<{ text: string, title: string, url: string }>}
 */
export async function captureFromPage() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab?.id || !tab.url) {
    throw new Error('This page cannot be read. Paste your notes instead.');
  }
  if (isRestrictedUrl(tab.url)) {
    throw new Error('This page cannot be read. Paste your notes instead.');
  }

  let results;
  try {
    results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => ({
        text: window.getSelection?.().toString().trim() || '',
        title: document.title,
        url: location.href,
      }),
    });
  } catch {
    throw new Error('This page cannot be read. Paste your notes instead.');
  }

  return results?.[0]?.result ?? { text: '', title: tab.title ?? '', url: tab.url };
}

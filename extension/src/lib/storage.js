/**
 * Thin promisified wrappers over chrome.storage.local. The callback-based
 * chrome.storage API predates promises; MV3 service workers and popups both
 * work far more predictably with async/await.
 */

/** @param {string|string[]} keys @returns {Promise<Record<string, any>>} */
export function storageGet(keys) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get(keys, (result) => {
      if (chrome.runtime.lastError) reject(chrome.runtime.lastError);
      else resolve(result);
    });
  });
}

/** @param {Record<string, any>} items */
export function storageSet(items) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set(items, () => {
      if (chrome.runtime.lastError) reject(chrome.runtime.lastError);
      else resolve();
    });
  });
}

/** @param {string|string[]} keys */
export function storageRemove(keys) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.remove(keys, () => {
      if (chrome.runtime.lastError) reject(chrome.runtime.lastError);
      else resolve();
    });
  });
}

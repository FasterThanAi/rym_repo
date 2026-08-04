export const MAX_FILE_BYTES = 1024 * 1024; // 1MB
export const ALLOWED_EXTENSIONS = ['.txt', '.md'];

/**
 * Validates a File before reading it. Returns an error message string, or
 * null if the file is acceptable.
 * @param {File} file
 * @returns {string|null}
 */
export function validateUploadedFile(file) {
  const ext = `.${file.name.split('.').pop()?.toLowerCase()}`;
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return 'Only .txt and .md files are supported.';
  }
  if (file.size > MAX_FILE_BYTES) {
    return 'That file is too large — keep uploads under 1MB.';
  }
  return null;
}

/**
 * Reads a File as text via FileReader, wrapped in a Promise.
 * @param {File} file
 * @returns {Promise<string>}
 */
export function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Could not read that file. Try again.'));
    reader.readAsText(file);
  });
}

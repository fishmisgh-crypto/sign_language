/**
 * Base64 back into a Float32Array.
 *
 * The exported model is a quarter of a million numbers. Written as decimal literals
 * that is roughly 3 MB of source, and the engine parses every one of them token by
 * token before the app draws its first frame. The same values as little-endian bytes
 * are a third of the size and come back in one pass.
 *
 * Decoded by hand rather than through `atob`, which is not present on every JavaScript
 * runtime this app ships to and would fail at import time — the one moment there is no
 * screen on which to report it.
 */

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Character code to 6-bit value, built once. */
const LOOKUP = (() => {
  const table = new Uint8Array(128);
  for (let i = 0; i < ALPHABET.length; i += 1) {
    table[ALPHABET.charCodeAt(i)] = i;
  }
  return table;
})();

export function unpack(encoded: string): Float32Array {
  // Padding carries no data, and its length is what would otherwise throw the byte
  // count off by one or two.
  let length = encoded.length;
  while (length > 0 && encoded.charCodeAt(length - 1) === 61 /* '=' */) length -= 1;

  const byteCount = Math.floor((length * 3) / 4);
  const bytes = new Uint8Array(byteCount);

  let byte = 0;
  for (let i = 0; i < length; i += 4) {
    const a = LOOKUP[encoded.charCodeAt(i)];
    const b = LOOKUP[encoded.charCodeAt(i + 1)];
    const c = LOOKUP[encoded.charCodeAt(i + 2)];
    const d = LOOKUP[encoded.charCodeAt(i + 3)];

    bytes[byte++] = (a << 2) | (b >> 4);
    if (byte < byteCount) bytes[byte++] = ((b & 15) << 4) | (c >> 2);
    if (byte < byteCount) bytes[byte++] = ((c & 3) << 6) | d;
  }

  // The buffer is freshly allocated and therefore correctly aligned, so the view is
  // free. Every platform this runs on is little-endian, which is the order the
  // exporter writes.
  return new Float32Array(bytes.buffer, 0, byteCount / 4);
}

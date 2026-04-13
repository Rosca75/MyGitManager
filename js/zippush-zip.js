/**
 * zippush-zip.js — Minimal ZIP parser for the ZIP Push feature
 *
 * Parses ZIP files using the browser's native DecompressionStream API.
 * No external libraries. Handles stored (method 0) and deflate (method 8).
 *
 * Exposes: window.App.ZipParser = { parseZip }
 */
(function () {
  'use strict';
  window.App = window.App || {};

  // Paths to skip entirely when pushing
  const SKIP_PREFIXES = ['__MACOSX/', '.git/'];
  const SKIP_SUFFIXES = ['.DS_Store', '/'];

  function shouldSkip(path) {
    for (const p of SKIP_PREFIXES) if (path.startsWith(p)) return true;
    for (const s of SKIP_SUFFIXES) if (path.endsWith(s)) return true;
    return false;
  }

  /**
   * Locate the End of Central Directory record (scan backwards from end).
   * @param {DataView} view
   * @returns {{ entryCount: number, cdOffset: number }}
   */
  function findEOCD(view) {
    // EOCD signature 0x06054b50; record is at least 22 bytes
    for (let i = view.byteLength - 22; i >= 0; i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        return {
          entryCount: view.getUint16(i + 10, true),
          cdOffset:   view.getUint32(i + 16, true)
        };
      }
    }
    throw new Error('Not a valid ZIP file (EOCD not found)');
  }

  /**
   * Parse central directory entries.
   * @param {DataView} view
   * @param {number} cdOffset  byte offset to start of central directory
   * @param {number} entryCount
   * @returns {Array<{path, method, compSize, localOffset}>}
   */
  function parseCDEntries(view, cdOffset, entryCount) {
    const decoder = new TextDecoder('utf-8');
    const entries = [];
    let pos = cdOffset;
    for (let i = 0; i < entryCount; i++) {
      if (view.getUint32(pos, true) !== 0x02014b50) break; // central dir sig
      const method      = view.getUint16(pos + 10, true);
      const compSize    = view.getUint32(pos + 20, true);
      const nameLen     = view.getUint16(pos + 28, true);
      const extraLen    = view.getUint16(pos + 30, true);
      const commentLen  = view.getUint16(pos + 32, true);
      const localOffset = view.getUint32(pos + 42, true);
      const path        = decoder.decode(new Uint8Array(view.buffer, pos + 46, nameLen));
      entries.push({ path, method, compSize, localOffset });
      pos += 46 + nameLen + extraLen + commentLen;
    }
    return entries;
  }

  /**
   * Find byte offset of file data after a local file header.
   * Local header: 30 fixed bytes + filename length + extra length.
   */
  function getDataOffset(view, localOffset) {
    const nameLen  = view.getUint16(localOffset + 26, true);
    const extraLen = view.getUint16(localOffset + 28, true);
    return localOffset + 30 + nameLen + extraLen;
  }

  /** Decompress deflate-raw bytes via browser DecompressionStream. */
  async function decompressDeflate(bytes) {
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    const reader = ds.readable.getReader();
    const chunks = [];
    const drain = (async () => {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
      }
    })();
    await writer.write(bytes);
    await writer.close();
    await drain;
    const total = chunks.reduce((n, c) => n + c.length, 0);
    const out = new Uint8Array(total);
    let off = 0;
    for (const c of chunks) { out.set(c, off); off += c.length; }
    return out;
  }

  /** Returns true if bytes cannot be decoded as UTF-8 (binary file). */
  function isBinary(bytes) {
    try { new TextDecoder('utf-8', { fatal: true }).decode(bytes); return false; }
    catch (_) { return true; }
  }

  /**
   * Parse a ZIP ArrayBuffer into an array of file entries.
   * Each entry: { path, content, encoding, binary, skipped }
   * @param {ArrayBuffer} arrayBuffer
   * @returns {Promise<Array>}
   */
  async function parseZip(arrayBuffer) {
    const view    = new DataView(arrayBuffer);
    const eocd    = findEOCD(view);
    const cdList  = parseCDEntries(view, eocd.cdOffset, eocd.entryCount);
    const results = [];
    for (const entry of cdList) {
      if (shouldSkip(entry.path)) {
        results.push({ path: entry.path, skipped: true });
        continue;
      }
      const dataOffset = getDataOffset(view, entry.localOffset);
      const compBytes  = new Uint8Array(arrayBuffer, dataOffset, entry.compSize);
      const rawBytes   = entry.method === 8
        ? await decompressDeflate(compBytes)
        : new Uint8Array(compBytes); // stored — copy to avoid detached buffer issues
      const binary   = isBinary(rawBytes);
      const content  = binary
        ? btoa(String.fromCharCode(...rawBytes))
        : new TextDecoder('utf-8').decode(rawBytes);
      const encoding = binary ? 'base64' : 'utf-8';
      results.push({ path: entry.path, content, encoding, binary, skipped: false });
    }
    return results;
  }

  window.App.ZipParser = { parseZip };
})();

'use strict';

const fsp = require('node:fs/promises');
const path = require('node:path');

function safeName(key) {
  return path.basename(String(key || '')).replace(/[^\w.-]/g, '_');
}

function guessContentType(filename) {
  const ext = path.extname(String(filename || '')).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.gif') return 'image/gif';
  if (ext === '.avif') return 'image/avif';
  return 'image/jpeg';
}

/**
 * Storage em memória — ideal para testes e para quem só quer cache curto.
 * @returns {import('./index').StorageAdapter}
 */
function createMemoryStorage() {
  /** @type {Map<string, { buffer: Buffer, contentType?: string }>} */
  const objects = new Map();

  return {
    driver: 'memory',
    async put(key, buffer, options = {}) {
      objects.set(safeName(key), { buffer, contentType: options.contentType });
      return { key: safeName(key) };
    },
    async get(key) {
      const found = objects.get(safeName(key));
      return found ? { buffer: found.buffer, contentType: found.contentType } : null;
    },
    async has(key) {
      return objects.has(safeName(key));
    },
    async delete(key) {
      objects.delete(safeName(key));
    },
    publicUrl(key) {
      return safeName(key);
    },
    _objects: objects,
  };
}

/**
 * Storage em disco. `publicUrl` devolve o caminho público configurado
 * (ex.: `/uploads/profile_pics/foto.jpg`).
 *
 * @param {{ dir: string, publicPath?: string }} options
 * @returns {import('./index').StorageAdapter}
 */
function createLocalStorage(options = {}) {
  if (!options.dir) {
    throw new Error('createLocalStorage: informe { dir }');
  }
  const dir = path.resolve(options.dir);
  const publicPath = String(options.publicPath || '/uploads/profile_pics').replace(/\/+$/, '');

  return {
    driver: 'local',
    async put(key, buffer, putOptions = {}) {
      const name = safeName(key);
      await fsp.mkdir(dir, { recursive: true });
      await fsp.writeFile(path.join(dir, name), buffer);
      return { key: name, contentType: putOptions.contentType };
    },
    async get(key) {
      const name = safeName(key);
      try {
        const buffer = await fsp.readFile(path.join(dir, name));
        return { buffer, contentType: guessContentType(name) };
      } catch (error) {
        if (error && error.code === 'ENOENT') return null;
        throw error;
      }
    },
    async has(key) {
      try {
        await fsp.access(path.join(dir, safeName(key)));
        return true;
      } catch (_e) {
        return false;
      }
    },
    async delete(key) {
      try {
        await fsp.unlink(path.join(dir, safeName(key)));
      } catch (error) {
        if (!error || error.code !== 'ENOENT') throw error;
      }
    },
    publicUrl(key) {
      return `${publicPath}/${encodeURIComponent(safeName(key))}`;
    },
  };
}

module.exports = { createMemoryStorage, createLocalStorage, safeName, guessContentType };

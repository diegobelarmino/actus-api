'use strict';

const fsp = require('node:fs/promises');
const path = require('node:path');
const { InstanceLockedError } = require('./errors');

function safeName(value) {
  return String(value || '').replace(/[^\w.-]/g, '_');
}

/**
 * Lock por instância para impedir dois processos usando o mesmo auth state.
 * É um arquivo com `{ owner, pid, at }`; locks velhos são considerados órfãos.
 */
class FileLock {
  /**
   * @param {{ dir: string, owner?: string, staleMs?: number }} options
   */
  constructor(options = {}) {
    if (!options.dir) throw new Error('FileLock: informe { dir }');
    this.dir = path.resolve(options.dir);
    this.owner = String(options.owner || `${process.pid}@${require('node:os').hostname()}`);
    this.staleMs = Number(options.staleMs) > 0 ? Number(options.staleMs) : 120000;
    /** @type {Set<string>} */
    this.held = new Set();
  }

  /** @param {string} instanceName */
  fileFor(instanceName) {
    return path.join(this.dir, `${safeName(instanceName)}.lock`);
  }

  /**
   * @param {string} instanceName
   * @returns {Promise<true>}
   */
  async acquire(instanceName) {
    // Reentrante: o mesmo processo pode reconectar sem liberar/pegar o lock.
    if (this.held.has(String(instanceName))) return true;

    const file = this.fileFor(instanceName);
    await fsp.mkdir(this.dir, { recursive: true });

    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const handle = await fsp.open(file, 'wx');
        try {
          await handle.writeFile(
            JSON.stringify({ owner: this.owner, pid: process.pid, at: Date.now() })
          );
        } finally {
          await handle.close();
        }
        this.held.add(String(instanceName));
        return true;
      } catch (error) {
        if (error.code !== 'EEXIST') throw error;

        let stale = false;
        try {
          const stat = await fsp.stat(file);
          stale = Date.now() - stat.mtimeMs > this.staleMs;
        } catch (_e) {
          // arquivo sumiu entre o EEXIST e o stat: tenta de novo
          continue;
        }

        if (stale) {
          await fsp.unlink(file).catch(() => {});
          continue;
        }

        throw new InstanceLockedError(instanceName);
      }
    }

    throw new InstanceLockedError(instanceName);
  }

  /** @param {string} instanceName */
  async release(instanceName) {
    const name = String(instanceName);
    const file = this.fileFor(name);

    // Só remove se o lock for nosso (ou se fomos nós que adquirimos).
    let owned = this.held.has(name);
    if (!owned) {
      try {
        const raw = await fsp.readFile(file, 'utf8');
        owned = JSON.parse(raw).owner === this.owner;
      } catch (_e) {
        owned = false;
      }
    }

    if (owned) {
      await fsp.unlink(file).catch(() => {});
      this.held.delete(name);
    }
  }

  async releaseAll() {
    for (const name of [...this.held]) {
      await this.release(name);
    }
  }
}

module.exports = { FileLock, safeName };

export interface StorageAdapter {
  driver?: string;
  put(key: string, buffer: Buffer, options?: { contentType?: string }): Promise<unknown>;
  get(key: string): Promise<{ buffer: Buffer; contentType?: string } | null>;
  has(key: string): Promise<boolean>;
  delete?(key: string): Promise<void>;
  publicUrl(key: string): string;
}

export interface ProfilePicResult {
  jid: string;
  url: string;
  buffer: Buffer;
  contentType?: string;
  cached: boolean;
}

export interface ProfilePicService {
  get(jid: string, options?: { force?: boolean }): Promise<ProfilePicResult | null>;
  invalidate(jid: string): void;
  remove(jid: string): Promise<void>;
  ttlMs: number;
}

export function createProfilePicService(options: {
  getSocket: () => any | Promise<any>;
  storage: StorageAdapter;
  ttlMs?: number;
  download?: (url: string) => Promise<{ buffer: Buffer; contentType: string; extension: string }>;
  logger?: { warn?: Function; debug?: Function };
  now?: () => number;
}): ProfilePicService;

export function normalizeJid(input: string): string;
export function isLid(jid: string): boolean;
export function isGroup(jid: string): boolean;
export function isPhoneJid(jid: string): boolean;
export function isWhatsAppCdnUrl(url: string): boolean;

export function fetchProfilePictureUrl(
  sock: any,
  jid: string,
  options?: { type?: 'image' | 'preview'; timeoutMs?: number; resolveLid?: boolean }
): Promise<string | null>;

export function resolveLidToPn(sock: any, jid: string): Promise<string>;

export function downloadImage(
  url: string,
  options?: {
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
    maxBytes?: number;
    headers?: Record<string, string>;
  }
): Promise<{ buffer: Buffer; contentType: string; extension: string }>;

export function createMemoryStorage(): StorageAdapter & { _objects: Map<string, unknown> };
export function createLocalStorage(options: {
  dir: string;
  publicPath?: string;
}): StorageAdapter;

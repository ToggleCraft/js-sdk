/**
 * Caching layer for ToggleCraft JavaScript SDK
 */

/**
 * In-memory cache adapter
 */
class MemoryAdapter {
  constructor() {
    this.store = new Map();
  }

  get(key) {
    return this.store.get(key);
  }

  set(key, value) {
    this.store.set(key, value);
  }

  delete(key) {
    return this.store.delete(key);
  }

  clear() {
    this.store.clear();
  }

  has(key) {
    return this.store.has(key);
  }

  keys() {
    return Array.from(this.store.keys());
  }
}

/**
 * LocalStorage cache adapter
 */
class LocalStorageAdapter {
  constructor(prefix = 'togglecraft_') {
    this.prefix = prefix;
    this.available = this.checkAvailability();
  }

  checkAvailability() {
    try {
      const test = '__togglecraft_test__';
      localStorage.setItem(test, test);
      localStorage.removeItem(test);
      return true;
    } catch {
      return false;
    }
  }

  get(key) {
    if (!this.available) {
      return undefined;
    }
    try {
      const item = localStorage.getItem(this.prefix + key);
      return item ? JSON.parse(item) : undefined;
    } catch {
      return undefined;
    }
  }

  set(key, value) {
    if (!this.available) {
      return;
    }
    try {
      localStorage.setItem(this.prefix + key, JSON.stringify(value));
    } catch (e) {
      // Handle quota exceeded or other errors
      console.warn('LocalStorage set failed:', e);
    }
  }

  delete(key) {
    if (!this.available) {
      return false;
    }
    try {
      localStorage.removeItem(this.prefix + key);
      return true;
    } catch {
      return false;
    }
  }

  clear() {
    if (!this.available) {
      return;
    }
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(this.prefix)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(key => localStorage.removeItem(key));
  }

  has(key) {
    if (!this.available) {
      return false;
    }
    return localStorage.getItem(this.prefix + key) !== null;
  }

  keys() {
    if (!this.available) {
      return [];
    }
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(this.prefix)) {
        keys.push(key.substring(this.prefix.length));
      }
    }
    return keys;
  }
}

/**
 * Main cache class with TTL support
 */
export class Cache {
  /**
   * @param {Object} options
   * @param {'memory'|'localStorage'} [options.adapter='memory'] - Storage adapter
   * @param {number} [options.ttl=300000] - Default TTL in milliseconds (5 minutes)
   */
  constructor(options = {}) {
    const { adapter = 'memory', ttl = 300000 } = options;
    this.defaultTTL = ttl;

    // Choose adapter based on environment and option
    if (adapter === 'localStorage' && typeof window !== 'undefined') {
      this.adapter = new LocalStorageAdapter();
      // Fallback to memory if localStorage is not available
      if (!this.adapter.available) {
        console.warn('LocalStorage not available, falling back to memory adapter');
        this.adapter = new MemoryAdapter();
      }
    } else {
      this.adapter = new MemoryAdapter();
    }

    // Clean up expired entries periodically
    this.startCleanup();
  }

  /**
   * Get a value from cache
   * @param {string} key
   * @returns {*} The cached value or undefined
   */
  get(key) {
    const entry = this.adapter.get(key);
    if (!entry) {
      return undefined;
    }

    // Check if expired
    if (this.isExpired(entry)) {
      this.adapter.delete(key);
      return undefined;
    }

    return entry.value;
  }

  /**
   * Set a value in cache
   * @param {string} key
   * @param {*} value
   * @param {number} [ttl] - Optional TTL override
   */
  set(key, value, ttl) {
    const entry = {
      value,
      timestamp: Date.now(),
      ttl: ttl || this.defaultTTL
    };
    this.adapter.set(key, entry);
  }

  /**
   * Delete a value from cache
   * @param {string} key
   * @returns {boolean}
   */
  delete(key) {
    return this.adapter.delete(key);
  }

  /**
   * Clear all cache entries
   */
  clear() {
    this.adapter.clear();
  }

  /**
   * Check if a key exists in cache (not expired)
   * @param {string} key
   * @returns {boolean}
   */
  has(key) {
    const entry = this.adapter.get(key);
    if (!entry) {
      return false;
    }

    if (this.isExpired(entry)) {
      this.adapter.delete(key);
      return false;
    }

    return true;
  }

  /**
   * Delete all keys matching a prefix
   * @param {string} prefix - The prefix to match
   */
  clearByPrefix(prefix) {
    const keys = this.adapter.keys();
    const keysToDelete = [];

    for (const key of keys) {
      if (key.startsWith(prefix)) {
        keysToDelete.push(key);
      }
    }

    keysToDelete.forEach(key => this.delete(key));
  }

  /**
   * Get all cached flags (non-expired)
   * @returns {Object}
   */
  getAllFlags() {
    const flags = {};
    const keys = this.adapter.keys();

    for (const key of keys) {
      if (key.startsWith('flag:')) {
        const flagKey = key.substring(5);
        const value = this.get(key);
        if (value !== undefined) {
          flags[flagKey] = value;
        }
      }
    }

    return flags;
  }

  /**
   * Store all flags at once
   * @param {Object} flags
   * @param {number} [ttl]
   */
  setAllFlags(flags, ttl) {
    for (const [flagKey, flagData] of Object.entries(flags)) {
      this.set(`flag:${flagKey}`, flagData, ttl);
    }
  }

  /**
   * Check if an entry is expired
   * @private
   * @param {Object} entry
   * @returns {boolean}
   */
  isExpired(entry) {
    if (!entry.timestamp || !entry.ttl) {
      return false;
    }
    return Date.now() - entry.timestamp > entry.ttl;
  }

  /**
   * Start periodic cleanup of expired entries
   * @private
   */
  startCleanup() {
    // Run cleanup every minute
    this.cleanupInterval = setInterval(() => {
      this.cleanupExpired();
    }, 60000);

    // Don't keep the process alive just for cleanup
    // This prevents the interval from blocking test completion and CLI/serverless exits
    if (this.cleanupInterval.unref) {
      this.cleanupInterval.unref();
    }
  }

  /**
   * Clean up expired entries
   * @private
   */
  cleanupExpired() {
    const keys = this.adapter.keys();
    for (const key of keys) {
      const entry = this.adapter.get(key);
      if (entry && this.isExpired(entry)) {
        this.adapter.delete(key);
      }
    }
  }

  /**
   * Stop the cleanup interval
   */
  destroy() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.clear();
  }
}

export default Cache;
/**
 * Main cache class with TTL support
 */
export class Cache {
    /**
     * @param {Object} options
     * @param {'memory'|'localStorage'} [options.adapter='memory'] - Storage adapter
     * @param {number} [options.ttl=300000] - Default TTL in milliseconds (5 minutes)
     */
    constructor(options?: {
        adapter?: "memory" | "localStorage" | undefined;
        ttl?: number | undefined;
    });
    defaultTTL: number;
    adapter: MemoryAdapter | LocalStorageAdapter;
    /**
     * Get a value from cache
     * @param {string} key
     * @returns {*} The cached value or undefined
     */
    get(key: string): any;
    /**
     * Set a value in cache
     * @param {string} key
     * @param {*} value
     * @param {number} [ttl] - Optional TTL override
     */
    set(key: string, value: any, ttl?: number): void;
    /**
     * Delete a value from cache
     * @param {string} key
     * @returns {boolean}
     */
    delete(key: string): boolean;
    /**
     * Clear all cache entries
     */
    clear(): void;
    /**
     * Check if a key exists in cache (not expired)
     * @param {string} key
     * @returns {boolean}
     */
    has(key: string): boolean;
    /**
     * Delete all keys matching a prefix
     * @param {string} prefix - The prefix to match
     */
    clearByPrefix(prefix: string): void;
    /**
     * Get all cached flags (non-expired)
     * @returns {Object}
     */
    getAllFlags(): Object;
    /**
     * Store all flags at once
     * @param {Object} flags
     * @param {number} [ttl]
     */
    setAllFlags(flags: Object, ttl?: number): void;
    /**
     * Check if an entry is expired
     * @private
     * @param {Object} entry
     * @returns {boolean}
     */
    private isExpired;
    /**
     * Start periodic cleanup of expired entries
     * @private
     */
    private startCleanup;
    cleanupInterval: number | null | undefined;
    /**
     * Clean up expired entries
     * @private
     */
    private cleanupExpired;
    /**
     * Stop the cleanup interval
     */
    destroy(): void;
}
export default Cache;
/**
 * Caching layer for ToggleCraft JavaScript SDK
 */
/**
 * In-memory cache adapter
 */
declare class MemoryAdapter {
    store: Map<any, any>;
    get(key: any): any;
    set(key: any, value: any): void;
    delete(key: any): boolean;
    clear(): void;
    has(key: any): boolean;
    keys(): any[];
}
/**
 * LocalStorage cache adapter
 */
declare class LocalStorageAdapter {
    constructor(prefix?: string);
    prefix: string;
    available: boolean;
    checkAvailability(): boolean;
    get(key: any): any;
    set(key: any, value: any): void;
    delete(key: any): boolean;
    clear(): void;
    has(key: any): boolean;
    keys(): string[];
}

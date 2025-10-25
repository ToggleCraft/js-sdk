/**
 * ConnectionPool manages shared SSE connections across multiple client instances
 */
export class ConnectionPool {
    /**
     * Static map of active connections
     * Key format: "websocketUrl:sdkKey" or custom key
     * @type {Map<string, SharedSSEConnection>}
     */
    static connections: Map<string, SharedSSEConnection>;
    /**
     * Debug flag for logging
     * @type {boolean}
     */
    static debug: boolean;
    /**
     * Generate a pool key from configuration
     * @param {Object} config - Client configuration
     * @returns {string} Pool key for the connection
     */
    static generatePoolKey(config: Object): string;
    /**
     * Get or create a shared connection
     * @param {Object} config - Client configuration
     * @returns {SharedSSEConnection} Shared connection instance
     */
    static getConnection(config: Object): SharedSSEConnection;
    /**
     * Get statistics about the connection pool
     * @returns {Object} Pool statistics
     */
    static getStats(): Object;
    /**
     * Clear all connections (useful for testing)
     * @param {boolean} [force=false] - Force disconnect all connections
     */
    static clear(force?: boolean): void;
    /**
     * Enable or disable debug logging
     * @param {boolean} enabled
     */
    static setDebug(enabled: boolean): void;
    /**
     * Log debug messages
     * @private
     */
    private static log;
    /**
     * Get the number of active connections
     * @returns {number}
     */
    static getConnectionCount(): number;
    /**
     * Get the total number of clients across all connections
     * @returns {number}
     */
    static getTotalClientCount(): number;
    /**
     * Check if a specific pool key has an active connection
     * @param {string} poolKey
     * @returns {boolean}
     */
    static hasConnection(poolKey: string): boolean;
    /**
     * Get connection by pool key (for testing/debugging)
     * @param {string} poolKey
     * @returns {SharedSSEConnection|undefined}
     */
    static getConnectionByKey(poolKey: string): SharedSSEConnection | undefined;
}
export default ConnectionPool;
import { SharedSSEConnection } from './shared-sse-connection.js';

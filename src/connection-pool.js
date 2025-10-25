/**
 * Connection pool manager for SSE connections
 * Ensures that multiple SDK instances can share the same SSE connection
 * when using the same SDK key
 */

import { SharedSSEConnection } from './shared-sse-connection.js';

/**
 * ConnectionPool manages shared SSE connections across multiple client instances
 */
export class ConnectionPool {
  /**
   * Static map of active connections
   * Key format: "websocketUrl:sdkKey" or custom key
   * @type {Map<string, SharedSSEConnection>}
   */
  static connections = new Map();

  /**
   * Debug flag for logging
   * @type {boolean}
   */
  static debug = false;

  /**
   * Generate a pool key from configuration
   * @param {Object} config - Client configuration
   * @returns {string} Pool key for the connection
   */
  static generatePoolKey(config) {
    // Allow custom pool key for advanced users
    if (config.connectionPoolKey) {
      return config.connectionPoolKey;
    }

    // Generate key from connection parameters
    // Support both url and _url (for internal testing)
    const url = config.url || config._url || 'https://sse.togglecraft.io';
    const { sdkKey } = config;
    return `${url}:${sdkKey}`;
  }

  /**
   * Get or create a shared connection
   * @param {Object} config - Client configuration
   * @returns {SharedSSEConnection} Shared connection instance
   */
  static getConnection(config) {
    // If connection sharing is disabled, return null to create a dedicated connection
    if (config.shareConnection === false) {
      this.log('Connection sharing disabled for this client');
      return null;
    }

    const poolKey = this.generatePoolKey(config);
    this.log(`Getting connection for pool key: ${poolKey}`);

    // Check if connection already exists
    let connection = this.connections.get(poolKey);

    if (connection) {
      this.log(`Reusing existing connection for ${poolKey} (${connection.getClientCount()} clients)`);
    } else {
      // Create new shared SSE connection
      this.log(`Creating new shared SSE connection for ${poolKey}`);
      connection = new SharedSSEConnection(config, poolKey);
      this.connections.set(poolKey, connection);

      // Set up cleanup when connection has no more clients
      connection.onEmpty(() => {
        this.log(`Removing empty connection for ${poolKey}`);
        this.connections.delete(poolKey);
      });
    }

    return connection;
  }

  /**
   * Get statistics about the connection pool
   * @returns {Object} Pool statistics
   */
  static getStats() {
    const stats = {
      totalConnections: this.connections.size,
      connections: []
    };

    this.connections.forEach((connection, key) => {
      stats.connections.push({
        key,
        clientCount: connection.getClientCount(),
        isConnected: connection.isConnected()
      });
    });

    return stats;
  }

  /**
   * Clear all connections (useful for testing)
   * @param {boolean} [force=false] - Force disconnect all connections
   */
  static clear(force = false) {
    if (force) {
      this.connections.forEach(connection => {
        connection.forceDisconnect();
      });
    }
    this.connections.clear();
  }

  /**
   * Enable or disable debug logging
   * @param {boolean} enabled
   */
  static setDebug(enabled) {
    this.debug = enabled;
    // Also enable debug on existing connections
    this.connections.forEach(connection => {
      connection.setDebug(enabled);
    });
  }

  /**
   * Log debug messages
   * @private
   */
  static log(...args) {
    if (this.debug) {
      console.log('[ToggleCraft ConnectionPool]', ...args);
    }
  }

  /**
   * Get the number of active connections
   * @returns {number}
   */
  static getConnectionCount() {
    return this.connections.size;
  }

  /**
   * Get the total number of clients across all connections
   * @returns {number}
   */
  static getTotalClientCount() {
    let total = 0;
    this.connections.forEach(connection => {
      total += connection.getClientCount();
    });
    return total;
  }

  /**
   * Check if a specific pool key has an active connection
   * @param {string} poolKey
   * @returns {boolean}
   */
  static hasConnection(poolKey) {
    return this.connections.has(poolKey);
  }

  /**
   * Get connection by pool key (for testing/debugging)
   * @param {string} poolKey
   * @returns {SharedSSEConnection|undefined}
   */
  static getConnectionByKey(poolKey) {
    return this.connections.get(poolKey);
  }
}

export default ConnectionPool;
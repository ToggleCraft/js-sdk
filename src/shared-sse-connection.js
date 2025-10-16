/**
 * Shared SSE connection wrapper
 * Manages a single SSE connection that can be shared by multiple SDK clients
 */

import { SSEConnection } from './sse-connection.js';

/**
 * SharedSSEConnection wraps an SSEConnection to support multiple clients
 */
export class SharedSSEConnection {
  /**
   * @param {Object} config - Connection configuration
   * @param {string} poolKey - Unique key for this connection in the pool
   */
  constructor(config, poolKey) {
    this.config = config;
    this.poolKey = poolKey;
    this.clients = new Set();
    this.connection = null;
    this.lastPayload = null;
    this.isConnecting = false;
    this.connectionPromise = null;
    this.debug = config.debug || false;
    this.onEmptyCallback = null;
  }

  /**
   * Add a client to this shared connection
   * @param {Object} client - The ToggleCraftClient instance
   * @returns {Promise<void>} Promise that resolves when client is initialized
   */
  async addClient(client) {
    this.log(`Adding client to shared connection (${this.clients.size + 1} total clients)`);
    this.clients.add(client);

    // If connection is already established, simulate the full initialization flow
    if (this.isConnected() && this.lastPayload) {
      this.log('Connection already established - simulating initialization for new client');

      // Return a promise that resolves after simulating initialization
      return new Promise((resolve) => {
        // Use setTimeout to ensure client event handlers are set up
        setTimeout(() => {
          // Simulate connection event
          if (client.handleConnect) {
            this.log('Simulating connection event for new client');
            client.handleConnect();
          }

          // Send cached flags (this will trigger ready state)
          if (client.handleFlagsUpdate) {
            this.log('Sending cached flags to new client');
            client.handleFlagsUpdate(this.lastPayload);
          }

          resolve();
        }, 0);
      });
    }

    return Promise.resolve();
  }

  /**
   * Remove a client from this shared connection
   * @param {Object} client - The ToggleCraftClient instance
   */
  removeClient(client) {
    this.log(`Removing client from shared connection (${this.clients.size - 1} remaining)`);
    this.clients.delete(client);

    // If no more clients, clean up the connection
    if (this.clients.size === 0) {
      this.log('No more clients, closing shared connection');
      this.cleanup();
      if (this.onEmptyCallback) {
        this.onEmptyCallback();
      }
    }
  }

  /**
   * Connect to the SSE server
   * @param {Object} [clientToAdd] - Client to add when connecting
   * @returns {Promise<void>}
   */
  async connect(clientToAdd) {
    // If already connecting, return the existing promise
    if (this.isConnecting && this.connectionPromise) {
      this.log('Connection already in progress, waiting...');
      await this.connectionPromise;

      // If a client needs to be added after connection, handle it
      if (clientToAdd) {
        return this.addClient(clientToAdd);
      }
      return;
    }

    // If already connected, handle client addition if needed
    if (this.isConnected()) {
      this.log('Already connected');
      if (clientToAdd) {
        return this.addClient(clientToAdd);
      }
      return Promise.resolve();
    }

    this.isConnecting = true;

    // Create the connection promise
    this.connectionPromise = this.createConnection();

    try {
      await this.connectionPromise;
      this.isConnecting = false;
      this.connectionPromise = null;

      // Add client after connection if needed
      if (clientToAdd) {
        return this.addClient(clientToAdd);
      }
    } catch (error) {
      this.isConnecting = false;
      this.connectionPromise = null;
      throw error;
    }
  }

  /**
   * Create the actual SSE connection
   * @private
   * @returns {Promise<void>}
   */
  async createConnection() {
    this.log('Creating new SSE connection');

    // Create the underlying SSE connection
    this.connection = new SSEConnection({
      url: this.config.url,
      sdkKey: this.config.sdkKey,
      reconnectInterval: this.config.reconnectInterval,
      maxReconnectInterval: this.config.maxReconnectInterval,
      maxReconnectAttempts: this.config.maxReconnectAttempts,
      slowReconnectInterval: this.config.slowReconnectInterval,
      heartbeatInterval: this.config.heartbeatInterval || 300000,
      heartbeatDomain: this.config.heartbeatDomain,
      debug: this.debug,
      onMessage: this.handleMessage.bind(this),
      onConnect: this.handleConnect.bind(this),
      onDisconnect: this.handleDisconnect.bind(this),
      onError: this.handleError.bind(this)
    });

    // Connect to the SSE server
    return this.connection.connect();
  }

  /**
   * Disconnect from the SSE server
   */
  disconnect() {
    // Only disconnect if explicitly called by all clients
    this.log('Disconnect called on shared connection');
    if (this.connection) {
      this.connection.disconnect();
    }
  }

  /**
   * Force disconnect (used by pool cleanup)
   */
  forceDisconnect() {
    this.log('Force disconnecting shared connection');
    if (this.connection) {
      this.connection.disconnect();
    }
    this.clients.clear();
  }

  /**
   * Reconnect to the SSE server
   * @returns {Promise<void>}
   */
  async reconnect() {
    this.log('Reconnecting shared connection');

    // Notify all clients about reconnection
    this.clients.forEach(client => {
      if (client.emit) {
        client.emit('reconnecting');
      }
    });

    if (this.connection) {
      return this.connection.reconnect();
    } else {
      return this.connect();
    }
  }

  /**
   * Handle incoming messages from SSE
   * @private
   */
  handleMessage(payload) {
    this.log(`Broadcasting message to ${this.clients.size} clients`);

    // Cache the last payload for new clients
    if (payload.flags) {
      this.lastPayload = payload;
    }

    // Broadcast to all connected clients
    this.clients.forEach(client => {
      if (client.handleFlagsUpdate) {
        try {
          client.handleFlagsUpdate(payload);
        } catch (error) {
          console.error('Error handling flags update in client:', error);
        }
      }
    });
  }

  /**
   * Handle SSE connection
   * @private
   */
  handleConnect() {
    this.log('SSE connected');

    // Notify all clients
    this.clients.forEach(client => {
      if (client.handleConnect) {
        try {
          client.handleConnect();
        } catch (error) {
          console.error('Error handling connect in client:', error);
        }
      }
    });
  }

  /**
   * Handle SSE disconnection
   * @private
   */
  handleDisconnect() {
    this.log('SSE disconnected');

    // Notify all clients
    this.clients.forEach(client => {
      if (client.handleDisconnect) {
        try {
          client.handleDisconnect();
        } catch (error) {
          console.error('Error handling disconnect in client:', error);
        }
      }
    });
  }

  /**
   * Handle SSE errors
   * @private
   */
  handleError(error) {
    this.log('SSE error:', error);

    // Broadcast error to all clients
    this.clients.forEach(client => {
      if (client.handleError) {
        try {
          client.handleError(error);
        } catch (err) {
          console.error('Error handling error in client:', err);
        }
      }
    });
  }

  /**
   * Clean up resources
   * @private
   */
  cleanup() {
    this.log('Cleaning up shared connection');

    if (this.connection) {
      this.connection.disconnect();
      this.connection = null;
    }

    this.lastPayload = null;
    this.isConnecting = false;
    this.connectionPromise = null;
  }

  /**
   * Check if connected
   * @returns {boolean}
   */
  isConnected() {
    return this.connection && this.connection.isConnected();
  }

  /**
   * Get the number of connected clients
   * @returns {number}
   */
  getClientCount() {
    return this.clients.size;
  }

  /**
   * Set callback for when connection becomes empty
   * @param {Function} callback
   */
  onEmpty(callback) {
    this.onEmptyCallback = callback;
  }

  /**
   * Enable or disable debug logging
   * @param {boolean} enabled
   */
  setDebug(enabled) {
    this.debug = enabled;
    if (this.connection) {
      this.connection.debug = enabled;
    }
  }

  /**
   * Log debug messages
   * @private
   */
  log(...args) {
    if (this.debug) {
      console.log(`[ToggleCraft SharedSSEConnection ${this.poolKey}]`, ...args);
    }
  }
}

export default SharedSSEConnection;

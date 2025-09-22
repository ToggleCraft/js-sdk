/**
 * Main ToggleCraft client class
 */

import { WebSocketConnection } from './websocket-connection.js';
import { ConnectionPool } from './connection-pool.js';
import { Evaluator } from './evaluator.js';
import { Cache } from './cache.js';
import { createCacheKey, debounce } from './utils.js';

/**
 * ToggleCraft JavaScript SDK Client
 */
export class ToggleCraftClient {
  /**
   * Initialize the ToggleCraft client
   * @param {import('./types.js').ClientConfig} config - Client configuration
   */
  constructor(config) {
    if (!config.websocketUrl) {
      throw new Error('websocketUrl is required');
    }
    if (!config.projectKey) {
      throw new Error('projectKey is required');
    }
    if (!config.environmentKey) {
      throw new Error('environmentKey is required');
    }

    this.config = {
      enableCache: true,
      cacheAdapter: 'memory',
      cacheTTL: 300000, // 5 minutes
      reconnectInterval: 1000,
      maxReconnectInterval: 30000,
      maxReconnectAttempts: 10,
      shareConnection: true, // Enable connection pooling by default
      debug: false,
      ...config
    };

    // Initialize components
    this.evaluator = new Evaluator();
    this.cache = this.config.enableCache ? new Cache({
      adapter: this.config.cacheAdapter,
      ttl: this.config.cacheTTL
    }) : null;

    // Event listeners
    this.listeners = {
      ready: [],
      flagsUpdated: [],
      error: [],
      disconnected: [],
      reconnecting: []
    };

    // State
    this.ready = false;
    this.flags = {};

    // Initialize connection (either shared or dedicated)
    this.initializeConnection();

    // Debounced flag update emission
    this.emitFlagsUpdated = debounce(() => {
      this.emit('flagsUpdated', this.flags);
    }, 100);

    // Enable debug on connection pool if debug is enabled
    if (this.config.debug && this.config.shareConnection !== false) {
      ConnectionPool.setDebug(true);
    }
  }

  /**
   * Initialize the connection (shared or dedicated)
   * @private
   */
  initializeConnection() {
    // Try to get a shared connection from the pool
    const sharedConnection = ConnectionPool.getConnection(this.config);

    if (sharedConnection) {
      // Use shared connection
      this.connection = sharedConnection;
      this.usingSharedConnection = true;

      this.log('Using shared WebSocket connection');
    } else {
      // Create dedicated connection (when shareConnection is false)
      this.connection = new WebSocketConnection({
        url: this.config.websocketUrl,
        projectKey: this.config.projectKey,
        environmentKey: this.config.environmentKey,
        reconnectInterval: this.config.reconnectInterval,
        maxReconnectInterval: this.config.maxReconnectInterval,
        maxReconnectAttempts: this.config.maxReconnectAttempts,
        debug: this.config.debug,
        onMessage: this.handleFlagsUpdate.bind(this),
        onConnect: this.handleConnect.bind(this),
        onDisconnect: this.handleDisconnect.bind(this),
        onError: this.handleError.bind(this)
      });
      this.usingSharedConnection = false;

      this.log('Using dedicated WebSocket connection');
    }
  }

  /**
   * Connect to the WebSocket server
   * @returns {Promise<void>}
   */
  async connect() {
    try {
      // Try to load from cache first
      if (this.cache) {
        const cachedFlags = this.cache.getAllFlags();
        if (Object.keys(cachedFlags).length > 0) {
          this.flags = cachedFlags;
          this.evaluator.updateFlags(cachedFlags);
          this.log('Loaded flags from cache');
        }
      }

      // Connect to WebSocket
      // For shared connections, pass this client to be registered
      if (this.usingSharedConnection) {
        await this.connection.connect(this);
      } else {
        await this.connection.connect();
      }

      this.log('Connected to ToggleCraft');
    } catch (error) {
      this.handleError(error);
      throw error;
    }
  }

  /**
   * Disconnect from the WebSocket server
   */
  disconnect() {
    this.connection.disconnect();
    this.ready = false;
  }

  /**
   * Reconnect to the WebSocket server
   * @returns {Promise<void>}
   */
  async reconnect() {
    this.emit('reconnecting');
    return this.connection.reconnect();
  }

  /**
   * Handle WebSocket connection
   * @private
   */
  handleConnect() {
    this.log('WebSocket connected');
  }

  /**
   * Handle WebSocket disconnection
   * @private
   */
  handleDisconnect() {
    this.ready = false;
    this.emit('disconnected');
  }

  /**
   * Handle errors
   * @private
   */
  handleError(error) {
    this.log('Error:', error);
    this.emit('error', error);
  }

  /**
   * Handle flag updates from WebSocket
   * @private
   */
  handleFlagsUpdate(payload) {
    this.log('Received flags update:', payload);

    if (payload.flags) {
      this.flags = payload.flags;
      this.evaluator.updateFlags(payload.flags);

      // Update cache
      if (this.cache) {
        this.cache.setAllFlags(payload.flags);
      }

      // Mark as ready on first update
      if (!this.ready) {
        this.ready = true;
        this.emit('ready');
      }

      // Emit flags updated event
      this.emitFlagsUpdated();
    }
  }

  /**
   * Check if a boolean flag is enabled
   * @param {string} flagKey - The flag key
   * @param {import('./types.js').EvaluationContext} [context] - Evaluation context
   * @param {boolean} [defaultValue=false] - Default value
   * @returns {boolean}
   */
  isEnabled(flagKey, context, defaultValue = false) {
    // Allow context to be optional
    if (typeof context === 'boolean') {
      defaultValue = context;
      context = {};
    }

    const result = this.evaluator.evaluateBoolean(flagKey, context || {}, defaultValue);

    // Cache the result
    if (this.cache && context) {
      const cacheKey = createCacheKey(flagKey, context);
      this.cache.set(`eval:${cacheKey}`, result, 60000); // Cache for 1 minute
    }

    return result;
  }

  /**
   * Get the variant for a multivariate flag
   * @param {string} flagKey - The flag key
   * @param {import('./types.js').EvaluationContext} [context] - Evaluation context
   * @param {string|null} [defaultVariant=null] - Default variant
   * @returns {string|null}
   */
  getVariant(flagKey, context, defaultVariant = null) {
    // Allow context to be optional
    if (typeof context === 'string' || context === null) {
      defaultVariant = context;
      context = {};
    }

    const result = this.evaluator.evaluateMultivariate(flagKey, context || {}, defaultVariant);

    // Cache the result
    if (this.cache && context) {
      const cacheKey = createCacheKey(flagKey, context);
      this.cache.set(`eval:${cacheKey}`, result, 60000); // Cache for 1 minute
    }

    return result;
  }

  /**
   * Check if a percentage rollout flag is enabled
   * @param {string} flagKey - The flag key
   * @param {import('./types.js').EvaluationContext} [context] - Evaluation context
   * @param {boolean} [defaultValue=false] - Default value
   * @returns {boolean}
   */
  isInPercentage(flagKey, context, defaultValue = false) {
    // Allow context to be optional
    if (typeof context === 'boolean') {
      defaultValue = context;
      context = {};
    }

    const result = this.evaluator.evaluatePercentage(flagKey, context || {}, defaultValue);

    // Cache the result
    if (this.cache && context) {
      const cacheKey = createCacheKey(flagKey, context);
      this.cache.set(`eval:${cacheKey}`, result, 60000); // Cache for 1 minute
    }

    return result;
  }

  /**
   * Get the current percentage value of a flag
   * @param {string} flagKey - The flag key
   * @returns {number|null}
   */
  getPercentage(flagKey) {
    return this.evaluator.getPercentage(flagKey);
  }

  /**
   * Evaluate any flag type
   * @param {string} flagKey - The flag key
   * @param {import('./types.js').EvaluationContext} [context] - Evaluation context
   * @param {*} [defaultValue=false] - Default value
   * @returns {*}
   */
  evaluate(flagKey, context, defaultValue = false) {
    return this.evaluator.evaluate(flagKey, context || {}, defaultValue);
  }

  /**
   * Get all flag keys
   * @returns {string[]}
   */
  getAllFlagKeys() {
    return this.evaluator.getFlagKeys();
  }

  /**
   * Get flag metadata
   * @param {string} flagKey - The flag key
   * @returns {Object|null}
   */
  getFlagMetadata(flagKey) {
    return this.evaluator.getFlagMetadata(flagKey);
  }

  /**
   * Check if a flag exists
   * @param {string} flagKey - The flag key
   * @returns {boolean}
   */
  hasFlag(flagKey) {
    return this.evaluator.hasFlag(flagKey);
  }

  /**
   * Check if the client is ready
   * @returns {boolean}
   */
  isReady() {
    return this.ready;
  }

  /**
   * Check if connected to WebSocket
   * @returns {boolean}
   */
  isConnected() {
    return this.connection ? this.connection.isConnected() : false;
  }

  /**
   * Wait for the client to be ready
   * @param {number} [timeout=5000] - Timeout in milliseconds
   * @returns {Promise<void>}
   */
  waitForReady(timeout = 5000) {
    return new Promise((resolve, reject) => {
      if (this.ready) {
        resolve();
        return;
      }

      const timer = setTimeout(() => {
        reject(new Error('Timeout waiting for client to be ready'));
      }, timeout);

      const readyHandler = () => {
        clearTimeout(timer);
        resolve();
      };

      this.once('ready', readyHandler);
    });
  }

  /**
   * Add an event listener
   * @param {import('./types.js').EventType} event - Event type
   * @param {Function} callback - Callback function
   */
  on(event, callback) {
    if (this.listeners[event]) {
      this.listeners[event].push(callback);
    }
  }

  /**
   * Add a one-time event listener
   * @param {import('./types.js').EventType} event - Event type
   * @param {Function} callback - Callback function
   */
  once(event, callback) {
    const wrapper = (...args) => {
      callback(...args);
      this.off(event, wrapper);
    };
    this.on(event, wrapper);
  }

  /**
   * Remove an event listener
   * @param {import('./types.js').EventType} event - Event type
   * @param {Function} callback - Callback function
   */
  off(event, callback) {
    if (this.listeners[event]) {
      this.listeners[event] = this.listeners[event].filter(cb => cb !== callback);
    }
  }

  /**
   * Emit an event
   * @private
   * @param {import('./types.js').EventType} event - Event type
   * @param {...any} args - Event arguments
   */
  emit(event, ...args) {
    if (this.listeners[event]) {
      this.listeners[event].forEach(callback => {
        try {
          callback(...args);
        } catch (error) {
          console.error(`Error in ${event} listener:`, error);
        }
      });
    }
  }

  /**
   * Log debug messages
   * @private
   */
  log(...args) {
    if (this.config.debug) {
      console.log('[ToggleCraft Client]', ...args);
    }
  }

  /**
   * Clean up resources
   */
  destroy() {
    this.log('Destroying client instance');

    // Handle cleanup based on connection type
    if (this.usingSharedConnection && this.connection) {
      // Remove this client from the shared connection
      this.connection.removeClient(this);
    } else if (this.connection) {
      // Disconnect dedicated connection
      this.disconnect();
    }

    if (this.cache) {
      this.cache.destroy();
    }

    // Clear all listeners
    this.listeners = {
      ready: [],
      flagsUpdated: [],
      error: [],
      disconnected: [],
      reconnecting: []
    };

    // Clear references
    this.connection = null;
    this.flags = {};
    this.ready = false;
  }
}

export default ToggleCraftClient;
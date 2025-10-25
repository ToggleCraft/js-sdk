/**
 * Main ToggleCraft client class
 */

import { SSEConnection } from './sse-connection.js';
import { ConnectionPool } from './connection-pool.js';
import { Evaluator } from './evaluator.js';
import { Cache } from './cache.js';
import { createCacheKey, debounce, generateJitter } from './utils.js';

/**
 * ToggleCraft JavaScript SDK Client
 */
export class ToggleCraftClient {
  /**
   * Initialize the ToggleCraft client
   * @param {import('./types.js').ClientConfig} config - Client configuration
   */
  constructor(config) {
    if (!config.sdkKey) {
      throw new Error('sdkKey is required');
    }

    this.config = {
      url: 'https://sse.togglecraft.io', // Production SSE server
      enableCache: true,
      cacheAdapter: 'memory',
      cacheTTL: 300000, // 5 minutes
      reconnectInterval: 1000,
      maxReconnectInterval: 30000,
      maxReconnectAttempts: 10,
      slowReconnectInterval: 60000, // 60 seconds for slow mode
      shareConnection: true, // Enable connection pooling by default
      debug: false,
      enableRolloutStagePolling: true,
      rolloutStageCheckInterval: 60000, // 60 seconds
      fetchJitter: 1500, // Max jitter in ms (0-1500ms) to prevent thundering herd on updates
      apiDomain: 'https://togglecraft.io', // Full URL for API requests (can override for staging/dev)
      ...config
    };

    // Support _url for internal testing (undocumented)
    if (config._url) {
      this.config.url = config._url;
    }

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
      reconnecting: [],
      rolloutStageChanged: []
    };

    // State
    this.ready = false;
    this.flags = {};
    this.currentVersion = null;
    this.projectKey = null; // Set from server on first connection
    this.environmentKey = null; // Set from server on first connection

    // HTTP fetch state
    this.fetchInProgress = false;

    // Rollout stage polling
    this.rolloutStageCheckInterval = null;
    this.rolloutStagePercentages = {}; // Track last calculated percentages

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

      this.log('Using shared SSE connection');
    } else {
      // Create dedicated SSE connection (when shareConnection is false)
      this.connection = new SSEConnection({
        url: this.config.url,
        sdkKey: this.config.sdkKey,
        reconnectInterval: this.config.reconnectInterval,
        maxReconnectInterval: this.config.maxReconnectInterval,
        maxReconnectAttempts: this.config.maxReconnectAttempts,
        slowReconnectInterval: this.config.slowReconnectInterval,
        heartbeatDomain: this.config.heartbeatDomain,
        debug: this.config.debug,
        onMessage: this.handleFlagsUpdate.bind(this),
        onConnect: this.handleConnect.bind(this),
        onDisconnect: this.handleDisconnect.bind(this),
        onError: this.handleError.bind(this)
      });
      this.usingSharedConnection = false;

      this.log('Using dedicated SSE connection');
    }
  }

  /**
   * Connect to the SSE server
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

      // Connect to SSE server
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
   * Disconnect from the SSE server
   */
  disconnect() {
    this.log('Disconnecting from SSE');

    // Stop rollout stage polling
    this.stopRolloutStagePolling();

    this.connection.disconnect();
    this.ready = false;
  }

  /**
   * Reconnect to the SSE server
   * @returns {Promise<void>}
   */
  async reconnect() {
    this.emit('reconnecting');
    return this.connection.reconnect();
  }

  /**
   * Handle SSE connection
   * @private
   */
  handleConnect() {
    this.log('SSE connected');
  }

  /**
   * Handle SSE disconnection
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
   * Handle flag updates from SSE
   * @private
   */
  async handleFlagsUpdate(payload) {
    this.log('Received message:', payload);

    // Handle version update notification (version-based architecture)
    if (payload.type === 'version_update') {
      await this.handleVersionUpdate(payload);
      return;
    }

    // Handle full flags payload (fallback or cached)
    if (payload.flags) {
      this.processFlagsPayload(payload);
    }
  }

  /**
   * Handle version update notification from SSE
   * @private
   */
  async handleVersionUpdate(data) {
    const { version, project_key, environment_key } = data;

    // Store project and environment keys from first message
    if (project_key && !this.projectKey) {
      this.projectKey = project_key;
    }
    if (environment_key && !this.environmentKey) {
      this.environmentKey = environment_key;
    }

    // Check if we already have this version
    if (this.currentVersion === version) {
      this.log('Already have version', version);
      return;
    }

    this.log('New version available:', {
      old: this.currentVersion,
      new: version,
      changed_flag: data.changed_flag
    });

    // Apply jitter to prevent thundering herd, but ONLY on subsequent updates
    // On initial connection (currentVersion === null), fetch immediately for best UX
    // On updates (currentVersion !== null), jitter spreads out requests over 0-1500ms
    const isInitialConnection = this.currentVersion === null;
    const jitter = isInitialConnection ? 0 : generateJitter(this.config.fetchJitter);

    if (jitter > 0) {
      this.log(`Applying ${jitter}ms jitter before fetching to prevent thundering herd`);
      await new Promise(resolve => setTimeout(resolve, jitter));
    }

    // Fetch new version via HTTP (after jitter delay)
    await this.fetchFlagsViaHttp(version);
  }

  /**
   * Fetch flags via HTTP using versioned URL
   * Server will automatically redirect if version is outdated
   * @private
   */
  async fetchFlagsViaHttp(version) {
    // Prevent concurrent fetches
    if (this.fetchInProgress) {
      this.log('Fetch already in progress, skipping');
      return;
    }

    if (!this.projectKey || !this.environmentKey) {
      this.log('Project/environment keys not available yet, cannot fetch');
      return;
    }

    this.fetchInProgress = true;

    try {
      // Build versioned URL from components
      // Format: {apiDomain}/api/v1/flags/{project_key}/{environment_key}/v/{version}
      const versionedUrl = `${this.config.apiDomain}/api/v1/flags/${this.projectKey}/${this.environmentKey}/v/${version}`;

      this.log('Fetching flags from', versionedUrl);

      // Fetch with automatic redirect following
      const response = await fetch(versionedUrl, {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        redirect: 'follow'  // Automatically follow 307 redirects
      });

      // Handle errors
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      // Parse payload
      const payload = await response.json();

      // Process flags
      this.processFlagsPayload(payload);

      this.log('Flags updated via HTTP', {
        version: payload.version,
        flagCount: Object.keys(payload.flags || {}).length
      });

    } catch (error) {
      this.log('Failed to fetch flags via HTTP:', error);
      this.handleError({
        type: 'fetch_failed',
        message: error.message,
        error: error
      });

    } finally {
      this.fetchInProgress = false;
    }
  }

  /**
   * Process a full flags payload (from HTTP or WebSocket)
   * @private
   */
  processFlagsPayload(payload) {
    this.log('Processing flags payload');

    this.flags = payload.flags;
    this.evaluator.updateFlags(payload.flags);

    // Update version tracking
    if (payload.version !== undefined) {
      this.currentVersion = payload.version;
    }

    // Update cache
    if (this.cache) {
      this.cache.setAllFlags(payload.flags);
    }

    // Initialize rollout stage tracking for percentage flags
    this.initializeRolloutStageTracking();

    // Mark as ready on first update
    if (!this.ready) {
      this.ready = true;
      this.emit('ready');

      // Start rollout stage polling after first flags received
      if (this.config.enableRolloutStagePolling) {
        this.startRolloutStagePolling();
      }
    }

    // Emit flags updated event
    this.emitFlagsUpdated();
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
   * Check if connected to SSE server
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
   * Initialize tracking of current percentages for rollout stage detection
   * @private
   */
  initializeRolloutStageTracking() {
    this.rolloutStagePercentages = {};

    for (const [flagKey, flag] of Object.entries(this.flags)) {
      if (flag.type === 'percentage' && flag.rollout_stages && flag.rollout_stages.length > 0) {
        this.rolloutStagePercentages[flagKey] = this.evaluator.getCurrentPercentageForFlag(flag);
      }
    }
  }

  /**
   * Start polling for rollout stage changes
   * @private
   */
  startRolloutStagePolling() {
    // Clear any existing interval
    if (this.rolloutStageCheckInterval) {
      clearInterval(this.rolloutStageCheckInterval);
    }

    this.log('Starting rollout stage polling (interval: ' + this.config.rolloutStageCheckInterval + 'ms)');

    this.rolloutStageCheckInterval = setInterval(() => {
      this.checkRolloutStageChanges();
    }, this.config.rolloutStageCheckInterval);

    // Don't keep the process alive just for polling
    // This prevents the interval from blocking test completion and CLI/serverless exits
    if (this.rolloutStageCheckInterval.unref) {
      this.rolloutStageCheckInterval.unref();
    }
  }

  /**
   * Check if any rollout stages have transitioned
   * @private
   */
  checkRolloutStageChanges() {
    const changedFlags = [];

    for (const [flagKey, flag] of Object.entries(this.flags)) {
      if (flag.type === 'percentage' && flag.rollout_stages && flag.rollout_stages.length > 0) {
        const oldPercentage = this.rolloutStagePercentages[flagKey];
        const newPercentage = this.evaluator.getCurrentPercentageForFlag(flag);

        if (oldPercentage !== newPercentage) {
          this.rolloutStagePercentages[flagKey] = newPercentage;
          changedFlags.push({
            key: flagKey,
            oldPercentage: oldPercentage,
            newPercentage: newPercentage
          });

          this.log(`Rollout stage changed for ${flagKey}: ${oldPercentage}% → ${newPercentage}%`);
        }
      }
    }

    if (changedFlags.length > 0) {
      // Clear evaluation cache for changed flags
      this.clearEvaluationCacheForFlags(changedFlags.map(f => f.key));

      // Emit rollout stage changed event
      this.emit('rolloutStageChanged', {
        flags: changedFlags,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * Clear evaluation cache for specific flags
   * @private
   * @param {string[]} flagKeys - Array of flag keys to clear cache for
   */
  clearEvaluationCacheForFlags(flagKeys) {
    if (!this.cache) {
      return;
    }

    this.log(`Clearing evaluation cache for flags: ${flagKeys.join(', ')}`);

    // Clear all evaluation cache entries for the specified flags
    if (this.cache.adapter && typeof this.cache.adapter.keys === 'function') {
      const allKeys = this.cache.adapter.keys();
      const keysToDelete = [];

      for (const key of allKeys) {
        if (key.startsWith('eval:')) {
          // Extract flag key from cache key format: eval:{flagKey}:{userId}
          const keyParts = key.split(':');
          if (keyParts.length >= 2) {
            const cachedFlagKey = keyParts[1];
            if (flagKeys.includes(cachedFlagKey)) {
              keysToDelete.push(key);
            }
          }
        }
      }

      keysToDelete.forEach(key => this.cache.delete(key));
    } else {
      // Fallback: cache adapter doesn't support targeted clearing
      this.log('Cache adapter does not support keys(), skipping targeted cache clear');
    }
  }

  /**
   * Stop rollout stage polling
   * @private
   */
  stopRolloutStagePolling() {
    if (this.rolloutStageCheckInterval) {
      clearInterval(this.rolloutStageCheckInterval);
      this.rolloutStageCheckInterval = null;
      this.log('Stopped rollout stage polling');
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

    // Stop rollout stage polling
    this.stopRolloutStagePolling();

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
      reconnecting: [],
      rolloutStageChanged: []
    };

    // Clear references
    this.connection = null;
    this.flags = {};
    this.ready = false;
  }
}

export default ToggleCraftClient;
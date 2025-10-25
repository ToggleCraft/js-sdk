/**
 * SSE (Server-Sent Events) connection manager for ToggleCraft
 * Replaces WebSocket with EventSource for one-way server-to-client streaming
 */

// Auto-detect Node.js environment and attempt to load EventSource polyfill
// Browser environments have native EventSource, Node.js requires the 'eventsource' package
let polyfillAttempted = false;

async function ensureEventSource() {
  if (typeof EventSource !== 'undefined' || polyfillAttempted) {
    return;
  }

  polyfillAttempted = true;

  // Check if we're in Node.js environment
  if (typeof window === 'undefined' && typeof global !== 'undefined') {
    try {
      // Try to dynamically import the eventsource package
      const EventSourceModule = await import('eventsource');
      globalThis.EventSource = EventSourceModule.default || EventSourceModule;
    } catch (_e) {
      // Polyfill not available - will throw helpful error in constructor
    }
  }
}

export class SSEConnection {
  /**
   * @param {Object} options
   * @param {string} options.url - SSE endpoint URL (e.g., http://localhost:8080/events)
   * @param {string} options.sdkKey - SDK key for authentication
   * @param {number} [options.reconnectInterval=1000] - Initial reconnect interval
   * @param {number} [options.maxReconnectInterval=30000] - Maximum reconnect interval
   * @param {number} [options.maxReconnectAttempts=10] - Max fast reconnection attempts
   * @param {number} [options.slowReconnectInterval=60000] - Slow reconnection interval
   * @param {number} [options.heartbeatInterval=300000] - Heartbeat interval (5 minutes)
   * @param {string} [options.heartbeatDomain=https://sse.togglecraft.io] - Full URL (with protocol) for heartbeat endpoint
   * @param {boolean} [options.debug=false] - Enable debug logging
   * @param {Function} [options.onMessage] - Message handler
   * @param {Function} [options.onConnect] - Connection handler
   * @param {Function} [options.onDisconnect] - Disconnection handler
   * @param {Function} [options.onError] - Error handler
   */
  constructor(options) {
    // Support both url and _url (for internal testing)
    const url = options.url || options._url || 'https://sse.togglecraft.io';
    this.baseUrl = url.replace(/\/cable$/, ''); // Remove /cable if present
    this.sseUrl = `${this.baseUrl}/events`;
    this.sdkKey = options.sdkKey;
    this.reconnectInterval = options.reconnectInterval || 1000;
    this.maxReconnectInterval = options.maxReconnectInterval || 30000;
    this.maxReconnectAttempts = options.maxReconnectAttempts || 10;
    this.slowReconnectInterval = options.slowReconnectInterval || 60000;
    this.debug = options.debug || false;

    // Heartbeat configuration
    this.heartbeatInterval = options.heartbeatInterval || 5 * 60 * 1000; // 5 minutes
    this.heartbeatDomain = options.heartbeatDomain || 'https://sse.togglecraft.io';
    this.heartbeatTimer = null;

    // Callbacks
    this.onMessage = options.onMessage || (() => {});
    this.onConnect = options.onConnect || (() => {});
    this.onDisconnect = options.onDisconnect || (() => {});
    this.onError = options.onError || (() => {});

    // State
    this.eventSource = null;
    this.connected = false;
    this.reconnectAttempts = 0;
    this.reconnectTimer = null;
    this.shouldReconnect = true;
    this.connectionId = null; // Will be set by server in first message

    // We'll check for EventSource support in the connect() method
    // after attempting to load the polyfill for Node.js environments
  }

  /**
   * Connect to the SSE server
   * @returns {Promise<void>}
   */
  async connect() {
    // Attempt to load EventSource polyfill for Node.js if needed
    await ensureEventSource();

    // Check if EventSource is available after polyfill attempt
    if (typeof EventSource === 'undefined') {
      const isNodeJS = typeof window === 'undefined' && typeof global !== 'undefined';
      const errorMessage = isNodeJS
        ? 'EventSource not available in Node.js. Please install the "eventsource" package:\n' +
          '  npm install eventsource\n' +
          'Or add it to your package.json dependencies.'
        : 'EventSource not supported in this environment';
      throw new Error(errorMessage);
    }

    return new Promise((resolve, reject) => {
      try {
        // Build SSE URL with channel identifier that includes SDK key
        // AnyCable SSE format: /events?identifier={"channel":"FlagsChannel","sdk_key":"xxx"}
        const channelIdentifier = JSON.stringify({
          channel: 'FlagsChannel',
          sdk_key: this.sdkKey
        });

        const params = new URLSearchParams({
          identifier: channelIdentifier
        });

        const fullUrl = `${this.sseUrl}?${params.toString()}`;

        this.log('Connecting to', fullUrl);

        // Create EventSource connection
        this.eventSource = new EventSource(fullUrl);

        const connectionTimeout = setTimeout(() => {
          reject(new Error('Connection timeout'));
          this.disconnect();
        }, 10000);

        // Handle connection open
        this.eventSource.onopen = () => {
          clearTimeout(connectionTimeout);
          this.log('SSE connected');
          this.connected = true;
          this.reconnectAttempts = 0;

          // Start heartbeat timer
          this.startHeartbeat();

          this.onConnect();
          resolve();
        };

        // Handle messages
        this.eventSource.onmessage = (event) => {
          this.handleMessage(event.data);
        };

        // Handle errors
        this.eventSource.onerror = (error) => {
          clearTimeout(connectionTimeout);
          this.log('SSE error:', error);

          // EventSource readyState: 0 = CONNECTING, 1 = OPEN, 2 = CLOSED
          if (this.eventSource.readyState === EventSource.CLOSED) {
            this.handleDisconnection();
          } else if (this.eventSource.readyState === EventSource.CONNECTING) {
            // EventSource is auto-reconnecting
            this.log('SSE auto-reconnecting...');
          }

          this.onError(error);
        };

      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Handle incoming messages
   * @private
   */
  handleMessage(data) {
    try {
      const message = JSON.parse(data);
      this.log('Received message:', message);

      // Extract connection ID from server messages (especially after reconnect)
      // Server sends connection_id for heartbeat tracking
      // Always update if server sends a new one (important for reconnections)
      if (message.connection_id) {
        if (this.connectionId !== message.connection_id) {
          this.log('Connection ID received from server:', message.connection_id);
          this.connectionId = message.connection_id;
        }
      }

      // Pass message to callback
      this.onMessage(message);

    } catch (error) {
      this.log('Failed to parse message:', error);
    }
  }

  /**
   * Handle disconnection
   * @private
   */
  handleDisconnection() {
    this.connected = false;

    // Reset connection ID so we get a fresh one on reconnect
    // Server creates a new connection record with new UUID on each connection
    this.connectionId = null;

    // Stop heartbeat when disconnected
    this.stopHeartbeat();

    this.onDisconnect();

    if (this.shouldReconnect) {
      this.scheduleReconnection();
    }
  }

  /**
   * Schedule a reconnection attempt with hybrid exponential backoff
   * @private
   */
  scheduleReconnection() {
    // Hybrid approach: Switch to slow reconnection mode after max attempts
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.log(`Max fast reconnection attempts reached, switching to slow reconnection mode (every ${this.slowReconnectInterval / 1000}s)`);

      this.reconnectTimer = setTimeout(() => {
        this.reconnectAttempts = this.maxReconnectAttempts;

        this.log('Attempting slow reconnection...');
        this.reconnect().catch((error) => {
          this.log('Slow reconnection attempt failed:', error);
        });
      }, this.slowReconnectInterval);

      return;
    }

    // Normal exponential backoff for first attempts
    this.reconnectAttempts++;
    const interval = Math.min(
      this.reconnectInterval * Math.pow(2, this.reconnectAttempts - 1),
      this.maxReconnectInterval
    );

    this.log(`Scheduling fast reconnection attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts} in ${interval}ms`);

    this.reconnectTimer = setTimeout(() => {
      this.reconnect().catch((error) => {
        this.log('Fast reconnection attempt failed:', error);
      });
    }, interval);
  }

  /**
   * Disconnect from the SSE server
   */
  disconnect() {
    this.log('Disconnecting');
    this.shouldReconnect = false;

    // Reset connection ID
    this.connectionId = null;

    // Stop heartbeat timer
    this.stopHeartbeat();

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }

    this.connected = false;
  }

  /**
   * Reconnect to the SSE server
   */
  reconnect() {
    this.disconnect();
    this.shouldReconnect = true;
    this.reconnectAttempts = 0;
    return this.connect();
  }

  /**
   * Check if connected
   * @returns {boolean}
   */
  isConnected() {
    return this.connected && this.eventSource && this.eventSource.readyState === EventSource.OPEN;
  }

  /**
   * Start sending periodic heartbeats via HTTP POST
   * @private
   */
  startHeartbeat() {
    // Clear any existing timer
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
    }

    // Send heartbeat every 5 minutes (or configured interval) with jitter
    // Jitter prevents thundering herd when many clients connect simultaneously
    this.heartbeatTimer = setInterval(() => {
      // Add random jitter 0-30 seconds
      const jitter = Math.floor(Math.random() * 30000); // 0-30s

      setTimeout(() => {
        this.sendHeartbeat();
      }, jitter);
    }, this.heartbeatInterval);

    this.log(`Heartbeat started (interval: ${this.heartbeatInterval / 1000}s with 0-30s jitter)`);
  }

  /**
   * Stop heartbeat timer
   * @private
   */
  stopHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
      this.log('Heartbeat stopped');
    }
  }

  /**
   * Send heartbeat via HTTP POST
   * This prevents zombie connections when SSE doesn't properly close
   * @private
   */
  async sendHeartbeat() {
    if (!this.connected) {
      this.log('Skipping heartbeat - not connected');
      return;
    }

    // CRITICAL: Check actual EventSource state, not just our internal flag
    // If AnyCable crashes, SSE drops but this.connected might still be true
    // Only heartbeat when EventSource is actually OPEN to prevent zombie billing
    if (!this.eventSource || this.eventSource.readyState !== EventSource.OPEN) {
      this.log('Skipping heartbeat - EventSource not open (readyState:', this.eventSource?.readyState, ')');
      return;
    }

    if (!this.connectionId) {
      this.log('Skipping heartbeat - connection ID not yet received from server');
      return;
    }

    try {
      // Build heartbeat URL from domain
      const heartbeatUrl = `${this.heartbeatDomain}/api/v1/heartbeat`;
      this.log('Sending heartbeat via HTTP POST to', heartbeatUrl);

      const response = await fetch(heartbeatUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-SDK-Key': this.sdkKey,
          'X-Connection-ID': this.connectionId
        }
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        this.log('Heartbeat failed:', response.status, errorData);

        // If heartbeat fails with 404 (connection not found), disconnect
        // This means the server cleaned up our connection
        if (response.status === 404) {
          this.log('Connection not found on server, disconnecting and reconnecting');
          this.disconnect();
          this.shouldReconnect = true;
          this.scheduleReconnection();
        }
      } else {
        const data = await response.json();
        this.log('Heartbeat successful:', data);
      }

    } catch (error) {
      this.log('Heartbeat request failed:', error);
      // Don't disconnect on heartbeat failure - might be temporary network issue
    }
  }

  /**
   * Log debug messages
   * @private
   */
  log(...args) {
    if (this.debug) {
      console.log('[ToggleCraft SSE]', ...args);
    }
  }
}

export default SSEConnection;

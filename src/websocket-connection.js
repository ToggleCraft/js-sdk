/**
 * WebSocket connection manager with ActionCable protocol support
 */

/**
 * WebSocket connection manager for ToggleCraft
 */
export class WebSocketConnection {
  /**
   * @param {Object} options
   * @param {string} options.url - WebSocket URL
   * @param {string} options.sdkKey - SDK key for authentication
   * @param {number} [options.reconnectInterval=1000] - Initial reconnect interval
   * @param {number} [options.maxReconnectInterval=30000] - Maximum reconnect interval for exponential backoff
   * @param {number} [options.maxReconnectAttempts=10] - Maximum fast reconnection attempts before switching to slow mode
   * @param {number} [options.slowReconnectInterval=60000] - Slow reconnection interval after max attempts (default 60 seconds)
   * @param {number} [options.heartbeatInterval=300000] - Heartbeat interval in milliseconds (default 5 minutes)
   * @param {boolean} [options.debug=false] - Enable debug logging
   * @param {Function} [options.onMessage] - Message handler
   * @param {Function} [options.onConnect] - Connection handler
   * @param {Function} [options.onDisconnect] - Disconnection handler
   * @param {Function} [options.onError] - Error handler
   */
  constructor(options) {
    this.url = options.url;
    this.sdkKey = options.sdkKey;
    this.reconnectInterval = options.reconnectInterval || 1000;
    this.maxReconnectInterval = options.maxReconnectInterval || 30000;
    this.maxReconnectAttempts = options.maxReconnectAttempts || 10;
    this.slowReconnectInterval = options.slowReconnectInterval || 60000; // 60 seconds for slow mode
    this.debug = options.debug || false;

    // Heartbeat configuration (5 minutes default)
    this.heartbeatInterval = options.heartbeatInterval || 5 * 60 * 1000;
    this.heartbeatTimer = null;

    // Callbacks
    this.onMessage = options.onMessage || (() => {});
    this.onConnect = options.onConnect || (() => {});
    this.onDisconnect = options.onDisconnect || (() => {});
    this.onError = options.onError || (() => {});

    // State
    this.ws = null;
    this.connected = false;
    this.subscribed = false;
    this.reconnectAttempts = 0;
    this.reconnectTimer = null;
    this.shouldReconnect = true;
    this.channelIdentifier = JSON.stringify({
      channel: 'FlagsChannel',
      sdk_key: this.sdkKey
    });

    // Check for WebSocket support
    this.WebSocketClass = this.getWebSocketClass();
  }

  /**
   * Get the appropriate WebSocket class for the environment
   * @private
   */
  getWebSocketClass() {
    // Browser environment
    if (typeof window !== 'undefined' && window.WebSocket) {
      return window.WebSocket;
    }

    // Node.js environment - try to use the ws package
    if (typeof global !== 'undefined') {
      try {
        // Dynamic import for Node.js
        const ws = require('ws');
        return ws;
      } catch {
        // ws package not installed
        if (this.debug) {
          console.log('ws package not found. Install it for Node.js WebSocket support: npm install ws');
        }
      }
    }

    return null;
  }

  /**
   * Connect to the WebSocket server
   */
  connect() {
    if (!this.WebSocketClass) {
      const error = new Error('WebSocket not supported in this environment');
      this.onError(error);
      return Promise.reject(error);
    }

    return new Promise((resolve, reject) => {
      try {
        this.log('Connecting to', this.url);
        this.ws = new this.WebSocketClass(this.url, 'actioncable-v1-ext-json');

        const connectionTimeout = setTimeout(() => {
          reject(new Error('Connection timeout'));
          this.ws.close();
        }, 10000);

        this.ws.onopen = () => {
          clearTimeout(connectionTimeout);
          this.log('WebSocket connected');
          this.connected = true;
          this.reconnectAttempts = 0;
          this.reconnectInterval = 1000;

          // Start heartbeat timer when connected
          this.startHeartbeat();

          this.onConnect();
          resolve();
        };

        this.ws.onmessage = (event) => {
          this.handleMessage(event.data);
        };

        this.ws.onerror = (error) => {
          clearTimeout(connectionTimeout);
          this.log('WebSocket error:', error);
          this.onError(error);
          reject(error);
        };

        this.ws.onclose = (event) => {
          clearTimeout(connectionTimeout);
          this.log('WebSocket disconnected:', event.code, event.reason);
          this.handleDisconnection();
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

      switch (message.type) {
      case 'welcome':
        this.log('Welcome message received, subscribing to channel');
        this.subscribe();
        break;

      case 'confirm_subscription':
        this.log('Subscription confirmed');
        this.subscribed = true;
        break;

      case 'reject_subscription':
        this.log('Subscription rejected');
        this.subscribed = false;
        this.onError(new Error('Subscription rejected - check your SDK key'));
        break;

      case 'ping':
        this.log('Ping received, sending pong');
        this.sendPong();
        break;

      default:
        // Data message with flags payload
        if (message.message) {
          this.onMessage(message.message);
        } else if (message.identifier === this.channelIdentifier) {
          // Some ActionCable implementations send data differently
          this.onMessage(message);
        }
      }
    } catch (error) {
      this.log('Failed to parse message:', error);
    }
  }

  /**
   * Subscribe to the flags channel
   * @private
   */
  subscribe() {
    if (!this.ws || this.ws.readyState !== 1) {
      this.log('Cannot subscribe: WebSocket not connected');
      return;
    }

    const subscribeMessage = {
      command: 'subscribe',
      identifier: this.channelIdentifier
    };

    this.log('Subscribing with:', subscribeMessage);
    this.ws.send(JSON.stringify(subscribeMessage));
  }

  /**
   * Send a pong response to the server
   * Required for server's ping/pong timeout feature to detect broken connections
   * @private
   */
  sendPong() {
    if (!this.ws || this.ws.readyState !== 1) {
      return;
    }

    const pongMessage = {
      command: 'pong'
    };

    this.log('Sending pong');
    this.ws.send(JSON.stringify(pongMessage));
  }

  /**
   * Handle disconnection
   * @private
   */
  handleDisconnection() {
    this.connected = false;
    this.subscribed = false;

    // Stop heartbeat when disconnected
    this.stopHeartbeat();

    this.onDisconnect();

    if (this.shouldReconnect) {
      this.scheduleReconnection();
    }
  }

  /**
   * Schedule a reconnection attempt with hybrid exponential backoff
   * After max fast attempts, switches to slow indefinite reconnection mode
   * @private
   */
  scheduleReconnection() {
    // Hybrid approach: Switch to slow reconnection mode after max attempts
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.log(`Max fast reconnection attempts reached, switching to slow reconnection mode (every ${this.slowReconnectInterval / 1000}s)`);

      // Don't give up! Switch to slow, indefinite reconnection
      this.reconnectTimer = setTimeout(() => {
        // Keep attempts at max to stay in slow mode
        this.reconnectAttempts = this.maxReconnectAttempts;

        this.log('Attempting slow reconnection...');
        this.connect().catch((error) => {
          this.log('Slow reconnection attempt failed:', error);
          // Will retry again via handleDisconnection -> scheduleReconnection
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
      this.connect().catch((error) => {
        this.log('Fast reconnection attempt failed:', error);
        // Will retry again via handleDisconnection -> scheduleReconnection
      });
    }, interval);
  }

  /**
   * Disconnect from the WebSocket server
   */
  disconnect() {
    this.log('Disconnecting');
    this.shouldReconnect = false;

    // Stop heartbeat timer
    this.stopHeartbeat();

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }

    this.connected = false;
    this.subscribed = false;
  }

  /**
   * Reconnect to the WebSocket server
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
    return this.connected && this.ws && this.ws.readyState === 1;
  }

  /**
   * Check if subscribed
   * @returns {boolean}
   */
  isSubscribed() {
    return this.subscribed;
  }

  /**
   * Start sending periodic heartbeats to server
   * Heartbeat acts as a safety layer to maintain connection health
   * @private
   */
  startHeartbeat() {
    // Clear any existing timer
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
    }

    // Send heartbeat every 5 minutes (or configured interval)
    this.heartbeatTimer = setInterval(() => {
      if (this.isSubscribed()) {
        this.sendHeartbeat();
      }
    }, this.heartbeatInterval);

    this.log(`Heartbeat started (interval: ${this.heartbeatInterval / 1000}s)`);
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
   * Send heartbeat message to server
   * This updates the connection's last heartbeat timestamp
   * @private
   */
  sendHeartbeat() {
    if (!this.ws || this.ws.readyState !== 1 || !this.subscribed) {
      return;
    }

    const heartbeatMessage = {
      command: 'message',
      identifier: this.channelIdentifier,
      data: JSON.stringify({ action: 'heartbeat' })
    };

    this.log('Sending heartbeat to server');
    this.ws.send(JSON.stringify(heartbeatMessage));
  }

  /**
   * Log debug messages
   * @private
   */
  log(...args) {
    if (this.debug) {
      console.log('[ToggleCraft WebSocket]', ...args);
    }
  }
}

export default WebSocketConnection;
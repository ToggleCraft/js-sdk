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
   * @param {string} options.projectKey - Project key
   * @param {string} options.environmentKey - Environment key
   * @param {number} [options.reconnectInterval=1000] - Initial reconnect interval
   * @param {number} [options.maxReconnectInterval=30000] - Maximum reconnect interval
   * @param {number} [options.maxReconnectAttempts=10] - Maximum reconnection attempts
   * @param {boolean} [options.debug=false] - Enable debug logging
   * @param {Function} [options.onMessage] - Message handler
   * @param {Function} [options.onConnect] - Connection handler
   * @param {Function} [options.onDisconnect] - Disconnection handler
   * @param {Function} [options.onError] - Error handler
   */
  constructor(options) {
    this.url = options.url;
    this.projectKey = options.projectKey;
    this.environmentKey = options.environmentKey;
    this.reconnectInterval = options.reconnectInterval || 1000;
    this.maxReconnectInterval = options.maxReconnectInterval || 30000;
    this.maxReconnectAttempts = options.maxReconnectAttempts || 10;
    this.debug = options.debug || false;
    this.heartbeatInterval = options.heartbeatInterval || 30000;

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
    this.heartbeatTimer = null;
    this.shouldReconnect = true;
    this.channelIdentifier = JSON.stringify({
      channel: 'FlagsChannel',
      project_key: this.projectKey,
      environment_key: this.environmentKey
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
        this.ws = new this.WebSocketClass(this.url);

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
          this.onConnect();
          this.startHeartbeat();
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
          this.onError(new Error('Subscription rejected - check your project and environment keys'));
          break;

        case 'ping':
          this.log('Ping received');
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
   * Send a heartbeat message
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

    try {
      this.ws.send(JSON.stringify(heartbeatMessage));
      this.log('Heartbeat sent');
    } catch (error) {
      this.log('Failed to send heartbeat:', error);
    }
  }

  /**
   * Start the heartbeat timer
   * @private
   */
  startHeartbeat() {
    this.stopHeartbeat();
    // Send heartbeat at configured interval
    this.heartbeatTimer = setInterval(() => {
      this.sendHeartbeat();
    }, this.heartbeatInterval);
  }

  /**
   * Stop the heartbeat timer
   * @private
   */
  stopHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  /**
   * Handle disconnection
   * @private
   */
  handleDisconnection() {
    this.connected = false;
    this.subscribed = false;
    this.stopHeartbeat();
    this.onDisconnect();

    if (this.shouldReconnect) {
      this.scheduleReconnection();
    }
  }

  /**
   * Schedule a reconnection attempt
   * @private
   */
  scheduleReconnection() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.log('Maximum reconnection attempts reached');
      this.onError(new Error('Maximum reconnection attempts reached'));
      return;
    }

    this.reconnectAttempts++;
    const interval = Math.min(
      this.reconnectInterval * Math.pow(2, this.reconnectAttempts - 1),
      this.maxReconnectInterval
    );

    this.log(`Scheduling reconnection attempt ${this.reconnectAttempts} in ${interval}ms`);

    this.reconnectTimer = setTimeout(() => {
      this.connect().catch((error) => {
        this.log('Reconnection failed:', error);
      });
    }, interval);
  }

  /**
   * Disconnect from the WebSocket server
   */
  disconnect() {
    this.log('Disconnecting');
    this.shouldReconnect = false;

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    this.stopHeartbeat();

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
/**
 * SSE (Server-Sent Events) connection manager for ToggleCraft
 * Replaces WebSocket with EventSource for one-way server-to-client streaming
 */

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
   * @param {string} [options.heartbeatUrl] - HTTP endpoint for heartbeat POSTs
   * @param {boolean} [options.debug=false] - Enable debug logging
   * @param {Function} [options.onMessage] - Message handler
   * @param {Function} [options.onConnect] - Connection handler
   * @param {Function} [options.onDisconnect] - Disconnection handler
   * @param {Function} [options.onError] - Error handler
   */
  constructor(options) {
    this.baseUrl = options.url.replace(/\/cable$/, ''); // Remove /cable if present
    this.sseUrl = `${this.baseUrl}/events`;
    this.sdkKey = options.sdkKey;
    this.reconnectInterval = options.reconnectInterval || 1000;
    this.maxReconnectInterval = options.maxReconnectInterval || 30000;
    this.maxReconnectAttempts = options.maxReconnectAttempts || 10;
    this.slowReconnectInterval = options.slowReconnectInterval || 60000;
    this.debug = options.debug || false;

    // Heartbeat configuration
    this.heartbeatInterval = options.heartbeatInterval || 5 * 60 * 1000; // 5 minutes
    this.heartbeatUrl = options.heartbeatUrl || null; // Will be set by server in first message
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

    // Check for EventSource support
    if (typeof EventSource === 'undefined') {
      throw new Error('EventSource not supported in this environment');
    }
  }

  /**
   * Connect to the SSE server
   * @returns {Promise<void>}
   */
  connect() {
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

      // Extract heartbeat URL from server (sent in initial connection message)
      // This allows server to configure the correct heartbeat endpoint
      // In production: same domain, in development: Rails API port (3000) vs AnyCable port (8080)
      if (message.heartbeat_url && !this.heartbeatUrl) {
        this.log('Heartbeat URL received from server:', message.heartbeat_url);
        this.heartbeatUrl = message.heartbeat_url;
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

    // Send heartbeat every 5 minutes (or configured interval)
    this.heartbeatTimer = setInterval(() => {
      this.sendHeartbeat();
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

    if (!this.heartbeatUrl) {
      this.log('Skipping heartbeat - heartbeat URL not yet received from server');
      return;
    }

    try {
      this.log('Sending heartbeat via HTTP POST');

      const response = await fetch(this.heartbeatUrl, {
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

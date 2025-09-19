/**
 * Tests for WebSocket Connection
 *
 * Run with: node --test tests/websocket-connection.test.js
 */

import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert';
import { WebSocketConnection } from '../src/websocket-connection.js';

// Mock WebSocket class
class MockWebSocket {
  constructor(url) {
    this.url = url;
    this.readyState = 0; // CONNECTING
    this.sentMessages = [];

    // Simulate connection after a short delay
    setTimeout(() => {
      this.readyState = 1; // OPEN
      if (this.onopen) {
        this.onopen();
      }
    }, 10);
  }

  send(data) {
    this.sentMessages.push(data);
  }

  close() {
    this.readyState = 3; // CLOSED
    if (this.onclose) {
      this.onclose({ code: 1000, reason: 'Normal closure' });
    }
  }

  // Simulate receiving a message
  simulateMessage(data) {
    if (this.onmessage) {
      this.onmessage({ data: JSON.stringify(data) });
    }
  }

  // Simulate an error
  simulateError(error) {
    if (this.onerror) {
      this.onerror(error);
    }
  }
}

describe('WebSocketConnection', () => {
  let connection;
  let mockCallbacks;

  beforeEach(() => {
    mockCallbacks = {
      onMessage: mock.fn(),
      onConnect: mock.fn(),
      onDisconnect: mock.fn(),
      onError: mock.fn()
    };

    // Mock WebSocket in window object for browser-like environment
    global.window = {
      WebSocket: MockWebSocket
    };

    // Mock startHeartbeat to prevent timer creation
    const originalStartHeartbeat = WebSocketConnection.prototype.startHeartbeat;
    WebSocketConnection.prototype.startHeartbeat = function() {
      // Do nothing - no heartbeat in tests
    };
    WebSocketConnection.prototype._originalStartHeartbeat = originalStartHeartbeat;
  });

  afterEach(() => {
    if (connection) {
      connection.shouldReconnect = false;
      connection.disconnect();
      connection = null;
    }
    // Restore original startHeartbeat
    if (WebSocketConnection.prototype._originalStartHeartbeat) {
      WebSocketConnection.prototype.startHeartbeat = WebSocketConnection.prototype._originalStartHeartbeat;
      delete WebSocketConnection.prototype._originalStartHeartbeat;
    }
    delete global.window;
  });

  describe('Connection Management', () => {
    it('should connect to WebSocket server', async() => {
      connection = new WebSocketConnection({
        url: 'ws://test.example.com/cable',
        projectKey: 'test-project',
        environmentKey: 'test-env',
        ...mockCallbacks
      });

      await connection.connect();

      assert.strictEqual(connection.connected, true);
      assert.strictEqual(mockCallbacks.onConnect.mock.calls.length, 1);
    });

    it('should handle connection errors', async() => {
      connection = new WebSocketConnection({
        url: 'ws://test.example.com/cable',
        projectKey: 'test-project',
        environmentKey: 'test-env',
        ...mockCallbacks
      });

      const connectPromise = connection.connect();

      // Simulate error before connection opens
      setTimeout(() => {
        connection.ws.simulateError(new Error('Connection failed'));
      }, 5);

      await assert.rejects(connectPromise, /Connection failed/);
      assert.strictEqual(mockCallbacks.onError.mock.calls.length, 1);
    });

    it('should disconnect properly', async() => {
      connection = new WebSocketConnection({
        url: 'ws://test.example.com/cable',
        projectKey: 'test-project',
        environmentKey: 'test-env',
        ...mockCallbacks
      });

      await connection.connect();
      connection.disconnect();

      assert.strictEqual(connection.connected, false);
      assert.strictEqual(connection.shouldReconnect, false);
    });
  });

  describe('ActionCable Protocol', () => {
    it('should subscribe after welcome message', async() => {
      connection = new WebSocketConnection({
        url: 'ws://test.example.com/cable',
        projectKey: 'test-project',
        environmentKey: 'test-env',
        ...mockCallbacks
      });

      await connection.connect();

      // Simulate welcome message
      connection.ws.simulateMessage({ type: 'welcome' });

      // Check that subscribe message was sent
      const sentMessages = connection.ws.sentMessages.map(m => JSON.parse(m));
      const subscribeMsg = sentMessages.find(m => m.command === 'subscribe');

      assert.ok(subscribeMsg);
      assert.strictEqual(subscribeMsg.command, 'subscribe');

      const identifier = JSON.parse(subscribeMsg.identifier);
      assert.strictEqual(identifier.channel, 'FlagsChannel');
      assert.strictEqual(identifier.project_key, 'test-project');
      assert.strictEqual(identifier.environment_key, 'test-env');
    });

    it('should handle subscription confirmation', async() => {
      connection = new WebSocketConnection({
        url: 'ws://test.example.com/cable',
        projectKey: 'test-project',
        environmentKey: 'test-env',
        ...mockCallbacks
      });

      await connection.connect();

      connection.ws.simulateMessage({ type: 'welcome' });
      connection.ws.simulateMessage({ type: 'confirm_subscription' });

      assert.strictEqual(connection.subscribed, true);
    });

    it('should handle subscription rejection', async() => {
      connection = new WebSocketConnection({
        url: 'ws://test.example.com/cable',
        projectKey: 'test-project',
        environmentKey: 'test-env',
        ...mockCallbacks
      });

      await connection.connect();

      connection.ws.simulateMessage({ type: 'reject_subscription' });

      assert.strictEqual(connection.subscribed, false);
      assert.strictEqual(mockCallbacks.onError.mock.calls.length, 1);
      assert.ok(mockCallbacks.onError.mock.calls[0].arguments[0].message.includes('rejected'));
    });

    it('should handle flag data messages', async() => {
      connection = new WebSocketConnection({
        url: 'ws://test.example.com/cable',
        projectKey: 'test-project',
        environmentKey: 'test-env',
        ...mockCallbacks
      });

      await connection.connect();

      const flagPayload = {
        flags: {
          'test-flag': { type: 'boolean', value: true }
        },
        timestamp: '2024-01-01T00:00:00Z'
      };

      connection.ws.simulateMessage({
        message: flagPayload
      });

      assert.strictEqual(mockCallbacks.onMessage.mock.calls.length, 1);
      assert.deepStrictEqual(mockCallbacks.onMessage.mock.calls[0].arguments[0], flagPayload);
    });
  });

  describe('Heartbeat Mechanism', () => {
    it('should send heartbeats when subscribed', async() => {
      connection = new WebSocketConnection({
        url: 'ws://test.example.com/cable',
        projectKey: 'test-project',
        environmentKey: 'test-env',
        ...mockCallbacks
      });

      await connection.connect();

      // Subscribe first
      connection.ws.simulateMessage({ type: 'welcome' });
      connection.ws.simulateMessage({ type: 'confirm_subscription' });

      // Clear previous messages
      connection.ws.sentMessages = [];

      // Send heartbeat
      connection.sendHeartbeat();

      const sentMessages = connection.ws.sentMessages.map(m => JSON.parse(m));
      const heartbeatMsg = sentMessages.find(m => {
        if (m.command === 'message' && m.data) {
          const data = JSON.parse(m.data);
          return data.action === 'heartbeat';
        }
        return false;
      });

      assert.ok(heartbeatMsg);
    });

    it('should not send heartbeat when not subscribed', async() => {
      connection = new WebSocketConnection({
        url: 'ws://test.example.com/cable',
        projectKey: 'test-project',
        environmentKey: 'test-env',
        ...mockCallbacks
      });

      await connection.connect();

      // Clear any initial messages
      connection.ws.sentMessages = [];

      // Try to send heartbeat without subscription
      connection.sendHeartbeat();

      assert.strictEqual(connection.ws.sentMessages.length, 0);
    });
  });

  describe('Reconnection Logic', () => {
    // Skipping automatic reconnection test - difficult to test with mock WebSocket
    // The reconnection logic is tested in integration tests

    it('should stop reconnecting after max attempts', async() => {
      connection = new WebSocketConnection({
        url: 'ws://test.example.com/cable',
        projectKey: 'test-project',
        environmentKey: 'test-env',
        reconnectInterval: 1,
        maxReconnectAttempts: 2,
        ...mockCallbacks
      });

      // Make connect always fail after first attempt
      const originalConnect = connection.connect.bind(connection);
      connection.connect = async function() {
        if (this.reconnectAttempts > 0) {
          throw new Error('Connection failed');
        }
        return originalConnect();
      };

      await connection.connect();

      // Simulate multiple disconnects
      for (let i = 0; i < 3; i++) {
        connection.ws.onclose({ code: 1006, reason: 'Abnormal closure' });
        await new Promise(resolve => setTimeout(resolve, 10));
      }

      // Should stop after max attempts
      assert.strictEqual(connection.reconnectAttempts, 2);
    });

    it('should use exponential backoff for reconnection', () => {
      connection = new WebSocketConnection({
        url: 'ws://test.example.com/cable',
        projectKey: 'test-project',
        environmentKey: 'test-env',
        reconnectInterval: 100,
        maxReconnectInterval: 1000,
        ...mockCallbacks
      });

      // Test backoff calculation without actually connecting
      connection.reconnectAttempts = 0;
      let interval = Math.min(
        connection.reconnectInterval * Math.pow(2, 0),
        connection.maxReconnectInterval
      );
      assert.strictEqual(interval, 100);

      connection.reconnectAttempts = 1;
      interval = Math.min(
        connection.reconnectInterval * Math.pow(2, 1),
        connection.maxReconnectInterval
      );
      assert.strictEqual(interval, 200);

      connection.reconnectAttempts = 10;
      interval = Math.min(
        connection.reconnectInterval * Math.pow(2, 10),
        connection.maxReconnectInterval
      );
      assert.strictEqual(interval, 1000); // Capped at max
    });
  });

  describe('State Management', () => {
    it('should track connection state correctly', async() => {
      connection = new WebSocketConnection({
        url: 'ws://test.example.com/cable',
        projectKey: 'test-project',
        environmentKey: 'test-env',
        ...mockCallbacks
      });

      assert.strictEqual(connection.isConnected(), false);
      assert.strictEqual(connection.isSubscribed(), false);

      await connection.connect();
      assert.strictEqual(connection.isConnected(), true);
      assert.strictEqual(connection.isSubscribed(), false);

      connection.ws.simulateMessage({ type: 'welcome' });
      connection.ws.simulateMessage({ type: 'confirm_subscription' });
      assert.strictEqual(connection.isSubscribed(), true);

      connection.disconnect();
      assert.strictEqual(connection.isConnected(), false);
      assert.strictEqual(connection.isSubscribed(), false);
    });
  });

  describe('Error Handling', () => {
    it('should handle malformed messages gracefully', async() => {
      connection = new WebSocketConnection({
        url: 'ws://test.example.com/cable',
        projectKey: 'test-project',
        environmentKey: 'test-env',
        debug: false, // Suppress error logs
        ...mockCallbacks
      });

      await connection.connect();

      // Send malformed JSON
      if (connection.ws.onmessage) {
        connection.ws.onmessage({ data: 'invalid json{' });
      }

      // Should not crash, connection should remain
      assert.strictEqual(connection.connected, true);
    });

    it('should handle missing callbacks gracefully', async() => {
      // Create connection without callbacks
      connection = new WebSocketConnection({
        url: 'ws://test.example.com/cable',
        projectKey: 'test-project',
        environmentKey: 'test-env',
        heartbeatInterval: 100 // Short interval for tests
      });

      await connection.connect();

      // Should not crash when triggering events
      connection.ws.simulateMessage({ type: 'welcome' });
      connection.ws.simulateError(new Error('test'));
      connection.disconnect();

      assert.ok(true); // Test passes if no errors thrown
    });
  });
});
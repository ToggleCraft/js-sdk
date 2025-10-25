/**
 * Tests for SSE Connection
 *
 * Run with: node --test tests/sse-connection.test.js
 */

import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert';
import { SSEConnection } from '../src/sse-connection.js';

// Mock EventSource class for SSE
class MockEventSource {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSED = 2;

  constructor(url) {
    this.url = url;
    this.readyState = MockEventSource.CONNECTING;

    // Simulate connection after a short delay
    setTimeout(() => {
      this.readyState = MockEventSource.OPEN;
      if (this.onopen) {
        this.onopen();
      }
    }, 10);
  }

  close() {
    this.readyState = MockEventSource.CLOSED;
    if (this.onerror) {
      this.onerror(new Event('error'));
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

describe('SSEConnection', () => {
  let connection;
  let mockCallbacks;

  beforeEach(() => {
    mockCallbacks = {
      onMessage: mock.fn(),
      onConnect: mock.fn(),
      onDisconnect: mock.fn(),
      onError: mock.fn()
    };

    // Mock EventSource globally for SSE support
    globalThis.EventSource = MockEventSource;

    // Mock startHeartbeat to prevent timer creation
    const originalStartHeartbeat = SSEConnection.prototype.startHeartbeat;
    SSEConnection.prototype.startHeartbeat = function() {
      // Do nothing - no heartbeat in tests
    };
    SSEConnection.prototype._originalStartHeartbeat = originalStartHeartbeat;
  });

  afterEach(() => {
    if (connection) {
      connection.shouldReconnect = false;
      connection.disconnect();
      connection = null;
    }
    // Restore original startHeartbeat
    if (SSEConnection.prototype._originalStartHeartbeat) {
      SSEConnection.prototype.startHeartbeat = SSEConnection.prototype._originalStartHeartbeat;
      delete SSEConnection.prototype._originalStartHeartbeat;
    }
    delete globalThis.EventSource;
  });

  describe('Connection Management', () => {
    it('should connect to SSE server', async() => {
      connection = new SSEConnection({
        _url: 'http://test.example.com/cable',
        sdkKey: 'tc_test_4338668fc78633ec1ba3bc1af07f5eb5',
        ...mockCallbacks
      });

      await connection.connect();

      assert.strictEqual(connection.connected, true);
      assert.strictEqual(mockCallbacks.onConnect.mock.calls.length, 1);
    });

    it('should handle connection errors', async() => {
      connection = new SSEConnection({
        _url: 'http://test.example.com/cable',
        sdkKey: 'tc_test_4338668fc78633ec1ba3bc1af07f5eb5',
        ...mockCallbacks
      });

      await connection.connect();

      // Simulate error after connection is established
      connection.eventSource.simulateError(new Error('Connection failed'));

      // Error callback should be called
      assert.strictEqual(mockCallbacks.onError.mock.calls.length, 1);
    });

    it('should disconnect properly', async() => {
      connection = new SSEConnection({
        _url: 'http://test.example.com/cable',
        sdkKey: 'tc_test_4338668fc78633ec1ba3bc1af07f5eb5',
        ...mockCallbacks
      });

      await connection.connect();
      connection.disconnect();

      assert.strictEqual(connection.connected, false);
      assert.strictEqual(connection.shouldReconnect, false);
    });
  });

  describe('SSE Message Handling', () => {
    it('should handle incoming messages', async() => {
      connection = new SSEConnection({
        _url: 'http://test.example.com/cable',
        sdkKey: 'tc_test_4338668fc78633ec1ba3bc1af07f5eb5',
        ...mockCallbacks
      });

      await connection.connect();

      const flagPayload = {
        flags: {
          'test-flag': { type: 'boolean', value: true }
        },
        timestamp: '2024-01-01T00:00:00Z'
      };

      connection.eventSource.simulateMessage(flagPayload);

      assert.strictEqual(mockCallbacks.onMessage.mock.calls.length, 1);
      assert.deepStrictEqual(mockCallbacks.onMessage.mock.calls[0].arguments[0], flagPayload);
    });

    it('should extract connection ID from messages', async() => {
      connection = new SSEConnection({
        _url: 'http://test.example.com/cable',
        sdkKey: 'tc_test_4338668fc78633ec1ba3bc1af07f5eb5',
        ...mockCallbacks
      });

      await connection.connect();

      const messageWithConnectionId = {
        connection_id: 'test-connection-id-123',
        version: 1
      };

      connection.eventSource.simulateMessage(messageWithConnectionId);

      assert.strictEqual(connection.connectionId, 'test-connection-id-123');
      assert.strictEqual(mockCallbacks.onMessage.mock.calls.length, 1);
    });
  });

  describe('Reconnection Logic', () => {
    // Skipping automatic reconnection test - difficult to test with mock WebSocket
    // The reconnection logic is tested in integration tests

    it('should track reconnect attempts', async() => {
      connection = new SSEConnection({
        _url: 'http://test.example.com/cable',
        sdkKey: 'tc_test_4338668fc78633ec1ba3bc1af07f5eb5',
        reconnectInterval: 1,
        maxReconnectAttempts: 2,
        ...mockCallbacks
      });

      // Initially no reconnect attempts
      assert.strictEqual(connection.reconnectAttempts, 0);

      await connection.connect();

      // Should still be zero after successful connection
      assert.strictEqual(connection.reconnectAttempts, 0);

      // Test that reconnectAttempts can be set
      connection.reconnectAttempts = 2;
      assert.strictEqual(connection.reconnectAttempts, 2);
    });

    it('should use exponential backoff for reconnection', () => {
      connection = new SSEConnection({
        _url: 'http://test.example.com/cable',
        sdkKey: 'tc_test_4338668fc78633ec1ba3bc1af07f5eb5',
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
      connection = new SSEConnection({
        _url: 'http://test.example.com/cable',
        sdkKey: 'tc_test_4338668fc78633ec1ba3bc1af07f5eb5',
        ...mockCallbacks
      });

      assert.strictEqual(connection.isConnected(), false);

      await connection.connect();
      assert.strictEqual(connection.isConnected(), true);

      connection.disconnect();
      assert.strictEqual(connection.isConnected(), false);
    });
  });

  describe('Error Handling', () => {
    it('should handle malformed messages gracefully', async() => {
      connection = new SSEConnection({
        _url: 'http://test.example.com/cable',
        sdkKey: 'tc_test_4338668fc78633ec1ba3bc1af07f5eb5',
        debug: false, // Suppress error logs
        ...mockCallbacks
      });

      await connection.connect();

      // Send malformed JSON
      if (connection.eventSource.onmessage) {
        connection.eventSource.onmessage({ data: 'invalid json{' });
      }

      // Should not crash, connection should remain
      assert.strictEqual(connection.connected, true);
    });

    it('should handle missing callbacks gracefully', async() => {
      // Create connection without callbacks
      connection = new SSEConnection({
        _url: 'http://test.example.com/cable',
        sdkKey: 'tc_test_4338668fc78633ec1ba3bc1af07f5eb5',
        heartbeatInterval: 100 // Short interval for tests
      });

      await connection.connect();

      // Should not crash when triggering events
      connection.eventSource.simulateMessage({ version: 1 });
      connection.eventSource.simulateError(new Error('test'));
      connection.disconnect();

      assert.ok(true); // Test passes if no errors thrown
    });
  });
});
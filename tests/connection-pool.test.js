/**
 * Tests for connection pooling functionality
 * Run with: node --test tests/connection-pool.test.js
 */

import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import { ToggleCraftClient } from '../src/client.js';
import { ConnectionPool } from '../src/connection-pool.js';
import { WebSocketConnection } from '../src/websocket-connection.js';

// Mock heartbeat to prevent timers in tests
WebSocketConnection.prototype.startHeartbeat = function() {
  // Do nothing - no heartbeat in tests
};

// Mock WebSocket
class MockWebSocket {
  constructor(url) {
    this.url = url;
    this.readyState = 0;
    this.onopen = null;
    this.onmessage = null;
    this.onerror = null;
    this.onclose = null;

    // Simulate connection after a short delay
    setTimeout(() => {
      this.readyState = 1;
      if (this.onopen) {
        this.onopen();
      }

      // Send welcome message
      setTimeout(() => {
        if (this.onmessage) {
          this.onmessage({ data: JSON.stringify({ type: 'welcome' }) });
        }
      }, 10);

      // Send subscription confirmation
      setTimeout(() => {
        if (this.onmessage) {
          this.onmessage({ data: JSON.stringify({ type: 'confirm_subscription' }) });
        }
      }, 20);

      // Send initial flags
      setTimeout(() => {
        if (this.onmessage) {
          this.onmessage({
            data: JSON.stringify({
              message: {
                flags: {
                  test_flag: { type: 'boolean', enabled: true, value: true, rules: [] }
                }
              }
            })
          });
        }
      }, 30);
    }, 10);
  }

  send(_data) {
    // Mock send
  }

  close() {
    this.readyState = 3;
    if (this.onclose) {
      this.onclose({ code: 1000, reason: 'Normal closure' });
    }
  }
}

// Replace global WebSocket with mock in window object
global.window = {
  WebSocket: MockWebSocket
};

describe('Connection Pooling', () => {
  beforeEach(() => {
    // Clear the connection pool before each test
    ConnectionPool.clear(true);
    ConnectionPool.setDebug(false);

    // Set up mock WebSocket
    global.window = {
      WebSocket: MockWebSocket
    };
  });

  afterEach(() => {
    // Clean up after each test
    ConnectionPool.clear(true);
    delete global.window;
  });

  describe('Basic Connection Sharing', () => {
    it('multiple clients share the same WebSocket connection', async() => {
      const config = {
        websocketUrl: 'ws://localhost:8080/cable',
        projectKey: 'test-project',
        environmentKey: 'development',
        debug: false
      };

      // Create multiple clients with the same config
      const client1 = new ToggleCraftClient(config);
      const client2 = new ToggleCraftClient(config);
      const client3 = new ToggleCraftClient(config);

      // Connect all clients
      await Promise.all([
        client1.connect(),
        client2.connect(),
        client3.connect()
      ]);

      // Check that only one connection was created
      assert.strictEqual(ConnectionPool.getConnectionCount(), 1);
      assert.strictEqual(ConnectionPool.getTotalClientCount(), 3);

      // Clean up
      client1.destroy();
      client2.destroy();
      client3.destroy();
    });

    it('different configs create different connections', async() => {
      const config1 = {
        websocketUrl: 'ws://localhost:8080/cable',
        projectKey: 'project1',
        environmentKey: 'development'
      };

      const config2 = {
        websocketUrl: 'ws://localhost:8080/cable',
        projectKey: 'project2',
        environmentKey: 'development'
      };

      const client1 = new ToggleCraftClient(config1);
      const client2 = new ToggleCraftClient(config2);

      await Promise.all([
        client1.connect(),
        client2.connect()
      ]);

      // Check that two connections were created
      assert.strictEqual(ConnectionPool.getConnectionCount(), 2);
      assert.strictEqual(ConnectionPool.getTotalClientCount(), 2);

      // Clean up
      client1.destroy();
      client2.destroy();
    });

    it('shareConnection: false creates dedicated connection', async() => {
      const config = {
        websocketUrl: 'ws://localhost:8080/cable',
        projectKey: 'test-project',
        environmentKey: 'development',
        shareConnection: false
      };

      const client1 = new ToggleCraftClient(config);
      const client2 = new ToggleCraftClient(config);

      await Promise.all([
        client1.connect(),
        client2.connect()
      ]);

      // Check that no connections are in the pool (both are dedicated)
      assert.strictEqual(ConnectionPool.getConnectionCount(), 0);

      // Clean up
      client1.destroy();
      client2.destroy();
    });
  });

  describe('Connection Lifecycle', () => {
    it('connection closes when last client disconnects', async() => {
      const config = {
        websocketUrl: 'ws://localhost:8080/cable',
        projectKey: 'test-project',
        environmentKey: 'development'
      };

      const client1 = new ToggleCraftClient(config);
      const client2 = new ToggleCraftClient(config);
      const client3 = new ToggleCraftClient(config);

      await Promise.all([
        client1.connect(),
        client2.connect(),
        client3.connect()
      ]);

      assert.strictEqual(ConnectionPool.getConnectionCount(), 1);
      assert.strictEqual(ConnectionPool.getTotalClientCount(), 3);

      // Destroy clients one by one
      client1.destroy();
      assert.strictEqual(ConnectionPool.getConnectionCount(), 1);
      assert.strictEqual(ConnectionPool.getTotalClientCount(), 2);

      client2.destroy();
      assert.strictEqual(ConnectionPool.getConnectionCount(), 1);
      assert.strictEqual(ConnectionPool.getTotalClientCount(), 1);

      client3.destroy();
      // Connection should be removed from pool when last client disconnects
      assert.strictEqual(ConnectionPool.getConnectionCount(), 0);
      assert.strictEqual(ConnectionPool.getTotalClientCount(), 0);
    });

    it('new client receives cached flags immediately', async() => {
      const config = {
        websocketUrl: 'ws://localhost:8080/cable',
        projectKey: 'test-project',
        environmentKey: 'development'
      };

      // Create and connect first client
      const client1 = new ToggleCraftClient(config);
      await client1.connect();

      // Wait for flags to be received
      await new Promise(resolve => setTimeout(resolve, 50));

      // Create second client (should receive cached flags)
      const client2 = new ToggleCraftClient(config);

      let flagsReceived = false;
      client2.on('flagsUpdated', (_flags) => {
        flagsReceived = true;
      });

      await client2.connect();

      // Wait for the debounced flagsUpdated event to fire (100ms debounce)
      await new Promise(resolve => setTimeout(resolve, 110));

      assert.strictEqual(flagsReceived, true);
      assert.strictEqual(client2.hasFlag('test_flag'), true);

      // Clean up
      client1.destroy();
      client2.destroy();
    });
  });

  describe('Flag Updates', () => {
    it('all clients receive flag updates', async() => {
      const config = {
        websocketUrl: 'ws://localhost:8080/cable',
        projectKey: 'test-project',
        environmentKey: 'development'
      };

      const client1 = new ToggleCraftClient(config);
      const client2 = new ToggleCraftClient(config);
      const client3 = new ToggleCraftClient(config);

      const updates1 = [];
      const updates2 = [];
      const updates3 = [];

      client1.on('flagsUpdated', (flags) => updates1.push(flags));
      client2.on('flagsUpdated', (flags) => updates2.push(flags));
      client3.on('flagsUpdated', (flags) => updates3.push(flags));

      await Promise.all([
        client1.connect(),
        client2.connect(),
        client3.connect()
      ]);

      // Wait for initial flags and debounced events (100ms debounce)
      await new Promise(resolve => setTimeout(resolve, 150));

      // All clients should have received the same updates
      assert.ok(updates1.length > 0);
      assert.ok(updates2.length > 0);
      assert.ok(updates3.length > 0);

      // Clean up
      client1.destroy();
      client2.destroy();
      client3.destroy();
    });
  });

  describe('Custom Pool Keys', () => {
    it('custom connectionPoolKey groups connections', async() => {
      const config1 = {
        websocketUrl: 'ws://localhost:8080/cable',
        projectKey: 'project1',
        environmentKey: 'dev',
        connectionPoolKey: 'custom-key-1'
      };

      const config2 = {
        websocketUrl: 'ws://localhost:8080/cable',
        projectKey: 'project2',
        environmentKey: 'prod',
        connectionPoolKey: 'custom-key-1'
      };

      const config3 = {
        websocketUrl: 'ws://localhost:8080/cable',
        projectKey: 'project1',
        environmentKey: 'dev',
        connectionPoolKey: 'custom-key-2'
      };

      const client1 = new ToggleCraftClient(config1);
      const client2 = new ToggleCraftClient(config2);
      const client3 = new ToggleCraftClient(config3);

      await Promise.all([
        client1.connect(),
        client2.connect(),
        client3.connect()
      ]);

      // Clients 1 and 2 share a connection (same custom key)
      // Client 3 has its own connection (different custom key)
      assert.strictEqual(ConnectionPool.getConnectionCount(), 2);
      assert.strictEqual(ConnectionPool.hasConnection('custom-key-1'), true);
      assert.strictEqual(ConnectionPool.hasConnection('custom-key-2'), true);

      const conn1 = ConnectionPool.getConnectionByKey('custom-key-1');
      assert.strictEqual(conn1.getClientCount(), 2);

      const conn2 = ConnectionPool.getConnectionByKey('custom-key-2');
      assert.strictEqual(conn2.getClientCount(), 1);

      // Clean up
      client1.destroy();
      client2.destroy();
      client3.destroy();
    });
  });

  describe('Error Handling', () => {
    it('connection errors propagate to all clients', async() => {
      const config = {
        websocketUrl: 'ws://localhost:8080/cable',
        projectKey: 'test-project',
        environmentKey: 'development'
      };

      const client1 = new ToggleCraftClient(config);
      const client2 = new ToggleCraftClient(config);

      const errors1 = [];
      const errors2 = [];

      client1.on('error', (error) => errors1.push(error));
      client2.on('error', (error) => errors2.push(error));

      await Promise.all([
        client1.connect(),
        client2.connect()
      ]);

      // Get the shared connection
      const poolKey = ConnectionPool.generatePoolKey(config);
      const sharedConnection = ConnectionPool.getConnectionByKey(poolKey);

      // Simulate an error
      const testError = new Error('Test error');
      sharedConnection.handleError(testError);

      // Both clients should receive the error
      assert.strictEqual(errors1.length, 1);
      assert.strictEqual(errors2.length, 1);
      assert.strictEqual(errors1[0], testError);
      assert.strictEqual(errors2[0], testError);

      // Clean up
      client1.destroy();
      client2.destroy();
    });
  });

  describe('Pool Statistics', () => {
    it('getStats returns correct information', async() => {
      const config1 = {
        websocketUrl: 'ws://localhost:8080/cable',
        projectKey: 'project1',
        environmentKey: 'development'
      };

      const config2 = {
        websocketUrl: 'ws://localhost:8080/cable',
        projectKey: 'project2',
        environmentKey: 'development'
      };

      const client1 = new ToggleCraftClient(config1);
      const client2 = new ToggleCraftClient(config1);
      const client3 = new ToggleCraftClient(config2);

      await Promise.all([
        client1.connect(),
        client2.connect(),
        client3.connect()
      ]);

      const stats = ConnectionPool.getStats();

      assert.strictEqual(stats.totalConnections, 2);
      assert.strictEqual(stats.connections.length, 2);

      // Find the connection with 2 clients
      const conn1 = stats.connections.find(c => c.clientCount === 2);
      assert.ok(conn1);
      assert.strictEqual(conn1.isConnected, true);

      // Find the connection with 1 client
      const conn2 = stats.connections.find(c => c.clientCount === 1);
      assert.ok(conn2);
      assert.strictEqual(conn2.isConnected, true);

      // Clean up
      client1.destroy();
      client2.destroy();
      client3.destroy();
    });
  });

  describe('Memory Management', () => {
    it('no memory leaks when creating and destroying many clients', async() => {
      const config = {
        websocketUrl: 'ws://localhost:8080/cable',
        projectKey: 'test-project',
        environmentKey: 'development'
      };

      // Create and destroy many clients
      for (let i = 0; i < 10; i++) {
        const clients = [];

        // Create 5 clients
        for (let j = 0; j < 5; j++) {
          const client = new ToggleCraftClient(config);
          clients.push(client);
          await client.connect();
        }

        // Should have 1 connection with 5 clients
        assert.strictEqual(ConnectionPool.getConnectionCount(), 1);
        assert.strictEqual(ConnectionPool.getTotalClientCount(), 5);

        // Destroy all clients
        for (const client of clients) {
          client.destroy();
        }

        // Pool should be empty
        assert.strictEqual(ConnectionPool.getConnectionCount(), 0);
        assert.strictEqual(ConnectionPool.getTotalClientCount(), 0);
      }
    });
  });
});

describe('Connection Pool Edge Cases', () => {
  beforeEach(() => {
    ConnectionPool.clear(true);
    // Set up mock WebSocket
    global.window = {
      WebSocket: MockWebSocket
    };
  });

  afterEach(() => {
    ConnectionPool.clear(true);
    delete global.window;
  });

  it('handles rapid client creation and destruction', async() => {
    const config = {
      websocketUrl: 'ws://localhost:8080/cable',
      projectKey: 'test-project',
      environmentKey: 'development'
    };

    const clients = [];

    // Rapidly create clients
    for (let i = 0; i < 20; i++) {
      const client = new ToggleCraftClient(config);
      clients.push(client);
      // Don't wait for connection
      client.connect();
    }

    // Wait a bit for connections to establish
    await new Promise(resolve => setTimeout(resolve, 100));

    // Should still have only one connection
    assert.strictEqual(ConnectionPool.getConnectionCount(), 1);

    // Rapidly destroy half the clients
    for (let i = 0; i < 10; i++) {
      clients[i].destroy();
    }

    // Connection should still exist
    assert.strictEqual(ConnectionPool.getConnectionCount(), 1);

    // Destroy remaining clients
    for (let i = 10; i < 20; i++) {
      clients[i].destroy();
    }

    // Now connection should be gone
    assert.strictEqual(ConnectionPool.getConnectionCount(), 0);
  });
});
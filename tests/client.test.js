/**
 * Tests for ToggleCraftClient
 *
 * Run with: node --test tests/client.test.js
 */

import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import { ToggleCraftClient } from '../src/client.js';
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
    this.sentMessages = [];
    this.listeners = {};

    setTimeout(() => {
      this.readyState = 1;
      if (this.onopen) {
        this.onopen();
      }
    }, 10);
  }

  send(data) {
    this.sentMessages.push(data);
  }

  close() {
    this.readyState = 3;
    if (this.onclose) {
      this.onclose({ code: 1000 });
    }
  }

  simulateMessage(data) {
    if (this.onmessage) {
      this.onmessage({ data: JSON.stringify(data) });
    }
  }
}

describe('ToggleCraftClient', () => {
  let client;

  beforeEach(() => {
    // Mock WebSocket in window object for browser-like environment
    global.window = {
      WebSocket: MockWebSocket
    };
  });

  afterEach(() => {
    if (client) {
      client.destroy();
      client = null;
    }
    delete global.window;
  });

  // Helper function to get the WebSocket instance regardless of connection type
  function getWebSocket(client) {
    if (client.usingSharedConnection) {
      // For shared connections, the WebSocket is nested
      return client.connection.connection ? client.connection.connection.ws : null;
    } else {
      // For dedicated connections, it's directly accessible
      return client.connection.ws;
    }
  }

  describe('Initialization', () => {
    it('should require websocketUrl', () => {
      assert.throws(() => {
        new ToggleCraftClient({
          projectKey: 'test',
          environmentKey: 'test'
        });
      }, /websocketUrl is required/);
    });

    it('should require projectKey', () => {
      assert.throws(() => {
        new ToggleCraftClient({
          websocketUrl: 'ws://test',
          environmentKey: 'test'
        });
      }, /projectKey is required/);
    });

    it('should require environmentKey', () => {
      assert.throws(() => {
        new ToggleCraftClient({
          websocketUrl: 'ws://test',
          projectKey: 'test'
        });
      }, /environmentKey is required/);
    });

    it('should initialize with valid config', () => {
      client = new ToggleCraftClient({
        websocketUrl: 'ws://test',
        projectKey: 'test-project',
        environmentKey: 'test-env'
      });

      assert.ok(client);
      assert.strictEqual(client.ready, false);
      assert.strictEqual(client.config.enableCache, true);
    });

    it('should accept optional config parameters', () => {
      client = new ToggleCraftClient({
        websocketUrl: 'ws://test',
        projectKey: 'test-project',
        environmentKey: 'test-env',
        enableCache: false,
        debug: true,
        cacheTTL: 10000
      });

      assert.strictEqual(client.config.enableCache, false);
      assert.strictEqual(client.config.debug, true);
      assert.strictEqual(client.config.cacheTTL, 10000);
    });
  });

  describe('Connection Management', () => {
    it('should connect to WebSocket', async() => {
      client = new ToggleCraftClient({
        websocketUrl: 'ws://test',
        projectKey: 'test-project',
        environmentKey: 'test-env'
      });

      await client.connect();

      assert.ok(client.connection);
      assert.strictEqual(client.isConnected(), true);
    });

    it('should handle disconnection', async() => {
      client = new ToggleCraftClient({
        websocketUrl: 'ws://test',
        projectKey: 'test-project',
        environmentKey: 'test-env'
      });

      await client.connect();
      client.disconnect();

      assert.strictEqual(client.ready, false);
      assert.strictEqual(client.isConnected(), false);
    });

    it('should load flags from cache on connect', async() => {
      client = new ToggleCraftClient({
        websocketUrl: 'ws://test',
        projectKey: 'test-project',
        environmentKey: 'test-env',
        enableCache: true
      });

      // Pre-populate cache
      client.cache.setAllFlags({
        'cached-flag': {
          type: 'boolean',
          enabled: true,
          value: true,
          rules: []
        }
      });

      await client.connect();

      // Should have loaded cached flags
      assert.strictEqual(client.hasFlag('cached-flag'), true);
    });
  });

  describe('Flag Evaluation', () => {
    beforeEach(async() => {
      client = new ToggleCraftClient({
        websocketUrl: 'ws://test',
        projectKey: 'test-project',
        environmentKey: 'test-env'
      });

      await client.connect();

      // Simulate receiving flags
      const flagPayload = {
        flags: {
          'boolean-flag': {
            type: 'boolean',
            enabled: true,
            value: true,
            rules: []
          },
          'multivariate-flag': {
            type: 'multivariate',
            enabled: true,
            defaultVariant: 'variant-a',
            variants: [
              { key: 'variant-a', name: 'Variant A' },
              { key: 'variant-b', name: 'Variant B' }
            ],
            rules: [],
            weights: { 'variant-a': 100, 'variant-b': 0 }
          },
          'percentage-flag': {
            type: 'percentage',
            enabled: true,
            percentage: 50,
            rules: []
          }
        }
      };

      // Simulate WebSocket message
      const ws = getWebSocket(client);
      if (ws) {
        ws.simulateMessage({ type: 'welcome' });
        ws.simulateMessage({ message: flagPayload });
      } else {
        // For shared connections that are already connected, manually trigger the update
        client.handleFlagsUpdate(flagPayload);
      }
    });

    it('should evaluate boolean flags', () => {
      const result = client.isEnabled('boolean-flag');
      assert.strictEqual(result, true);

      const defaultResult = client.isEnabled('non-existent', false);
      assert.strictEqual(defaultResult, false);
    });

    it('should evaluate multivariate flags', () => {
      const variant = client.getVariant('multivariate-flag');
      assert.strictEqual(variant, 'variant-a');

      const defaultVariant = client.getVariant('non-existent', 'default');
      assert.strictEqual(defaultVariant, 'default');
    });

    it('should evaluate percentage flags', () => {
      const context = { user: { id: 'test-user' } };
      const result = client.isInPercentage('percentage-flag', context);
      assert.strictEqual(typeof result, 'boolean');
    });

    it('should support optional context parameter', () => {
      // Context is optional, default value is second param
      const result1 = client.isEnabled('non-existent', true);
      assert.strictEqual(result1, true);

      const result2 = client.getVariant('non-existent', 'fallback');
      assert.strictEqual(result2, 'fallback');
    });

    it('should cache evaluation results', () => {
      const context = { user: { id: 'cache-test' } };

      // First evaluation
      client.isEnabled('boolean-flag', context);

      // Check cache
      const cacheKey = 'eval:boolean-flag:cache-test';
      const cached = client.cache.get(cacheKey);
      assert.strictEqual(cached, true);
    });
  });

  describe('Event Handling', () => {
    beforeEach(async() => {
      client = new ToggleCraftClient({
        websocketUrl: 'ws://test',
        projectKey: 'test-project',
        environmentKey: 'test-env'
      });
    });

    it('should emit ready event when flags received', async() => {
      let readyFired = false;
      client.on('ready', () => {
        readyFired = true;
      });

      await client.connect();

      // Simulate receiving initial flags
      const ws = getWebSocket(client);
      ws.simulateMessage({ type: 'welcome' });
      ws.simulateMessage({
        message: {
          flags: { 'test': { type: 'boolean', value: true } }
        }
      });

      assert.strictEqual(readyFired, true);
      assert.strictEqual(client.isReady(), true);
    });

    it('should emit flagsUpdated event', async() => {
      let updatedFlags = null;
      client.on('flagsUpdated', (flags) => {
        updatedFlags = flags;
      });

      await client.connect();

      const flagPayload = {
        flags: { 'updated': { type: 'boolean', value: true } }
      };

      const ws = getWebSocket(client);
      ws.simulateMessage({ type: 'welcome' });
      ws.simulateMessage({ message: flagPayload });

      // Wait for debounced event (debounce is 100ms)
      await new Promise(resolve => setTimeout(resolve, 110));

      assert.ok(updatedFlags);
      assert.ok(updatedFlags.updated);
    });

    it('should handle one-time event listeners', async() => {
      let callCount = 0;
      client.once('ready', () => {
        callCount++;
      });

      await client.connect();

      // Trigger ready twice
      const ws = getWebSocket(client);
      ws.simulateMessage({ type: 'welcome' });
      ws.simulateMessage({
        message: { flags: {} }
      });
      client.ready = false; // Reset to trigger again
      ws.simulateMessage({
        message: { flags: {} }
      });

      assert.strictEqual(callCount, 1); // Should only fire once
    });

    it('should remove event listeners', async() => {
      let callCount = 0;
      const handler = () => callCount++;

      client.on('error', handler);
      client.emit('error', new Error('test1'));
      assert.strictEqual(callCount, 1);

      client.off('error', handler);
      client.emit('error', new Error('test2'));
      assert.strictEqual(callCount, 1); // Should not increase
    });

    it('should handle listener errors gracefully', () => {
      client.on('error', () => {
        throw new Error('Listener error');
      });

      // Should not throw
      assert.doesNotThrow(() => {
        client.emit('error', new Error('test'));
      });
    });
  });

  describe('Utility Methods', () => {
    beforeEach(async() => {
      client = new ToggleCraftClient({
        websocketUrl: 'ws://test',
        projectKey: 'test-project',
        environmentKey: 'test-env'
      });

      await client.connect();

      const flags = {
        'flag1': { type: 'boolean', enabled: true, value: true, rules: [] },
        'flag2': { type: 'multivariate', enabled: true, defaultVariant: 'a', variants: [], rules: [], weights: {} },
        'flag3': { type: 'percentage', enabled: true, percentage: 75, rules: [] }
      };

      const ws = getWebSocket(client);
      ws.simulateMessage({ type: 'welcome' });
      ws.simulateMessage({ message: { flags } });
    });

    it('should get all flag keys', () => {
      const keys = client.getAllFlagKeys();
      assert.deepStrictEqual(keys.sort(), ['flag1', 'flag2', 'flag3']);
    });

    it('should check if flag exists', () => {
      assert.strictEqual(client.hasFlag('flag1'), true);
      assert.strictEqual(client.hasFlag('non-existent'), false);
    });

    it('should get flag metadata', () => {
      const metadata = client.getFlagMetadata('flag2');
      assert.strictEqual(metadata.type, 'multivariate');
      assert.strictEqual(metadata.enabled, true);
      assert.strictEqual(metadata.defaultVariant, 'a');
    });

    it('should get percentage value', () => {
      const percentage = client.getPercentage('flag3');
      assert.strictEqual(percentage, 75);

      const nonExistent = client.getPercentage('non-existent');
      assert.strictEqual(nonExistent, null);
    });

    it('should evaluate any flag type', () => {
      const result1 = client.evaluate('flag1', {}, false);
      assert.strictEqual(result1, true);

      const result2 = client.evaluate('flag2', {}, 'default');
      assert.strictEqual(result2, 'a');
    });
  });

  describe('waitForReady', () => {
    beforeEach(() => {
      client = new ToggleCraftClient({
        websocketUrl: 'ws://test',
        projectKey: 'test-project',
        environmentKey: 'test-env'
      });
    });

    it('should resolve immediately if already ready', async() => {
      client.ready = true;

      const start = Date.now();
      await client.waitForReady();
      const elapsed = Date.now() - start;

      assert.ok(elapsed < 50); // Should be nearly instant
    });

    it('should wait for ready state', async() => {
      const waitPromise = client.waitForReady(1000);

      // Simulate ready after short delay
      setTimeout(() => {
        client.emit('ready');
      }, 50);

      await waitPromise; // Should resolve
      assert.ok(true);
    });

    it('should timeout if not ready', async() => {
      await assert.rejects(
        client.waitForReady(50),
        /Timeout waiting for client to be ready/
      );
    });
  });

  describe('Cleanup', () => {
    it('should clean up resources on destroy', async() => {
      client = new ToggleCraftClient({
        websocketUrl: 'ws://test',
        projectKey: 'test-project',
        environmentKey: 'test-env'
      });

      await client.connect();

      // Add some listeners
      client.on('test', () => {});
      client.on('test2', () => {});

      client.destroy();

      // Check cleanup
      assert.strictEqual(client.listeners.ready.length, 0);
      assert.strictEqual(client.listeners.error.length, 0);
      assert.strictEqual(client.isConnected(), false);

      if (client.cache) {
        // Cache should be cleared
        const flags = client.cache.getAllFlags();
        assert.deepStrictEqual(flags, {});
      }
    });
  });

  describe('Error Handling', () => {
    it('should handle connection errors gracefully', async() => {
      // Make connection fail immediately
      global.window.WebSocket = class FailingWebSocket {
        constructor() {
          this.readyState = 0;
          setTimeout(() => {
            if (this.onerror) {
              this.onerror(new Error('Connection failed'));
            }
            if (this.onclose) {
              this.onclose({ code: 1006 });
            }
          }, 10);
        }
        close() {}
      };

      client = new ToggleCraftClient({
        websocketUrl: 'ws://test',
        projectKey: 'test-project',
        environmentKey: 'test-env'
      });

      let errorEmitted = false;
      client.on('error', () => {
        errorEmitted = true;
      });

      try {
        await client.connect();
      } catch (e) {
        // Expected to fail - error should be emitted before throw
      }

      // Wait for error to be emitted
      await new Promise(resolve => setTimeout(resolve, 20));

      assert.ok(errorEmitted);
    });

    it('should use cached values when connection fails', async() => {
      client = new ToggleCraftClient({
        websocketUrl: 'ws://test',
        projectKey: 'test-project',
        environmentKey: 'test-env',
        enableCache: true
      });

      // Populate cache
      client.cache.setAllFlags({
        'cached-flag': {
          type: 'boolean',
          enabled: true,
          value: true,
          rules: []
        }
      });

      // Try to connect (will fail but should load cache)
      try {
        await client.connect();
      } catch {
        // Ignore connection error
      }

      // Should still be able to evaluate cached flags
      const result = client.isEnabled('cached-flag');
      assert.strictEqual(result, true);
    });
  });
});
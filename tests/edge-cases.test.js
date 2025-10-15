/**
 * Edge cases and error scenario tests
 *
 * Run with: node --test tests/edge-cases.test.js
 */

import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import { ToggleCraftClient } from '../src/client.js';
import { SSEConnection } from '../src/sse-connection.js';
import { Evaluator } from '../src/evaluator.js';
import { Cache } from '../src/cache.js';
import { evaluateOperator, hashKey } from '../src/utils.js';

// Mock heartbeat to prevent timers in tests
SSEConnection.prototype.startHeartbeat = function() {
  // Do nothing - no heartbeat in tests
};

describe('Edge Cases and Error Scenarios', () => {
  describe('Malformed Flag Data', () => {
    let evaluator;

    beforeEach(() => {
      evaluator = new Evaluator();
    });

    it('should handle missing flag type gracefully', () => {
      evaluator.updateFlags({
        'broken-flag': {
          // Missing type
          enabled: true,
          value: true
        }
      });

      const result = evaluator.evaluate('broken-flag', {}, false);
      assert.strictEqual(result, false);
    });

    it('should handle circular rule conditions', () => {
      evaluator.updateFlags({
        'circular-flag': {
          type: 'boolean',
          enabled: true,
          value: false,
          rules: [
            {
              conditions: [
                {
                  attribute: 'user.flag.circular-flag',
                  operator: 'equals',
                  values: ['true'],
                  combinator: 'AND'
                }
              ],
              value: true
            }
          ]
        }
      });

      // Should not cause infinite recursion
      const result = evaluator.evaluateBoolean('circular-flag', {
        user: { flag: { 'circular-flag': 'false' } }
      });
      assert.strictEqual(typeof result, 'boolean');
    });

    it('should handle deeply nested context safely', () => {
      // Create deeply nested object
      let deepContext = {};
      let current = deepContext;
      for (let i = 0; i < 1000; i++) {
        current.nested = {};
        current = current.nested;
      }
      current.value = 'deep';

      evaluator.updateFlags({
        'deep-flag': {
          type: 'boolean',
          enabled: true,
          value: true,
          rules: []
        }
      });

      // Should not stack overflow
      const result = evaluator.evaluateBoolean('deep-flag', deepContext);
      assert.strictEqual(result, true);
    });

    it('should handle null/undefined in flag data', () => {
      evaluator.updateFlags({
        'null-flag': {
          type: 'boolean',
          enabled: true,
          value: null, // null value
          rules: null  // null rules
        }
      });

      // When value is null (not undefined), it returns null
      const result = evaluator.evaluateBoolean('null-flag', {}, false);
      assert.strictEqual(result, null);

      // Should handle undefined value properly
      evaluator.updateFlags({
        'undefined-flag': {
          type: 'boolean',
          enabled: true,
          value: undefined, // undefined value
          rules: []
        }
      });

      const result2 = evaluator.evaluateBoolean('undefined-flag', {}, false);
      assert.strictEqual(result2, false); // Returns default when undefined
    });

    it('should handle empty variant weights', () => {
      evaluator.updateFlags({
        'empty-weights': {
          type: 'multivariate',
          enabled: true,
          defaultVariant: 'default',
          variants: [],
          rules: [],
          weights: {} // Empty weights
        }
      });

      const result = evaluator.evaluateMultivariate('empty-weights', {}, 'fallback');
      assert.strictEqual(result, 'default');
    });
  });

  describe('Extreme Values', () => {
    let evaluator;

    beforeEach(() => {
      evaluator = new Evaluator();
    });

    it('should handle very long string values', () => {
      const longString = 'x'.repeat(100000);

      evaluator.updateFlags({
        'long-flag': {
          type: 'boolean',
          enabled: true,
          value: false,
          rules: [
            {
              conditions: [
                {
                  attribute: 'user.data',
                  operator: 'contains',
                  values: ['xxx'],
                  combinator: 'AND'
                }
              ],
              value: true
            }
          ]
        }
      });

      const result = evaluator.evaluateBoolean('long-flag', {
        user: { data: longString }
      });
      assert.strictEqual(result, true);
    });

    it('should handle very large numbers', () => {
      const result1 = evaluateOperator(Number.MAX_SAFE_INTEGER, 'gt', ['1000']);
      assert.strictEqual(result1, true);

      const result2 = evaluateOperator(Number.MIN_SAFE_INTEGER, 'lt', ['0']);
      assert.strictEqual(result2, true);

      const result3 = evaluateOperator(Infinity, 'gt', ['999999999']);
      assert.strictEqual(result3, true);
    });

    it('should handle percentage edge cases', () => {
      evaluator.updateFlags({
        'edge-percentage': {
          type: 'percentage',
          enabled: true,
          percentage: 0.000001, // Very small percentage
          rollout_stages: [],
          rules: []
        }
      });

      // Should handle tiny percentages
      const result = evaluator.evaluatePercentage('edge-percentage', {
        user: { id: 'test' }
      });
      assert.strictEqual(typeof result, 'boolean');
    });

    it('should handle many rules efficiently', () => {
      const manyRules = [];
      for (let i = 0; i < 1000; i++) {
        manyRules.push({
          conditions: [
            {
              attribute: `user.attr${i}`,
              operator: 'equals',
              values: ['value'],
              combinator: 'AND'
            }
          ],
          value: true
        });
      }

      evaluator.updateFlags({
        'many-rules': {
          type: 'boolean',
          enabled: true,
          value: false,
          rules: manyRules
        }
      });

      const start = Date.now();
      const result = evaluator.evaluateBoolean('many-rules', {
        user: { attr999: 'value' }
      });
      const elapsed = Date.now() - start;

      assert.strictEqual(result, true);
      assert.ok(elapsed < 100); // Should be reasonably fast
    });
  });

  describe('Cache Edge Cases', () => {
    let cache;

    afterEach(() => {
      if (cache) {
        cache.destroy();
      }
    });

    it('should handle cache overflow gracefully', () => {
      cache = new Cache({ ttl: 100 });

      // Add many items
      for (let i = 0; i < 10000; i++) {
        cache.set(`key-${i}`, `value-${i}`);
      }

      // Should still work
      assert.strictEqual(cache.get('key-5000'), 'value-5000');
    });

    it('should handle simultaneous expiration', async() => {
      cache = new Cache({ ttl: 50 });

      // Add multiple items at once
      for (let i = 0; i < 100; i++) {
        cache.set(`expire-${i}`, i, 50);
      }

      await new Promise(resolve => setTimeout(resolve, 100));

      // All should be expired
      for (let i = 0; i < 100; i++) {
        assert.strictEqual(cache.get(`expire-${i}`), undefined);
      }
    });

    it('should handle invalid TTL values', () => {
      cache = new Cache({ ttl: 1000 }); // Use valid default TTL

      // Test with negative TTL override - item expires immediately
      cache.set('test', 'value', -1);
      const result = cache.get('test');
      assert.strictEqual(result, undefined); // Expired immediately due to negative TTL

      // Test with NaN TTL - should use default TTL
      cache.set('test2', 'value2', NaN);
      assert.strictEqual(cache.get('test2'), 'value2'); // Works with default TTL

      // Test with very large TTL
      cache.set('test3', 'value3', Number.MAX_SAFE_INTEGER);
      assert.strictEqual(cache.get('test3'), 'value3'); // Should work
    });
  });

  describe('Race Conditions', () => {
    it('should handle rapid flag updates', async() => {
      const evaluator = new Evaluator();
      let updateCount = 0;

      // Simulate rapid updates
      const updateInterval = setInterval(() => {
        evaluator.updateFlags({
          'rapid-flag': {
            type: 'boolean',
            enabled: true,
            value: updateCount % 2 === 0,
            rules: []
          }
        });
        updateCount++;
      }, 1);

      // Evaluate while updating
      const results = [];
      for (let i = 0; i < 100; i++) {
        results.push(evaluator.evaluateBoolean('rapid-flag', {}));
        await new Promise(resolve => setTimeout(resolve, 1));
      }

      clearInterval(updateInterval);

      // Should have gotten various results without crashing
      assert.ok(results.length === 100);
      assert.ok(results.some(r => r === true));
      assert.ok(results.some(r => r === false));
    });

    it('should handle concurrent cache operations', async() => {
      const cache = new Cache();
      const promises = [];

      // Concurrent writes
      for (let i = 0; i < 100; i++) {
        promises.push(
          Promise.resolve().then(() => {
            cache.set(`concurrent-${i}`, i);
            return cache.get(`concurrent-${i}`);
          })
        );
      }

      const results = await Promise.all(promises);

      // All operations should succeed
      results.forEach((result, i) => {
        assert.strictEqual(result, i);
      });

      cache.destroy();
    });
  });

  describe('Special Characters and Encoding', () => {
    let evaluator;

    beforeEach(() => {
      evaluator = new Evaluator();
    });

    it('should handle special characters in flag keys', () => {
      const specialKeys = [
        'flag-with-dash',
        'flag.with.dots',
        'flag_with_underscore',
        'flag with spaces',
        'flag/with/slashes',
        'flag:with:colons',
        '日本語フラグ', // Japanese
        '🚀emoji-flag',
        'flag\nwith\nnewlines',
        'flag\twith\ttabs'
      ];

      const flags = {};
      specialKeys.forEach(key => {
        flags[key] = {
          type: 'boolean',
          enabled: true,
          value: true,
          rules: []
        };
      });

      evaluator.updateFlags(flags);

      specialKeys.forEach(key => {
        const result = evaluator.evaluateBoolean(key, {}, false);
        assert.strictEqual(result, true, `Failed for key: ${key}`);
      });
    });

    it('should handle special characters in context values', () => {
      evaluator.updateFlags({
        'unicode-flag': {
          type: 'boolean',
          enabled: true,
          value: false,
          rules: [
            {
              conditions: [
                {
                  attribute: 'user.name',
                  operator: 'equals',
                  values: ['用户名'],
                  combinator: 'AND'
                }
              ],
              value: true
            }
          ]
        }
      });

      const result = evaluator.evaluateBoolean('unicode-flag', {
        user: { name: '用户名' }
      });
      assert.strictEqual(result, true);
    });

    it('should handle regex special characters safely', () => {
      // Characters that have special meaning in regex
      const specialValue = '.*+?^${}()|[]\\';

      // Valid regex pattern '.*' matches any string
      const result = evaluateOperator(specialValue, 'regex', ['.*']);
      assert.strictEqual(result, true); // '.*' matches any string

      // Test with invalid regex pattern
      const result2 = evaluateOperator('test', 'regex', ['[invalid']);
      assert.strictEqual(result2, false); // Invalid regex should return false

      // Contains should work as literal string
      const result3 = evaluateOperator(specialValue, 'contains', ['.*']);
      assert.strictEqual(result3, true); // Should find literal '.*' in the string
    });
  });

  describe('Memory Management', () => {
    it('should not leak memory with event listeners', () => {
      const client = new ToggleCraftClient({
        url: 'http://test',
        sdkKey: 'tc_test_4338668fc78633ec1ba3bc1af07f5eb5'
      });

      // Add many listeners
      const handlers = [];
      for (let i = 0; i < 1000; i++) {
        const handler = () => {};
        handlers.push(handler);
        client.on('test', handler);
      }

      // Remove all listeners
      handlers.forEach(handler => {
        client.off('test', handler);
      });

      assert.strictEqual(client.listeners.test?.length || 0, 0);
      client.destroy();
    });

    it('should clean up cache periodically', () => {
      const cache = new Cache({ ttl: 50 });

      // Add expired entries
      const now = Date.now();
      for (let i = 0; i < 100; i++) {
        cache.adapter.set(`old-${i}`, {
          value: i,
          timestamp: now - 1000000, // Very old
          ttl: 50
        });
      }

      // Trigger cleanup
      cache.cleanupExpired();

      // All old entries should be gone
      for (let i = 0; i < 100; i++) {
        assert.strictEqual(cache.get(`old-${i}`), undefined);
      }

      cache.destroy();
    });
  });

  describe('Hash Distribution', () => {
    it('should distribute hashes evenly', () => {
      const buckets = new Array(10).fill(0);
      const sampleSize = 10000;

      for (let i = 0; i < sampleSize; i++) {
        const hash = hashKey(`user-${i}`);
        const bucket = Math.floor(hash / 10);
        buckets[bucket]++;
      }

      // Check distribution is reasonably even (within 20% of expected)
      const expected = sampleSize / 10;
      buckets.forEach((count, i) => {
        const deviation = Math.abs(count - expected) / expected;
        assert.ok(deviation < 0.2, `Bucket ${i} has poor distribution: ${count}`);
      });
    });

    it('should handle hash collisions gracefully', () => {
      const results = new Set();

      // Generate many hashes
      for (let i = 0; i < 1000; i++) {
        const hash = hashKey(`key-${i}`);
        assert.ok(hash >= 0 && hash < 100);
        results.add(hash);
      }

      // Should have good variety (at least 50 different values out of 100)
      assert.ok(results.size > 50);
    });
  });

  describe('SSE Edge Cases', () => {
    let client;
    let originalEventSource;

    beforeEach(() => {
      // Save original EventSource if it exists
      originalEventSource = globalThis.EventSource;

      // Mock EventSource for SSE on globalThis (not just global)
      // This is important because the polyfill sets globalThis.EventSource
      globalThis.EventSource = class MockEventSource {
        static CONNECTING = 0;
        static OPEN = 1;
        static CLOSED = 2;

        constructor() {
          this.readyState = MockEventSource.CONNECTING;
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
      };
    });

    afterEach(() => {
      if (client) {
        client.destroy();
        client = null;
      }
      // Restore original EventSource
      if (originalEventSource) {
        globalThis.EventSource = originalEventSource;
      } else {
        delete globalThis.EventSource;
      }
    });

    it('should handle EventSource not available', async() => {
      delete globalThis.EventSource;

      client = new ToggleCraftClient({
        url: 'http://test',
        sdkKey: 'tc_test_4338668fc78633ec1ba3bc1af07f5eb5'
      });

      // Error message varies by environment (browser vs Node.js)
      await assert.rejects(client.connect(), /EventSource (not available|not supported)/);
    });

    it('should handle multiple rapid connect/disconnect cycles', async() => {
      client = new ToggleCraftClient({
        url: 'http://test',
        sdkKey: 'tc_test_4338668fc78633ec1ba3bc1af07f5eb5'
      });

      // Rapid connect/disconnect
      for (let i = 0; i < 10; i++) {
        await client.connect();
        client.disconnect();
      }

      // Should not crash or leak
      assert.ok(true);
    });
  });
});
/**
 * Tests for the Cache module
 *
 * Run with: node --test tests/cache.test.js
 */

import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import { Cache } from '../src/cache.js';

describe('Cache', () => {
  describe('Memory Adapter', () => {
    let cache;

    beforeEach(() => {
      cache = new Cache({ adapter: 'memory', ttl: 1000 });
    });

    afterEach(() => {
      // Clean up cache instance to stop interval timers
      if (cache) {
        cache.destroy();
      }
    });

    it('should store and retrieve values', () => {
      cache.set('test-key', 'test-value');
      const value = cache.get('test-key');
      assert.strictEqual(value, 'test-value');
    });

    it('should return undefined for non-existent keys', () => {
      const value = cache.get('non-existent');
      assert.strictEqual(value, undefined);
    });

    it('should delete values', () => {
      cache.set('test-key', 'test-value');
      const deleted = cache.delete('test-key');
      assert.strictEqual(deleted, true);
      assert.strictEqual(cache.get('test-key'), undefined);
    });

    it('should clear all values', () => {
      cache.set('key1', 'value1');
      cache.set('key2', 'value2');
      cache.clear();
      assert.strictEqual(cache.get('key1'), undefined);
      assert.strictEqual(cache.get('key2'), undefined);
    });

    it('should check if key exists', () => {
      cache.set('test-key', 'test-value');
      assert.strictEqual(cache.has('test-key'), true);
      assert.strictEqual(cache.has('non-existent'), false);
    });

    it('should handle TTL expiration', async () => {
      cache.set('test-key', 'test-value', 100); // 100ms TTL
      assert.strictEqual(cache.get('test-key'), 'test-value');

      // Wait for expiration
      await new Promise(resolve => setTimeout(resolve, 150));
      assert.strictEqual(cache.get('test-key'), undefined);
    });

    it('should store and retrieve all flags', () => {
      const flags = {
        'flag-1': { type: 'boolean', value: true },
        'flag-2': { type: 'multivariate', defaultVariant: 'a' }
      };

      cache.setAllFlags(flags);
      const retrieved = cache.getAllFlags();

      assert.deepStrictEqual(retrieved, flags);
    });

    it('should handle complex objects', () => {
      const complexObject = {
        nested: {
          deeply: {
            value: 'test',
            array: [1, 2, 3]
          }
        }
      };

      cache.set('complex', complexObject);
      const retrieved = cache.get('complex');
      assert.deepStrictEqual(retrieved, complexObject);
    });

    it('should cleanup expired entries', async () => {
      cache.set('short-lived', 'value', 50);
      cache.set('long-lived', 'value', 5000);

      await new Promise(resolve => setTimeout(resolve, 100));

      cache.cleanupExpired();

      assert.strictEqual(cache.get('short-lived'), undefined);
      assert.strictEqual(cache.get('long-lived'), 'value');
    });

    it('should properly destroy and cleanup', () => {
      cache.set('test-key', 'test-value');
      cache.destroy();

      assert.strictEqual(cache.get('test-key'), undefined);
      assert.strictEqual(cache.cleanupInterval, null);
    });
  });

  describe('TTL Behavior', () => {
    it('should use default TTL when not specified', () => {
      const cache = new Cache({ ttl: 100 });
      cache.set('test-key', 'test-value');

      // Should exist initially
      assert.strictEqual(cache.get('test-key'), 'test-value');

      // Clean up
      cache.destroy();
    });

    it('should override TTL per item', async () => {
      const cache = new Cache({ ttl: 5000 }); // 5 second default

      cache.set('short', 'value1', 50); // 50ms override
      cache.set('long', 'value2'); // Use default

      await new Promise(resolve => setTimeout(resolve, 100));

      assert.strictEqual(cache.get('short'), undefined); // Should be expired
      assert.strictEqual(cache.get('long'), 'value2'); // Should still exist

      // Clean up
      cache.destroy();
    });
  });

  describe('Flag-specific operations', () => {
    let cache;

    beforeEach(() => {
      cache = new Cache({ adapter: 'memory' });
    });

    afterEach(() => {
      // Clean up cache instance to stop interval timers
      if (cache) {
        cache.destroy();
      }
    });

    it('should prefix flag keys correctly', () => {
      const flags = {
        'feature-1': { enabled: true },
        'feature-2': { enabled: false }
      };

      cache.setAllFlags(flags);

      // Direct access with prefix
      assert.deepStrictEqual(cache.get('flag:feature-1'), { enabled: true });
      assert.deepStrictEqual(cache.get('flag:feature-2'), { enabled: false });
    });

    it('should retrieve only flag entries with getAllFlags', () => {
      // Set some flags
      cache.set('flag:feature-1', { enabled: true });
      cache.set('flag:feature-2', { enabled: false });

      // Set some non-flag entries
      cache.set('other:data', 'value');
      cache.set('eval:cache-key', true);

      const flags = cache.getAllFlags();

      assert.deepStrictEqual(flags, {
        'feature-1': { enabled: true },
        'feature-2': { enabled: false }
      });
    });
  });
});
/**
 * Tests for utility functions
 *
 * Run with: node --test tests/utils.test.js
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  hashKey,
  getNestedProperty,
  compareSemver,
  evaluateOperator,
  createCacheKey,
  debounce
} from '../src/utils.js';

describe('Utils', () => {
  describe('hashKey', () => {
    it('should return consistent hash between 0 and 99', () => {
      const hash1 = hashKey('test-key');
      const hash2 = hashKey('test-key');

      assert.strictEqual(hash1, hash2); // Consistent
      assert.ok(hash1 >= 0 && hash1 < 100); // In range
    });

    it('should return different hashes for different keys', () => {
      const hash1 = hashKey('key1');
      const hash2 = hashKey('key2');

      assert.notStrictEqual(hash1, hash2);
    });
  });

  describe('getNestedProperty', () => {
    it('should get nested properties', () => {
      const obj = {
        user: {
          profile: {
            name: 'John'
          }
        }
      };

      assert.strictEqual(getNestedProperty(obj, 'user.profile.name'), 'John');
    });

    it('should return undefined for non-existent paths', () => {
      const obj = { user: { name: 'John' } };

      assert.strictEqual(getNestedProperty(obj, 'user.age'), undefined);
      assert.strictEqual(getNestedProperty(obj, 'account.id'), undefined);
    });

    it('should handle null/undefined objects', () => {
      assert.strictEqual(getNestedProperty(null, 'any.path'), undefined);
      assert.strictEqual(getNestedProperty(undefined, 'any.path'), undefined);
    });
  });

  describe('compareSemver', () => {
    it('should compare semantic versions correctly', () => {
      assert.strictEqual(compareSemver('1.0.0', '1.0.0'), 0);
      assert.strictEqual(compareSemver('2.0.0', '1.0.0'), 1);
      assert.strictEqual(compareSemver('1.0.0', '2.0.0'), -1);

      assert.strictEqual(compareSemver('1.2.0', '1.1.0'), 1);
      assert.strictEqual(compareSemver('1.0.2', '1.0.1'), 1);

      assert.strictEqual(compareSemver('1.0', '1.0.0'), 0); // Missing parts default to 0
    });
  });

  describe('evaluateOperator', () => {
    describe('equals operator', () => {
      it('should evaluate equals correctly', () => {
        assert.strictEqual(evaluateOperator('test', 'equals', ['test']), true);
        assert.strictEqual(evaluateOperator('test', 'equals', ['TEST']), true); // Case insensitive
        assert.strictEqual(evaluateOperator('test', 'equals', ['other']), false);
      });
    });

    describe('contains operator', () => {
      it('should evaluate contains correctly', () => {
        assert.strictEqual(evaluateOperator('hello world', 'contains', ['world']), true);
        assert.strictEqual(evaluateOperator('hello world', 'contains', ['WORLD']), true);
        assert.strictEqual(evaluateOperator('hello world', 'contains', ['xyz']), false);
      });
    });

    describe('starts_with operator', () => {
      it('should evaluate starts_with correctly', () => {
        assert.strictEqual(evaluateOperator('hello world', 'starts_with', ['hello']), true);
        assert.strictEqual(evaluateOperator('hello world', 'starts_with', ['HELLO']), true);
        assert.strictEqual(evaluateOperator('hello world', 'starts_with', ['world']), false);
      });
    });

    describe('ends_with operator', () => {
      it('should evaluate ends_with correctly', () => {
        assert.strictEqual(evaluateOperator('hello world', 'ends_with', ['world']), true);
        assert.strictEqual(evaluateOperator('hello world', 'ends_with', ['WORLD']), true);
        assert.strictEqual(evaluateOperator('hello world', 'ends_with', ['hello']), false);
      });
    });

    describe('in operator', () => {
      it('should evaluate in correctly', () => {
        assert.strictEqual(evaluateOperator('apple', 'in', ['apple', 'banana', 'orange']), true);
        assert.strictEqual(evaluateOperator('APPLE', 'in', ['apple', 'banana']), true);
        assert.strictEqual(evaluateOperator('grape', 'in', ['apple', 'banana']), false);
      });
    });

    describe('numeric operators', () => {
      it('should evaluate gt correctly', () => {
        assert.strictEqual(evaluateOperator('10', 'gt', ['5']), true);
        assert.strictEqual(evaluateOperator('5', 'gt', ['10']), false);
      });

      it('should evaluate gte correctly', () => {
        assert.strictEqual(evaluateOperator('10', 'gte', ['10']), true);
        assert.strictEqual(evaluateOperator('10', 'gte', ['5']), true);
        assert.strictEqual(evaluateOperator('5', 'gte', ['10']), false);
      });

      it('should evaluate lt correctly', () => {
        assert.strictEqual(evaluateOperator('5', 'lt', ['10']), true);
        assert.strictEqual(evaluateOperator('10', 'lt', ['5']), false);
      });

      it('should evaluate between correctly', () => {
        assert.strictEqual(evaluateOperator('5', 'between', ['1', '10']), true);
        assert.strictEqual(evaluateOperator('15', 'between', ['1', '10']), false);
      });
    });

    describe('regex operator', () => {
      it('should evaluate regex correctly', () => {
        assert.strictEqual(evaluateOperator('test@example.com', 'regex', ['^test@.*']), true);
        assert.strictEqual(evaluateOperator('user@example.com', 'regex', ['^test@.*']), false);
      });

      it('should handle invalid regex gracefully', () => {
        assert.strictEqual(evaluateOperator('test', 'regex', ['[invalid']), false);
      });
    });

    describe('semver operators', () => {
      it('should evaluate semver comparisons correctly', () => {
        assert.strictEqual(evaluateOperator('2.0.0', 'semver_gt', ['1.0.0']), true);
        assert.strictEqual(evaluateOperator('1.0.0', 'semver_gt', ['2.0.0']), false);

        assert.strictEqual(evaluateOperator('1.0.0', 'semver_eq', ['1.0.0']), true);
        assert.strictEqual(evaluateOperator('1.0.1', 'semver_eq', ['1.0.0']), false);

        assert.strictEqual(evaluateOperator('1.0.0', 'semver_lte', ['1.0.0']), true);
        assert.strictEqual(evaluateOperator('1.0.0', 'semver_lte', ['2.0.0']), true);
      });
    });

    describe('null/undefined handling', () => {
      it('should handle null/undefined values correctly', () => {
        assert.strictEqual(evaluateOperator(null, 'equals', ['test']), false);
        assert.strictEqual(evaluateOperator(undefined, 'equals', ['test']), false);
        assert.strictEqual(evaluateOperator(null, 'not_equals', ['test']), true);
        assert.strictEqual(evaluateOperator(undefined, 'not_in', ['test']), true);
      });
    });
  });

  describe('createCacheKey', () => {
    it('should create cache keys with user ID', () => {
      const key = createCacheKey('feature-flag', {
        user: { id: 'user-123' }
      });

      assert.strictEqual(key, 'feature-flag:user-123');
    });

    it('should fall back to email if no ID', () => {
      const key = createCacheKey('feature-flag', {
        user: { email: 'user@example.com' }
      });

      assert.strictEqual(key, 'feature-flag:user@example.com');
    });

    it('should use anonymous for no user context', () => {
      const key = createCacheKey('feature-flag', {});

      assert.strictEqual(key, 'feature-flag:anonymous');
    });
  });

  describe('debounce', () => {
    it('should debounce function calls', async () => {
      let callCount = 0;
      const fn = () => callCount++;
      const debounced = debounce(fn, 50);

      // Call multiple times quickly
      debounced();
      debounced();
      debounced();

      // Should not have been called yet
      assert.strictEqual(callCount, 0);

      // Wait for debounce period
      await new Promise(resolve => setTimeout(resolve, 100));

      // Should have been called only once
      assert.strictEqual(callCount, 1);
    });

    it('should reset timer on subsequent calls', async () => {
      let callCount = 0;
      const fn = () => callCount++;
      const debounced = debounce(fn, 50);

      debounced();
      await new Promise(resolve => setTimeout(resolve, 30));

      // Call again before timeout
      debounced();
      await new Promise(resolve => setTimeout(resolve, 30));

      // Still shouldn't have been called
      assert.strictEqual(callCount, 0);

      await new Promise(resolve => setTimeout(resolve, 30));

      // Now should have been called once
      assert.strictEqual(callCount, 1);
    });
  });
});
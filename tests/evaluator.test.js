/**
 * Tests for the Evaluator module
 *
 * Run with: node --test tests/evaluator.test.js
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { Evaluator } from '../src/evaluator.js';

describe('Evaluator', () => {
  describe('Boolean Flag Evaluation', () => {
    it('should return default value when flag does not exist', () => {
      const evaluator = new Evaluator();
      const result = evaluator.evaluateBoolean('non-existent', {}, false);
      assert.strictEqual(result, false);
    });

    it('should return false when flag is disabled', () => {
      const evaluator = new Evaluator();
      evaluator.updateFlags({
        'test-flag': {
          type: 'boolean',
          enabled: false,
          value: true,
          rules: []
        }
      });

      const result = evaluator.evaluateBoolean('test-flag', {}, false);
      assert.strictEqual(result, false);
    });

    it('should return flag value when enabled with no rules', () => {
      const evaluator = new Evaluator();
      evaluator.updateFlags({
        'test-flag': {
          type: 'boolean',
          enabled: true,
          value: true,
          rules: []
        }
      });

      const result = evaluator.evaluateBoolean('test-flag', {}, false);
      assert.strictEqual(result, true);
    });

    it('should evaluate rules and return rule value when matched', () => {
      const evaluator = new Evaluator();
      evaluator.updateFlags({
        'test-flag': {
          type: 'boolean',
          enabled: true,
          value: false,
          rules: [
            {
              conditions: [
                {
                  attribute: 'user.email',
                  operator: 'equals',
                  values: ['test@example.com'],
                  combinator: 'AND'
                }
              ],
              value: true
            }
          ]
        }
      });

      const context = {
        user: {
          email: 'test@example.com'
        }
      };

      const result = evaluator.evaluateBoolean('test-flag', context, false);
      assert.strictEqual(result, true);
    });

    it('should return default flag value when no rules match', () => {
      const evaluator = new Evaluator();
      evaluator.updateFlags({
        'test-flag': {
          type: 'boolean',
          enabled: true,
          value: false,
          rules: [
            {
              conditions: [
                {
                  attribute: 'user.email',
                  operator: 'equals',
                  values: ['other@example.com'],
                  combinator: 'AND'
                }
              ],
              value: true
            }
          ]
        }
      });

      const context = {
        user: {
          email: 'test@example.com'
        }
      };

      const result = evaluator.evaluateBoolean('test-flag', context, false);
      assert.strictEqual(result, false);
    });
  });

  describe('Multivariate Flag Evaluation', () => {
    it('should return default variant when flag does not exist', () => {
      const evaluator = new Evaluator();
      const result = evaluator.evaluateMultivariate('non-existent', {}, 'default');
      assert.strictEqual(result, 'default');
    });

    it('should return default variant when flag is disabled', () => {
      const evaluator = new Evaluator();
      evaluator.updateFlags({
        'test-flag': {
          type: 'multivariate',
          enabled: false,
          defaultVariant: 'variant-a',
          variants: [
            { key: 'variant-a', name: 'Variant A' },
            { key: 'variant-b', name: 'Variant B' }
          ],
          rules: [],
          weights: {}
        }
      });

      const result = evaluator.evaluateMultivariate('test-flag', {}, 'default');
      assert.strictEqual(result, 'default');
    });

    it('should return rule variant when conditions match', () => {
      const evaluator = new Evaluator();
      evaluator.updateFlags({
        'test-flag': {
          type: 'multivariate',
          enabled: true,
          defaultVariant: 'variant-a',
          variants: [
            { key: 'variant-a', name: 'Variant A' },
            { key: 'variant-b', name: 'Variant B' }
          ],
          rules: [
            {
              conditions: [
                {
                  attribute: 'user.plan',
                  operator: 'equals',
                  values: ['premium'],
                  combinator: 'AND'
                }
              ],
              variant: 'variant-b'
            }
          ],
          weights: {}
        }
      });

      const context = {
        user: {
          plan: 'premium'
        }
      };

      const result = evaluator.evaluateMultivariate('test-flag', context, 'default');
      assert.strictEqual(result, 'variant-b');
    });

    it('should use weighted distribution when no rules match', () => {
      const evaluator = new Evaluator();
      evaluator.updateFlags({
        'test-flag': {
          type: 'multivariate',
          enabled: true,
          defaultVariant: 'variant-a',
          variants: [
            { key: 'variant-a', name: 'Variant A' },
            { key: 'variant-b', name: 'Variant B' }
          ],
          rules: [],
          weights: {
            'variant-a': 100,
            'variant-b': 0
          }
        }
      });

      const context = {
        user: {
          id: 'user-123'
        }
      };

      // With 100% weight for variant-a, it should always return variant-a
      const result = evaluator.evaluateMultivariate('test-flag', context, 'default');
      assert.strictEqual(result, 'variant-a');
    });
  });

  describe('Percentage Flag Evaluation', () => {
    it('should return default value when flag does not exist', () => {
      const evaluator = new Evaluator();
      const result = evaluator.evaluatePercentage('non-existent', {}, false);
      assert.strictEqual(result, false);
    });

    it('should return false when flag is disabled', () => {
      const evaluator = new Evaluator();
      evaluator.updateFlags({
        'test-flag': {
          type: 'percentage',
          enabled: false,
          percentage: 100,
          rollout_stages: [],
          rules: []
        }
      });

      const result = evaluator.evaluatePercentage('test-flag', {}, false);
      assert.strictEqual(result, false);
    });

    it('should return false when percentage is 0', () => {
      const evaluator = new Evaluator();
      evaluator.updateFlags({
        'test-flag': {
          type: 'percentage',
          enabled: true,
          percentage: 0,
          rollout_stages: [],
          rules: []
        }
      });

      const result = evaluator.evaluatePercentage('test-flag', {}, false);
      assert.strictEqual(result, false);
    });

    it('should return true when percentage is 100', () => {
      const evaluator = new Evaluator();
      evaluator.updateFlags({
        'test-flag': {
          type: 'percentage',
          enabled: true,
          percentage: 100,
          rollout_stages: [],
          rules: []
        }
      });

      const result = evaluator.evaluatePercentage('test-flag', {}, false);
      assert.strictEqual(result, true);
    });

    it('should evaluate rules first before percentage', () => {
      const evaluator = new Evaluator();
      evaluator.updateFlags({
        'test-flag': {
          type: 'percentage',
          enabled: true,
          percentage: 0,
          rollout_stages: [],
          rules: [
            {
              conditions: [
                {
                  attribute: 'user.beta',
                  operator: 'equals',
                  values: ['true'],
                  combinator: 'AND'
                }
              ],
              enabled: true
            }
          ]
        }
      });

      const context = {
        user: {
          beta: 'true'
        }
      };

      const result = evaluator.evaluatePercentage('test-flag', context, false);
      assert.strictEqual(result, true);
    });

    it('should use consistent hashing for percentage evaluation', () => {
      const evaluator = new Evaluator();
      evaluator.updateFlags({
        'test-flag': {
          type: 'percentage',
          enabled: true,
          percentage: 50,
          rollout_stages: [],
          rules: []
        }
      });

      const context = {
        user: {
          id: 'user-123'
        }
      };

      // Same user should always get same result
      const result1 = evaluator.evaluatePercentage('test-flag', context, false);
      const result2 = evaluator.evaluatePercentage('test-flag', context, false);
      assert.strictEqual(result1, result2);
    });

    it('should use rollout stage percentage when available', () => {
      const evaluator = new Evaluator();
      const now = Date.now();

      evaluator.updateFlags({
        'staged-flag': {
          type: 'percentage',
          enabled: true,
          percentage: 25,  // Base percentage
          rollout_stages: [
            {
              percentage: 75,  // Active stage percentage
              start_at: new Date(now - 60000).toISOString(),
              end_at: null
            }
          ],
          rules: []
        }
      });

      // Should use 75% from active stage, not 25% from base
      const context = { user: { id: 'test-user-50' } };  // Hash should be ~50
      const result = evaluator.evaluatePercentage('staged-flag', context);

      // With 75%, hash of 50 should return true
      // With 25%, hash of 50 should return false
      assert.strictEqual(result, true);
    });
  });

  describe('Rule Evaluation', () => {
    it('should handle AND combinator correctly', () => {
      const evaluator = new Evaluator();
      evaluator.updateFlags({
        'test-flag': {
          type: 'boolean',
          enabled: true,
          value: false,
          rules: [
            {
              conditions: [
                {
                  attribute: 'user.plan',
                  operator: 'equals',
                  values: ['premium'],
                  combinator: 'AND'
                },
                {
                  attribute: 'user.region',
                  operator: 'equals',
                  values: ['us'],
                  combinator: 'AND'
                }
              ],
              value: true
            }
          ]
        }
      });

      // Both conditions true - should match
      let context = {
        user: {
          plan: 'premium',
          region: 'us'
        }
      };
      assert.strictEqual(evaluator.evaluateBoolean('test-flag', context, false), true);

      // One condition false - should not match
      context = {
        user: {
          plan: 'premium',
          region: 'eu'
        }
      };
      assert.strictEqual(evaluator.evaluateBoolean('test-flag', context, false), false);
    });

    it('should handle OR combinator correctly', () => {
      const evaluator = new Evaluator();
      evaluator.updateFlags({
        'test-flag': {
          type: 'boolean',
          enabled: true,
          value: false,
          rules: [
            {
              conditions: [
                {
                  attribute: 'user.plan',
                  operator: 'equals',
                  values: ['premium'],
                  combinator: 'OR'
                },
                {
                  attribute: 'user.region',
                  operator: 'equals',
                  values: ['us'],
                  combinator: 'OR'
                }
              ],
              value: true
            }
          ]
        }
      });

      // One condition true - should match
      let context = {
        user: {
          plan: 'basic',
          region: 'us'
        }
      };
      assert.strictEqual(evaluator.evaluateBoolean('test-flag', context, false), true);

      // Both conditions false - should not match
      context = {
        user: {
          plan: 'basic',
          region: 'eu'
        }
      };
      assert.strictEqual(evaluator.evaluateBoolean('test-flag', context, false), false);
    });
  });

  describe('Utility Methods', () => {
    it('should check if flag exists', () => {
      const evaluator = new Evaluator();
      evaluator.updateFlags({
        'existing-flag': {
          type: 'boolean',
          enabled: true,
          value: true,
          rules: []
        }
      });

      assert.strictEqual(evaluator.hasFlag('existing-flag'), true);
      assert.strictEqual(evaluator.hasFlag('non-existent'), false);
    });

    it('should get all flag keys', () => {
      const evaluator = new Evaluator();
      evaluator.updateFlags({
        'flag-1': { type: 'boolean', enabled: true, value: true, rules: [] },
        'flag-2': { type: 'boolean', enabled: true, value: false, rules: [] }
      });

      const keys = evaluator.getFlagKeys();
      assert.deepStrictEqual(keys.sort(), ['flag-1', 'flag-2']);
    });

    it('should get flag metadata', () => {
      const evaluator = new Evaluator();
      evaluator.updateFlags({
        'test-flag': {
          type: 'multivariate',
          enabled: true,
          defaultVariant: 'variant-a',
          variants: [
            { key: 'variant-a', name: 'Variant A' },
            { key: 'variant-b', name: 'Variant B' }
          ],
          rules: [],
          weights: {}
        }
      });

      const metadata = evaluator.getFlagMetadata('test-flag');
      assert.strictEqual(metadata.type, 'multivariate');
      assert.strictEqual(metadata.enabled, true);
      assert.strictEqual(metadata.defaultVariant, 'variant-a');
      assert.strictEqual(metadata.variants.length, 2);
    });

    it('should return null for non-existent flag metadata', () => {
      const evaluator = new Evaluator();
      const metadata = evaluator.getFlagMetadata('non-existent');
      assert.strictEqual(metadata, null);
    });
  });
});
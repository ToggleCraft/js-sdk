/**
 * Tests for rollout stage functionality
 * Run with: node --test tests/rollout-stages.test.js
 */

import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import { Evaluator } from '../src/evaluator.js';
import { ToggleCraftClient } from '../src/client.js';

describe('Rollout Stage Evaluation', () => {
  let evaluator;

  beforeEach(() => {
    evaluator = new Evaluator();
  });

  describe('getCurrentPercentageForFlag', () => {
    it('should return base percentage when no rollout stages', () => {
      const flag = {
        type: 'percentage',
        enabled: true,
        percentage: 50,
        rollout_stages: [],
        rules: []
      };

      const result = evaluator.getCurrentPercentageForFlag(flag);
      assert.strictEqual(result, 50);
    });

    it('should return base percentage when rollout_stages is empty array', () => {
      const flag = {
        type: 'percentage',
        enabled: true,
        percentage: 30,
        rollout_stages: [],
        rules: []
      };

      const result = evaluator.getCurrentPercentageForFlag(flag);
      assert.strictEqual(result, 30);
    });

    it('should return active stage percentage', () => {
      const now = new Date();
      const flag = {
        type: 'percentage',
        enabled: true,
        percentage: 10,
        rollout_stages: [
          {
            percentage: 25,
            start_at: new Date(now.getTime() - 60000).toISOString(), // 1 min ago
            end_at: null
          }
        ],
        rules: []
      };

      const result = evaluator.getCurrentPercentageForFlag(flag);
      assert.strictEqual(result, 25);
    });

    it('should return base percentage when stage is in future', () => {
      const now = new Date();
      const flag = {
        type: 'percentage',
        enabled: true,
        percentage: 10,
        rollout_stages: [
          {
            percentage: 50,
            start_at: new Date(now.getTime() + 60000).toISOString(), // 1 min future
            end_at: null
          }
        ],
        rules: []
      };

      const result = evaluator.getCurrentPercentageForFlag(flag);
      assert.strictEqual(result, 10);
    });

    it('should return base percentage when stage has ended', () => {
      const now = new Date();
      const flag = {
        type: 'percentage',
        enabled: true,
        percentage: 10,
        rollout_stages: [
          {
            percentage: 50,
            start_at: new Date(now.getTime() - 120000).toISOString(), // 2 min ago
            end_at: new Date(now.getTime() - 60000).toISOString()    // 1 min ago
          }
        ],
        rules: []
      };

      const result = evaluator.getCurrentPercentageForFlag(flag);
      assert.strictEqual(result, 10);
    });

    it('should return most recent active stage when multiple stages active', () => {
      const now = new Date();
      const flag = {
        type: 'percentage',
        enabled: true,
        percentage: 10,
        rollout_stages: [
          {
            percentage: 25,
            start_at: new Date(now.getTime() - 120000).toISOString(), // 2 min ago
            end_at: null
          },
          {
            percentage: 50,
            start_at: new Date(now.getTime() - 60000).toISOString(), // 1 min ago
            end_at: null
          }
        ],
        rules: []
      };

      const result = evaluator.getCurrentPercentageForFlag(flag);
      assert.strictEqual(result, 50); // Most recent
    });

    it('should handle multiple stages with correct timing', () => {
      const now = new Date();
      const flag = {
        type: 'percentage',
        enabled: true,
        percentage: 5,
        rollout_stages: [
          {
            percentage: 10,
            start_at: new Date(now.getTime() - 3 * 86400000).toISOString(), // 3 days ago
            end_at: new Date(now.getTime() - 2 * 86400000).toISOString()    // 2 days ago
          },
          {
            percentage: 25,
            start_at: new Date(now.getTime() - 86400000).toISOString(), // 1 day ago
            end_at: null
          },
          {
            percentage: 50,
            start_at: new Date(now.getTime() + 86400000).toISOString(), // 1 day future
            end_at: null
          }
        ],
        rules: []
      };

      const result = evaluator.getCurrentPercentageForFlag(flag);
      assert.strictEqual(result, 25); // Currently active stage
    });
  });

  describe('evaluatePercentage with rollout stages', () => {
    it('should use stage percentage for evaluation', () => {
      const now = new Date();
      evaluator.updateFlags({
        'staged-flag': {
          type: 'percentage',
          enabled: true,
          percentage: 0,  // Base is 0
          rollout_stages: [
            {
              percentage: 100,  // Stage is 100
              start_at: new Date(now.getTime() - 60000).toISOString(),
              end_at: null
            }
          ],
          rules: []
        }
      });

      const result = evaluator.evaluatePercentage('staged-flag', { user: { id: 'test' } });
      assert.strictEqual(result, true); // Should use 100% from stage, not 0% from base
    });

    it('should transition between stages correctly', () => {
      evaluator.updateFlags({
        'transition-flag': {
          type: 'percentage',
          enabled: true,
          percentage: 10,
          rollout_stages: [],
          rules: []
        }
      });

      // Initially at base 10%
      let percentage = evaluator.getCurrentPercentageForFlag(evaluator.flags['transition-flag']);
      assert.strictEqual(percentage, 10);

      // Simulate stage becoming active
      const now = new Date();
      evaluator.updateFlags({
        'transition-flag': {
          type: 'percentage',
          enabled: true,
          percentage: 10,
          rollout_stages: [
            {
              percentage: 50,
              start_at: now.toISOString(),
              end_at: null
            }
          ],
          rules: []
        }
      });

      percentage = evaluator.getCurrentPercentageForFlag(evaluator.flags['transition-flag']);
      assert.strictEqual(percentage, 50);
    });
  });
});

describe('Rollout Stage Polling', () => {
  let client;

  beforeEach(() => {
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
    }
    delete globalThis.EventSource;
  });

  it('should detect rollout stage changes', async() => {
    client = new ToggleCraftClient({
      _url: 'http://test',
      sdkKey: 'tc_test_4338668fc78633ec1ba3bc1af07f5eb5',
      rolloutStageCheckInterval: 100 // Fast polling for test
    });

    await client.connect();

    // Set initial flags
    const now = Date.now();
    client.handleFlagsUpdate({
      flags: {
        'test-flag': {
          type: 'percentage',
          enabled: true,
          percentage: 10,
          rollout_stages: [
            {
              percentage: 50,
              start_at: new Date(now + 150).toISOString(), // Will activate during test
              end_at: null
            }
          ],
          rules: []
        }
      }
    });

    // Wait for initial tracking
    await new Promise(resolve => setTimeout(resolve, 50));

    let changeDetected = false;
    let changedData = null;

    client.on('rolloutStageChanged', (data) => {
      changeDetected = true;
      changedData = data;
    });

    // Wait for stage to activate and polling to detect it
    await new Promise(resolve => setTimeout(resolve, 300));

    assert.strictEqual(changeDetected, true, 'Should detect rollout stage change');
    assert.ok(changedData, 'Should have change data');
    assert.strictEqual(changedData.flags.length, 1, 'Should have 1 changed flag');
    assert.strictEqual(changedData.flags[0].key, 'test-flag');
    assert.strictEqual(changedData.flags[0].oldPercentage, 10);
    assert.strictEqual(changedData.flags[0].newPercentage, 50);
  });

  it('should not poll when disabled', async() => {
    client = new ToggleCraftClient({
      _url: 'http://test',
      sdkKey: 'tc_test_4338668fc78633ec1ba3bc1af07f5eb5',
      enableRolloutStagePolling: false
    });

    await client.connect();

    assert.strictEqual(client.rolloutStageCheckInterval, null);
  });

  it('should stop polling on disconnect', async() => {
    client = new ToggleCraftClient({
      _url: 'http://test',
      sdkKey: 'tc_test_4338668fc78633ec1ba3bc1af07f5eb5',
      rolloutStageCheckInterval: 100
    });

    await client.connect();

    // Trigger ready event to start polling
    client.handleFlagsUpdate({
      flags: {
        'test-flag': {
          type: 'percentage',
          enabled: true,
          percentage: 10,
          rollout_stages: [],
          rules: []
        }
      }
    });

    // Wait for polling to start
    await new Promise(resolve => setTimeout(resolve, 50));

    // Should have interval after connect and flags update
    assert.ok(client.rolloutStageCheckInterval);

    client.disconnect();

    // Should clear interval after disconnect
    assert.strictEqual(client.rolloutStageCheckInterval, null);
  });
});

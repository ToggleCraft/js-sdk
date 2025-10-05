/**
 * Flag evaluation engine for ToggleCraft JavaScript SDK
 */

import { getNestedProperty, evaluateOperator, hashKey } from './utils.js';

/**
 * Evaluates feature flags based on rules and context
 */
export class Evaluator {
  constructor() {
    this.flags = {};
  }

  /**
   * Update the flags data
   * @param {Object} flags - The flags payload
   */
  updateFlags(flags) {
    this.flags = flags || {};
  }

  /**
   * Evaluate a boolean flag
   * @param {string} flagKey - The flag key
   * @param {Object} context - The evaluation context
   * @param {boolean} defaultValue - Default value if flag not found
   * @returns {boolean}
   */
  evaluateBoolean(flagKey, context = {}, defaultValue = false) {
    const flag = this.flags[flagKey];

    // Flag doesn't exist
    if (!flag) {
      return defaultValue;
    }

    // Flag is not a boolean type
    if (flag.type !== 'boolean') {
      console.warn(`Flag ${flagKey} is not a boolean flag`);
      return defaultValue;
    }

    // Flag is disabled
    if (!flag.enabled) {
      return false;
    }

    // Evaluate targeting rules
    if (flag.rules && flag.rules.length > 0) {
      for (const rule of flag.rules) {
        if (this.evaluateRule(rule, context)) {
          return rule.value !== undefined ? rule.value : flag.value;
        }
      }
    }

    // Return default flag value
    return flag.value !== undefined ? flag.value : defaultValue;
  }

  /**
   * Evaluate a multivariate flag
   * @param {string} flagKey - The flag key
   * @param {Object} context - The evaluation context
   * @param {string} defaultVariant - Default variant if flag not found
   * @returns {string|null}
   */
  evaluateMultivariate(flagKey, context = {}, defaultVariant = null) {
    const flag = this.flags[flagKey];

    // Flag doesn't exist
    if (!flag) {
      return defaultVariant;
    }

    // Flag is not a multivariate type
    if (flag.type !== 'multivariate') {
      console.warn(`Flag ${flagKey} is not a multivariate flag`);
      return defaultVariant;
    }

    // Flag is disabled
    if (!flag.enabled) {
      return defaultVariant;
    }

    // Evaluate targeting rules
    if (flag.rules && flag.rules.length > 0) {
      for (const rule of flag.rules) {
        if (this.evaluateRule(rule, context)) {
          return rule.variant || flag.defaultVariant || defaultVariant;
        }
      }
    }

    // Use weighted distribution if weights are defined
    if (flag.weights && Object.keys(flag.weights).length > 0) {
      const variant = this.selectVariantByWeight(flagKey, flag.weights, context);
      if (variant) {
        return variant;
      }
    }

    // Return default variant
    return flag.defaultVariant || defaultVariant;
  }

  /**
   * Evaluate a percentage rollout flag
   * @param {string} flagKey - The flag key
   * @param {Object} context - The evaluation context
   * @param {boolean} defaultValue - Default value if flag not found
   * @returns {boolean}
   */
  evaluatePercentage(flagKey, context = {}, defaultValue = false) {
    const flag = this.flags[flagKey];

    // Flag doesn't exist
    if (!flag) {
      return defaultValue;
    }

    // Flag is not a percentage type
    if (flag.type !== 'percentage') {
      console.warn(`Flag ${flagKey} is not a percentage flag`);
      return defaultValue;
    }

    // Flag is disabled
    if (!flag.enabled) {
      return false;
    }

    // Evaluate targeting rules first
    if (flag.rules && flag.rules.length > 0) {
      for (const rule of flag.rules) {
        if (this.evaluateRule(rule, context)) {
          return rule.enabled !== undefined ? rule.enabled : true;
        }
      }
    }

    // Get current percentage (considering rollout stages)
    const percentage = this.getCurrentPercentageForFlag(flag);

    // Check percentage boundaries
    if (percentage <= 0) {
      return false;
    }
    if (percentage >= 100) {
      return true;
    }

    // Use consistent hashing based on user ID or a random value
    const userId = context?.user?.id || context?.user?.email || Math.random().toString();
    const hashValue = hashKey(`${flagKey}:${userId}`);

    return hashValue < percentage;
  }

  /**
   * Calculate the current percentage for a flag based on rollout stages
   * @param {Object} flag - The percentage flag object
   * @returns {number} The current percentage to use
   * @private
   */
  getCurrentPercentageForFlag(flag) {
    // If no rollout stages, use base percentage
    if (!flag.rollout_stages || flag.rollout_stages.length === 0) {
      return flag.percentage;
    }

    const now = Date.now();
    let activeStage = null;
    let latestStartTime = 0;

    // Find the most recent active stage
    for (const stage of flag.rollout_stages) {
      const startAt = new Date(stage.start_at).getTime();
      const endAt = stage.end_at ? new Date(stage.end_at).getTime() : null;

      // Check if stage is currently active
      const isActive = startAt <= now && (endAt === null || endAt > now);

      if (isActive && startAt > latestStartTime) {
        activeStage = stage;
        latestStartTime = startAt;
      }
    }

    // Return active stage percentage, or fall back to base percentage
    return activeStage ? activeStage.percentage : flag.percentage;
  }

  /**
   * Get the current percentage value of a flag
   * @param {string} flagKey - The flag key
   * @returns {number|null}
   */
  getPercentage(flagKey) {
    const flag = this.flags[flagKey];

    if (!flag || flag.type !== 'percentage') {
      return null;
    }

    return this.getCurrentPercentageForFlag(flag);
  }

  /**
   * Evaluate a single rule
   * @private
   * @param {Object} rule - The rule to evaluate
   * @param {Object} context - The evaluation context
   * @returns {boolean}
   */
  evaluateRule(rule, context) {
    if (!rule.conditions || rule.conditions.length === 0) {
      return false;
    }

    let previousResult = null;
    let previousCombinator = null;

    for (const condition of rule.conditions) {
      const conditionResult = this.evaluateCondition(condition, context);

      if (previousResult === null) {
        previousResult = conditionResult;
      } else {
        // Apply combinator logic
        if (previousCombinator === 'OR') {
          previousResult = previousResult || conditionResult;
        } else {
          // Default to AND
          previousResult = previousResult && conditionResult;
        }
      }

      previousCombinator = condition.combinator || 'AND';

      // Early exit for AND conditions
      if (!previousResult && previousCombinator === 'AND') {
        return false;
      }

      // Early exit for OR conditions
      if (previousResult && previousCombinator === 'OR') {
        return true;
      }
    }

    return previousResult || false;
  }

  /**
   * Evaluate a single condition
   * @private
   * @param {Object} condition - The condition to evaluate
   * @param {Object} context - The evaluation context
   * @returns {boolean}
   */
  evaluateCondition(condition, context) {
    const attributeValue = getNestedProperty(context, condition.attribute);
    return evaluateOperator(attributeValue, condition.operator, condition.values || []);
  }

  /**
   * Select a variant based on weights using consistent hashing
   * @private
   * @param {string} flagKey - The flag key
   * @param {Object} weights - Variant weights
   * @param {Object} context - The evaluation context
   * @returns {string|null}
   */
  selectVariantByWeight(flagKey, weights, context) {
    // Calculate total weight
    let totalWeight = 0;
    const variants = [];

    for (const [variant, weight] of Object.entries(weights)) {
      totalWeight += weight;
      variants.push({ variant, weight });
    }

    if (totalWeight === 0) {
      return null;
    }

    // Use consistent hashing
    const userId = context?.user?.id || context?.user?.email || Math.random().toString();
    const hash = hashKey(`${flagKey}:${userId}`);
    const scaledHash = (hash / 100) * totalWeight;

    // Select variant based on hash
    let accumulator = 0;
    for (const { variant, weight } of variants) {
      accumulator += weight;
      if (scaledHash < accumulator) {
        return variant;
      }
    }

    // Fallback to last variant
    return variants[variants.length - 1]?.variant || null;
  }

  /**
   * Check if a flag exists
   * @param {string} flagKey - The flag key
   * @returns {boolean}
   */
  hasFlag(flagKey) {
    return flagKey in this.flags;
  }

  /**
   * Get all flag keys
   * @returns {string[]}
   */
  getFlagKeys() {
    return Object.keys(this.flags);
  }

  /**
   * Get flag metadata
   * @param {string} flagKey - The flag key
   * @returns {Object|null}
   */
  getFlagMetadata(flagKey) {
    const flag = this.flags[flagKey];
    if (!flag) {
      return null;
    }

    return {
      type: flag.type,
      enabled: flag.enabled,
      ...(flag.type === 'multivariate' && {
        variants: flag.variants,
        defaultVariant: flag.defaultVariant
      }),
      ...(flag.type === 'percentage' && {
        percentage: flag.percentage
      })
    };
  }

  /**
   * Evaluate any flag type
   * @param {string} flagKey - The flag key
   * @param {Object} context - The evaluation context
   * @param {*} defaultValue - Default value
   * @returns {*}
   */
  evaluate(flagKey, context = {}, defaultValue = false) {
    const flag = this.flags[flagKey];
    if (!flag) {
      return defaultValue;
    }

    switch (flag.type) {
    case 'boolean':
      return this.evaluateBoolean(flagKey, context, defaultValue);
    case 'multivariate':
      return this.evaluateMultivariate(flagKey, context, defaultValue);
    case 'percentage':
      return this.evaluatePercentage(flagKey, context, defaultValue);
    default:
      console.warn(`Unknown flag type: ${flag.type}`);
      return defaultValue;
    }
  }
}

export default Evaluator;
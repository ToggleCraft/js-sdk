/**
 * Evaluates feature flags based on rules and context
 */
export class Evaluator {
    flags: {};
    /**
     * Update the flags data
     * @param {Object} flags - The flags payload
     */
    updateFlags(flags: Object): void;
    /**
     * Evaluate a boolean flag
     * @param {string} flagKey - The flag key
     * @param {Object} context - The evaluation context
     * @param {boolean} defaultValue - Default value if flag not found
     * @returns {boolean}
     */
    evaluateBoolean(flagKey: string, context?: Object, defaultValue?: boolean): boolean;
    /**
     * Evaluate a multivariate flag
     * @param {string} flagKey - The flag key
     * @param {Object} context - The evaluation context
     * @param {string} defaultVariant - Default variant if flag not found
     * @returns {string|null}
     */
    evaluateMultivariate(flagKey: string, context?: Object, defaultVariant?: string): string | null;
    /**
     * Evaluate a percentage rollout flag
     * @param {string} flagKey - The flag key
     * @param {Object} context - The evaluation context
     * @param {boolean} defaultValue - Default value if flag not found
     * @returns {boolean}
     */
    evaluatePercentage(flagKey: string, context?: Object, defaultValue?: boolean): boolean;
    /**
     * Calculate the current percentage for a flag based on rollout stages
     * @param {Object} flag - The percentage flag object
     * @returns {number} The current percentage to use
     * @private
     */
    private getCurrentPercentageForFlag;
    /**
     * Get the current percentage value of a flag
     * @param {string} flagKey - The flag key
     * @returns {number|null}
     */
    getPercentage(flagKey: string): number | null;
    /**
     * Evaluate a single rule
     * @private
     * @param {Object} rule - The rule to evaluate
     * @param {Object} context - The evaluation context
     * @returns {boolean}
     */
    private evaluateRule;
    /**
     * Evaluate a single condition
     * @private
     * @param {Object} condition - The condition to evaluate
     * @param {Object} context - The evaluation context
     * @returns {boolean}
     */
    private evaluateCondition;
    /**
     * Select a variant based on weights using consistent hashing
     * @private
     * @param {string} flagKey - The flag key
     * @param {Object} weights - Variant weights
     * @param {Object} context - The evaluation context
     * @returns {string|null}
     */
    private selectVariantByWeight;
    /**
     * Check if a flag exists
     * @param {string} flagKey - The flag key
     * @returns {boolean}
     */
    hasFlag(flagKey: string): boolean;
    /**
     * Get all flag keys
     * @returns {string[]}
     */
    getFlagKeys(): string[];
    /**
     * Get flag metadata
     * @param {string} flagKey - The flag key
     * @returns {Object|null}
     */
    getFlagMetadata(flagKey: string): Object | null;
    /**
     * Evaluate any flag type
     * @param {string} flagKey - The flag key
     * @param {Object} context - The evaluation context
     * @param {*} defaultValue - Default value
     * @returns {*}
     */
    evaluate(flagKey: string, context?: Object, defaultValue?: any): any;
}
export default Evaluator;

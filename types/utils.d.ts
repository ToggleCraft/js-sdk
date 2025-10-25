/**
 * Utility functions for ToggleCraft JavaScript SDK
 */
/**
 * Simple hash function for consistent percentage rollout
 * @param {string} key - The key to hash
 * @returns {number} A number between 0 and 100
 */
export function hashKey(key: string): number;
/**
 * Deep get a nested property from an object using dot notation
 * @param {object} obj - The object to query
 * @param {string} path - The path to the property (e.g., "user.email")
 * @returns {*} The value at the path or undefined
 */
export function getNestedProperty(obj: object, path: string): any;
/**
 * Compare semantic versions
 * @param {string} version1
 * @param {string} version2
 * @returns {number} -1 if version1 < version2, 0 if equal, 1 if version1 > version2
 */
export function compareSemver(version1: string, version2: string): number;
/**
 * Evaluate a condition operator
 * @param {*} attributeValue - The actual value from context
 * @param {string} operator - The operator to use
 * @param {Array} conditionValues - The values to compare against
 * @returns {boolean} Whether the condition passes
 */
export function evaluateOperator(attributeValue: any, operator: string, conditionValues: any[]): boolean;
/**
 * Create a unique key for caching based on flag and context
 * @param {string} flagKey
 * @param {object} context
 * @returns {string}
 */
export function createCacheKey(flagKey: string, context: object): string;
/**
 * Debounce function to limit execution frequency
 * @param {Function} func
 * @param {number} wait
 * @returns {Function}
 */
export function debounce(func: Function, wait: number): Function;
/**
 * Generate random jitter delay to prevent thundering herd
 * When many clients receive a version update simultaneously, jitter ensures
 * they don't all fetch the new version at exactly the same time, reducing
 * server load spikes.
 *
 * @param {number} [maxJitter=1500] - Maximum jitter in milliseconds
 * @returns {number} Random delay between 0 and maxJitter
 */
export function generateJitter(maxJitter?: number): number;

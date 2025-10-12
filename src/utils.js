/**
 * Utility functions for ToggleCraft JavaScript SDK
 */

/**
 * Simple hash function for consistent percentage rollout
 * @param {string} key - The key to hash
 * @returns {number} A number between 0 and 100
 */
export function hashKey(key) {
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    const char = key.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return Math.abs(hash) % 100;
}

/**
 * Deep get a nested property from an object using dot notation
 * @param {object} obj - The object to query
 * @param {string} path - The path to the property (e.g., "user.email")
 * @returns {*} The value at the path or undefined
 */
export function getNestedProperty(obj, path) {
  if (!obj || !path) {
    return undefined;
  }

  const keys = path.split('.');
  let current = obj;

  for (const key of keys) {
    if (current === null || current === undefined) {
      return undefined;
    }
    current = current[key];
  }

  return current;
}

/**
 * Compare semantic versions
 * @param {string} version1
 * @param {string} version2
 * @returns {number} -1 if version1 < version2, 0 if equal, 1 if version1 > version2
 */
export function compareSemver(version1, version2) {
  const parts1 = version1.split('.').map(Number);
  const parts2 = version2.split('.').map(Number);

  for (let i = 0; i < 3; i++) {
    const part1 = parts1[i] || 0;
    const part2 = parts2[i] || 0;

    if (part1 > part2) {
      return 1;
    }
    if (part1 < part2) {
      return -1;
    }
  }

  return 0;
}

/**
 * Evaluate a condition operator
 * @param {*} attributeValue - The actual value from context
 * @param {string} operator - The operator to use
 * @param {Array} conditionValues - The values to compare against
 * @returns {boolean} Whether the condition passes
 */
export function evaluateOperator(attributeValue, operator, conditionValues) {
  if (attributeValue === undefined || attributeValue === null) {
    return operator === 'not_equals' || operator === 'not_in';
  }

  const firstValue = conditionValues[0];
  const attributeStr = String(attributeValue).toLowerCase();
  const valueStr = String(firstValue).toLowerCase();

  switch (operator) {
  case 'equals':
    return attributeStr === valueStr;

  case 'not_equals':
    return attributeStr !== valueStr;

  case 'contains':
    return attributeStr.includes(valueStr);

  case 'not_contains':
    return !attributeStr.includes(valueStr);

  case 'starts_with':
    return attributeStr.startsWith(valueStr);

  case 'ends_with':
    return attributeStr.endsWith(valueStr);

  case 'in':
    return conditionValues.some(v => String(v).toLowerCase() === attributeStr);

  case 'not_in':
    return !conditionValues.some(v => String(v).toLowerCase() === attributeStr);

  case 'gt':
    return Number(attributeValue) > Number(firstValue);

  case 'gte':
    return Number(attributeValue) >= Number(firstValue);

  case 'lt':
    return Number(attributeValue) < Number(firstValue);

  case 'lte':
    return Number(attributeValue) <= Number(firstValue);

  case 'between': {
    const num = Number(attributeValue);
    return num >= Number(conditionValues[0]) && num <= Number(conditionValues[1]);
  }

  case 'regex':
    try {
      const regex = new RegExp(firstValue);
      return regex.test(String(attributeValue));
    } catch {
      return false;
    }

  case 'semver_eq':
    return compareSemver(String(attributeValue), firstValue) === 0;

  case 'semver_gt':
    return compareSemver(String(attributeValue), firstValue) > 0;

  case 'semver_gte':
    return compareSemver(String(attributeValue), firstValue) >= 0;

  case 'semver_lt':
    return compareSemver(String(attributeValue), firstValue) < 0;

  case 'semver_lte':
    return compareSemver(String(attributeValue), firstValue) <= 0;

  default:
    console.warn(`Unknown operator: ${operator}`);
    return false;
  }
}

/**
 * Create a unique key for caching based on flag and context
 * @param {string} flagKey
 * @param {object} context
 * @returns {string}
 */
export function createCacheKey(flagKey, context) {
  const userId = context?.user?.id || context?.user?.email || 'anonymous';
  return `${flagKey}:${userId}`;
}

/**
 * Debounce function to limit execution frequency
 * @param {Function} func
 * @param {number} wait
 * @returns {Function}
 */
export function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

/**
 * Generate random jitter delay to prevent thundering herd
 * When many clients receive a version update simultaneously, jitter ensures
 * they don't all fetch the new version at exactly the same time, reducing
 * server load spikes.
 *
 * @param {number} [maxJitter=1500] - Maximum jitter in milliseconds
 * @returns {number} Random delay between 0 and maxJitter
 */
export function generateJitter(maxJitter = 1500) {
  return Math.floor(Math.random() * maxJitter);
}
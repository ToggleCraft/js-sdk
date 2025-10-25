/**
 * Vue 3 composables for ToggleCraft feature flags
 *
 * @example
 * // In your app initialization (e.g., main.js)
 * import { initToggleCraft } from './composables/useToggleCraft';
 *
 * initToggleCraft({
 *   sdkKey: import.meta.env.VITE_TOGGLECRAFT_SDK_KEY
 * });
 *
 * // In your components
 * import { useFeatureFlag, useVariant } from './composables/useToggleCraft';
 *
 * export default {
 *   setup() {
 *     const { enabled, isReady } = useFeatureFlag('new-feature');
 *     return { enabled, isReady };
 *   }
 * }
 */

import { ref, onMounted, onUnmounted, watch, computed } from 'vue';
import { ToggleCraftClient } from '@togglecraft/js-sdk';

// Singleton client instance
let client = null;

/**
 * Initialize ToggleCraft client
 * Call this once in your app initialization (e.g., main.js)
 *
 * @param {Object} config - ToggleCraft client configuration
 * @param {string} config.sdkKey - Your SDK key
 * @param {boolean} [config.debug] - Enable debug logging
 * @returns {ToggleCraftClient} The initialized client
 */
export function initToggleCraft(config) {
  if (!client) {
    client = new ToggleCraftClient(config);
    client.connect();
  }
  return client;
}

/**
 * Get the current ToggleCraft client instance
 *
 * @returns {ToggleCraftClient|null} The client instance or null if not initialized
 */
export function getToggleCraftClient() {
  return client;
}

/**
 * Vue composable for boolean feature flags
 *
 * @param {import('vue').Ref<string>|string} flagKey - The flag key to evaluate (can be reactive)
 * @param {import('vue').Ref<Object>|Object} [context={}] - Evaluation context (can be reactive)
 * @param {boolean} [defaultValue=false] - Default value if flag not found
 * @returns {{enabled: import('vue').Ref<boolean>, isReady: import('vue').Ref<boolean>}}
 *
 * @example
 * import { useFeatureFlag } from './composables/useToggleCraft';
 *
 * export default {
 *   setup() {
 *     const user = ref({ id: '123', email: 'user@example.com' });
 *
 *     const { enabled, isReady } = useFeatureFlag('new-checkout', {
 *       user: user.value
 *     });
 *
 *     return { enabled, isReady };
 *   }
 * }
 */
export function useFeatureFlag(flagKey, context = {}, defaultValue = false) {
  const enabled = ref(defaultValue);
  const isReady = ref(false);

  const checkFlag = () => {
    if (client) {
      const ctx = typeof context === 'object' && context.value ? context.value : context;
      const key = typeof flagKey === 'string' ? flagKey : flagKey.value;
      enabled.value = client.isEnabled(key, ctx, defaultValue);
    }
  };

  const handleReady = () => {
    isReady.value = true;
    checkFlag();
  };

  const handleFlagsUpdated = () => {
    checkFlag();
  };

  onMounted(() => {
    if (!client) {
      console.warn('[useFeatureFlag] Client not initialized. Call initToggleCraft() first.');
      return;
    }

    if (client.isReady()) {
      handleReady();
    }

    client.on('ready', handleReady);
    client.on('flagsUpdated', handleFlagsUpdated);

    // Watch for context changes
    if (context && typeof context === 'object' && context.value) {
      watch(context, checkFlag, { deep: true });
    }

    // Watch for flagKey changes
    if (flagKey && typeof flagKey === 'object' && flagKey.value) {
      watch(flagKey, checkFlag);
    }
  });

  onUnmounted(() => {
    if (!client) {
      return;
    }

    client.off('ready', handleReady);
    client.off('flagsUpdated', handleFlagsUpdated);
  });

  return { enabled, isReady };
}

/**
 * Vue composable for multivariate feature flags
 *
 * @param {import('vue').Ref<string>|string} flagKey - The flag key to evaluate
 * @param {import('vue').Ref<Object>|Object} [context={}] - Evaluation context
 * @param {string|null} [defaultVariant=null] - Default variant if flag not found
 * @returns {{variant: import('vue').Ref<string|null>, isReady: import('vue').Ref<boolean>}}
 *
 * @example
 * export default {
 *   setup() {
 *     const { variant, isReady } = useVariant('pricing-test', {
 *       user: { id: '123' }
 *     });
 *
 *     const component = computed(() => {
 *       switch (variant.value) {
 *         case 'variant-a': return 'PricingA';
 *         case 'variant-b': return 'PricingB';
 *         default: return 'PricingDefault';
 *       }
 *     });
 *
 *     return { variant, isReady, component };
 *   }
 * }
 */
export function useVariant(flagKey, context = {}, defaultVariant = null) {
  const variant = ref(defaultVariant);
  const isReady = ref(false);

  const checkFlag = () => {
    if (client) {
      const ctx = typeof context === 'object' && context.value ? context.value : context;
      const key = typeof flagKey === 'string' ? flagKey : flagKey.value;
      variant.value = client.getVariant(key, ctx, defaultVariant);
    }
  };

  const handleReady = () => {
    isReady.value = true;
    checkFlag();
  };

  const handleFlagsUpdated = () => {
    checkFlag();
  };

  onMounted(() => {
    if (!client) {
      console.warn('[useVariant] Client not initialized. Call initToggleCraft() first.');
      return;
    }

    if (client.isReady()) {
      handleReady();
    }

    client.on('ready', handleReady);
    client.on('flagsUpdated', handleFlagsUpdated);

    // Watch for context changes
    if (context && typeof context === 'object' && context.value) {
      watch(context, checkFlag, { deep: true });
    }

    // Watch for flagKey changes
    if (flagKey && typeof flagKey === 'object' && flagKey.value) {
      watch(flagKey, checkFlag);
    }
  });

  onUnmounted(() => {
    if (!client) {
      return;
    }

    client.off('ready', handleReady);
    client.off('flagsUpdated', handleFlagsUpdated);
  });

  return { variant, isReady };
}

/**
 * Vue composable for percentage rollout flags
 *
 * @param {import('vue').Ref<string>|string} flagKey - The flag key to evaluate
 * @param {import('vue').Ref<Object>|Object} [context={}] - Evaluation context (must include user.id)
 * @param {boolean} [defaultValue=false] - Default value if flag not found
 * @returns {{inPercentage: import('vue').Ref<boolean>, isReady: import('vue').Ref<boolean>}}
 *
 * @example
 * export default {
 *   setup() {
 *     const user = ref({ id: '123' });
 *
 *     const { inPercentage, isReady } = usePercentageFlag('beta-rollout', {
 *       user: user.value
 *     });
 *
 *     return { inPercentage, isReady };
 *   }
 * }
 */
export function usePercentageFlag(flagKey, context = {}, defaultValue = false) {
  const inPercentage = ref(defaultValue);
  const isReady = ref(false);

  const checkFlag = () => {
    if (client) {
      const ctx = typeof context === 'object' && context.value ? context.value : context;
      const key = typeof flagKey === 'string' ? flagKey : flagKey.value;
      inPercentage.value = client.isInPercentage(key, ctx, defaultValue);
    }
  };

  const handleReady = () => {
    isReady.value = true;
    checkFlag();
  };

  const handleFlagsUpdated = () => {
    checkFlag();
  };

  onMounted(() => {
    if (!client) {
      console.warn('[usePercentageFlag] Client not initialized. Call initToggleCraft() first.');
      return;
    }

    if (client.isReady()) {
      handleReady();
    }

    client.on('ready', handleReady);
    client.on('flagsUpdated', handleFlagsUpdated);

    // Watch for context changes
    if (context && typeof context === 'object' && context.value) {
      watch(context, checkFlag, { deep: true });
    }

    // Watch for flagKey changes
    if (flagKey && typeof flagKey === 'object' && flagKey.value) {
      watch(flagKey, checkFlag);
    }
  });

  onUnmounted(() => {
    if (!client) {
      return;
    }

    client.off('ready', handleReady);
    client.off('flagsUpdated', handleFlagsUpdated);
  });

  return { inPercentage, isReady };
}

/**
 * Vue composable to access all flag keys
 * Useful for debugging or building admin interfaces
 *
 * @returns {{flagKeys: import('vue').Ref<string[]>, isReady: import('vue').Ref<boolean>}}
 *
 * @example
 * export default {
 *   setup() {
 *     const { flagKeys, isReady } = useAllFlags();
 *     return { flagKeys, isReady };
 *   }
 * }
 */
export function useAllFlags() {
  const flagKeys = ref([]);
  const isReady = ref(false);

  const updateFlags = () => {
    if (client) {
      flagKeys.value = client.getAllFlagKeys();
    }
  };

  const handleReady = () => {
    isReady.value = true;
    updateFlags();
  };

  const handleFlagsUpdated = () => {
    updateFlags();
  };

  onMounted(() => {
    if (!client) {
      console.warn('[useAllFlags] Client not initialized. Call initToggleCraft() first.');
      return;
    }

    if (client.isReady()) {
      handleReady();
    }

    client.on('ready', handleReady);
    client.on('flagsUpdated', handleFlagsUpdated);
  });

  onUnmounted(() => {
    if (!client) {
      return;
    }

    client.off('ready', handleReady);
    client.off('flagsUpdated', handleFlagsUpdated);
  });

  return { flagKeys, isReady };
}

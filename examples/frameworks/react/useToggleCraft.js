/**
 * React hooks for ToggleCraft feature flags
 *
 * @example
 * // In your app initialization (e.g., App.jsx or main.jsx)
 * import { initToggleCraft } from './hooks/useToggleCraft';
 *
 * initToggleCraft({
 *   sdkKey: import.meta.env.VITE_TOGGLECRAFT_SDK_KEY
 * });
 *
 * // In your components
 * import { useFeatureFlag, useVariant } from './hooks/useToggleCraft';
 *
 * function MyComponent() {
 *   const { enabled, isReady } = useFeatureFlag('new-feature');
 *
 *   if (!isReady) return <div>Loading...</div>;
 *   return enabled ? <NewFeature /> : <OldFeature />;
 * }
 */

import { useEffect, useState, useMemo } from 'react';
import { ToggleCraftClient } from '@togglecraft/js-sdk';

// Singleton client instance
let client = null;

/**
 * Initialize ToggleCraft client
 * Call this once in your app initialization (e.g., App.jsx or main.jsx)
 *
 * @param {Object} config - ToggleCraft client configuration
 * @param {string} config.sdkKey - Your SDK key
 * @param {string} [config.url] - SSE endpoint URL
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
 * React hook for boolean feature flags
 *
 * @param {string} flagKey - The flag key to evaluate
 * @param {Object} [context={}] - Evaluation context (user, custom properties)
 * @param {boolean} [defaultValue=false] - Default value if flag not found
 * @returns {{enabled: boolean, isReady: boolean}} Flag state
 *
 * @example
 * function MyComponent() {
 *   const { enabled, isReady } = useFeatureFlag('new-checkout', {
 *     user: { id: '123', email: 'user@example.com' }
 *   });
 *
 *   if (!isReady) return <Loading />;
 *   return enabled ? <NewCheckout /> : <OldCheckout />;
 * }
 */
export function useFeatureFlag(flagKey, context = {}, defaultValue = false) {
  const [enabled, setEnabled] = useState(() => {
    return client?.isEnabled(flagKey, context, defaultValue) ?? defaultValue;
  });
  const [isReady, setIsReady] = useState(client?.isReady() ?? false);

  // Memoize context to prevent unnecessary re-renders
  const contextKey = useMemo(() => JSON.stringify(context), [context]);

  useEffect(() => {
    if (!client) {
      console.warn('[useFeatureFlag] Client not initialized. Call initToggleCraft() first.');
      return;
    }

    const checkFlag = () => {
      setEnabled(client.isEnabled(flagKey, context, defaultValue));
    };

    const handleReady = () => {
      setIsReady(true);
      checkFlag();
    };

    const handleFlagsUpdated = () => {
      checkFlag();
    };

    // Initial check if already ready
    if (client.isReady()) {
      handleReady();
    }

    client.on('ready', handleReady);
    client.on('flagsUpdated', handleFlagsUpdated);

    return () => {
      client.off('ready', handleReady);
      client.off('flagsUpdated', handleFlagsUpdated);
    };
  }, [flagKey, contextKey, defaultValue]);

  return { enabled, isReady };
}

/**
 * React hook for multivariate feature flags
 *
 * @param {string} flagKey - The flag key to evaluate
 * @param {Object} [context={}] - Evaluation context
 * @param {string|null} [defaultVariant=null] - Default variant if flag not found
 * @returns {{variant: string|null, isReady: boolean}} Variant state
 *
 * @example
 * function PricingPage() {
 *   const { variant, isReady } = useVariant('pricing-test', {
 *     user: { id: '123' }
 *   });
 *
 *   if (!isReady) return <Loading />;
 *
 *   switch (variant) {
 *     case 'variant-a': return <PricingA />;
 *     case 'variant-b': return <PricingB />;
 *     case 'variant-c': return <PricingC />;
 *     default: return <PricingDefault />;
 *   }
 * }
 */
export function useVariant(flagKey, context = {}, defaultVariant = null) {
  const [variant, setVariant] = useState(() => {
    return client?.getVariant(flagKey, context, defaultVariant) ?? defaultVariant;
  });
  const [isReady, setIsReady] = useState(client?.isReady() ?? false);

  const contextKey = useMemo(() => JSON.stringify(context), [context]);

  useEffect(() => {
    if (!client) {
      console.warn('[useVariant] Client not initialized. Call initToggleCraft() first.');
      return;
    }

    const checkFlag = () => {
      setVariant(client.getVariant(flagKey, context, defaultVariant));
    };

    const handleReady = () => {
      setIsReady(true);
      checkFlag();
    };

    const handleFlagsUpdated = () => {
      checkFlag();
    };

    if (client.isReady()) {
      handleReady();
    }

    client.on('ready', handleReady);
    client.on('flagsUpdated', handleFlagsUpdated);

    return () => {
      client.off('ready', handleReady);
      client.off('flagsUpdated', handleFlagsUpdated);
    };
  }, [flagKey, contextKey, defaultVariant]);

  return { variant, isReady };
}

/**
 * React hook for percentage rollout flags
 *
 * @param {string} flagKey - The flag key to evaluate
 * @param {Object} [context={}] - Evaluation context (must include user.id for consistent hashing)
 * @param {boolean} [defaultValue=false] - Default value if flag not found
 * @returns {{inPercentage: boolean, isReady: boolean}} Percentage rollout state
 *
 * @example
 * function BetaFeature() {
 *   const { inPercentage, isReady } = usePercentageFlag('beta-rollout', {
 *     user: { id: currentUser.id }
 *   });
 *
 *   if (!isReady) return <Loading />;
 *   return inPercentage ? <BetaUI /> : <StandardUI />;
 * }
 */
export function usePercentageFlag(flagKey, context = {}, defaultValue = false) {
  const [inPercentage, setInPercentage] = useState(() => {
    return client?.isInPercentage(flagKey, context, defaultValue) ?? defaultValue;
  });
  const [isReady, setIsReady] = useState(client?.isReady() ?? false);

  const contextKey = useMemo(() => JSON.stringify(context), [context]);

  useEffect(() => {
    if (!client) {
      console.warn('[usePercentageFlag] Client not initialized. Call initToggleCraft() first.');
      return;
    }

    const checkFlag = () => {
      setInPercentage(client.isInPercentage(flagKey, context, defaultValue));
    };

    const handleReady = () => {
      setIsReady(true);
      checkFlag();
    };

    const handleFlagsUpdated = () => {
      checkFlag();
    };

    if (client.isReady()) {
      handleReady();
    }

    client.on('ready', handleReady);
    client.on('flagsUpdated', handleFlagsUpdated);

    return () => {
      client.off('ready', handleReady);
      client.off('flagsUpdated', handleFlagsUpdated);
    };
  }, [flagKey, contextKey, defaultValue]);

  return { inPercentage, isReady };
}

/**
 * React hook to access all flag keys
 * Useful for debugging or building admin interfaces
 *
 * @returns {{flagKeys: string[], isReady: boolean}} All flag keys
 *
 * @example
 * function DebugPanel() {
 *   const { flagKeys, isReady } = useAllFlags();
 *
 *   if (!isReady) return <div>Loading flags...</div>;
 *
 *   return (
 *     <ul>
 *       {flagKeys.map(key => (
 *         <li key={key}>{key}</li>
 *       ))}
 *     </ul>
 *   );
 * }
 */
export function useAllFlags() {
  const [flagKeys, setFlagKeys] = useState(() => {
    return client?.getAllFlagKeys() ?? [];
  });
  const [isReady, setIsReady] = useState(client?.isReady() ?? false);

  useEffect(() => {
    if (!client) {
      console.warn('[useAllFlags] Client not initialized. Call initToggleCraft() first.');
      return;
    }

    const updateFlags = () => {
      setFlagKeys(client.getAllFlagKeys());
    };

    const handleReady = () => {
      setIsReady(true);
      updateFlags();
    };

    const handleFlagsUpdated = () => {
      updateFlags();
    };

    if (client.isReady()) {
      handleReady();
    }

    client.on('ready', handleReady);
    client.on('flagsUpdated', handleFlagsUpdated);

    return () => {
      client.off('ready', handleReady);
      client.off('flagsUpdated', handleFlagsUpdated);
    };
  }, []);

  return { flagKeys, isReady };
}

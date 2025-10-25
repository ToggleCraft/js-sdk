# Vue 3 Integration for ToggleCraft

Production-ready Vue 3 composables for seamless ToggleCraft feature flag integration.

## Quick Start

### 1. Install SDK

```bash
npm install @togglecraft/js-sdk vue@^3
```

### 2. Download composables file

```bash
# Download from GitHub (examples not included in npm package)
curl -o src/composables/useToggleCraft.js https://raw.githubusercontent.com/togglecraft/js-sdk/main/examples/frameworks/vue/useToggleCraft.js
```

### 3. Initialize client

```javascript
// main.js
import { createApp } from 'vue';
import { initToggleCraft } from './composables/useToggleCraft';
import App from './App.vue';

// Initialize before creating the app
initToggleCraft({
  sdkKey: import.meta.env.VITE_TOGGLECRAFT_SDK_KEY
});

const app = createApp(App);
app.mount('#app');
```

### 4. Use in components

```vue
<template>
  <div v-if="!isReady">Loading...</div>
  <NewFeature v-else-if="enabled" />
  <OldFeature v-else />
</template>

<script setup>
import { useFeatureFlag } from '@/composables/useToggleCraft';

const { enabled, isReady } = useFeatureFlag('new-feature', {
  user: { id: '123' }
});
</script>
```

## Available Composables

- **`useFeatureFlag(flagKey, context?, defaultValue?)`** - Boolean flags
- **`useVariant(flagKey, context?, defaultVariant?)`** - Multivariate flags
- **`usePercentageFlag(flagKey, context?, defaultValue?)`** - Percentage rollouts
- **`useAllFlags()`** - Get all flag keys (for debug/admin UIs)

All composables support reactive context with `ref` and `computed`.

## More Examples

### Multivariate Flags

```vue
<template>
  <div v-if="!isReady">Loading...</div>
  <component v-else :is="currentPricing" />
</template>

<script setup>
import { computed } from 'vue';
import { useVariant } from '@/composables/useToggleCraft';
import PricingA from './PricingA.vue';
import PricingB from './PricingB.vue';
import DefaultPricing from './DefaultPricing.vue';

const { variant, isReady } = useVariant('pricing-test', {
  user: { id: '123' }
});

const currentPricing = computed(() => {
  switch (variant.value) {
    case 'variant-a': return PricingA;
    case 'variant-b': return PricingB;
    default: return DefaultPricing;
  }
});
</script>
```

### Percentage Rollouts

```vue
<template>
  <div v-if="!isReady">Loading...</div>
  <NewUI v-else-if="inPercentage" />
  <LegacyUI v-else />
</template>

<script setup>
import { usePercentageFlag } from '@/composables/useToggleCraft';

const { inPercentage, isReady } = usePercentageFlag('gradual-rollout', {
  user: { id: '123' }
});
</script>
```

### Reactive Context

```vue
<script setup>
import { computed } from 'vue';
import { useFeatureFlag } from '@/composables/useToggleCraft';
import { useUserStore } from '@/stores/user';

const userStore = useUserStore();

// Context updates automatically when user changes
const context = computed(() => ({
  user: {
    id: userStore.currentUser.id,
    plan: userStore.currentUser.plan
  }
}));

const { enabled, isReady } = useFeatureFlag('premium-feature', context);
</script>
```

## Complete Documentation

For comprehensive guides including:
- Advanced patterns (Pinia integration, Vue Router, TypeScript)
- Component wrappers for feature flags
- Performance optimization
- Troubleshooting
- Full API reference

**[📖 View Full Vue 3 Integration Guide →](../../../docs/FRAMEWORKS.md#vue-3)**

## Related Documentation

- [Main README](../../../README.md) - SDK getting started
- [API Reference](../../../docs/API.md) - Complete API docs
- [Troubleshooting](../../../docs/TROUBLESHOOTING.md) - Common issues

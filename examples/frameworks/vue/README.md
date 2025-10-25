# Vue 3 Integration for ToggleCraft

Custom Vue 3 composables for seamless ToggleCraft feature flag integration.

## Installation

```bash
npm install @togglecraft/js-sdk vue@^3
```

## Setup

### 1. Copy the composables file

Copy `useToggleCraft.js` to your project:

```bash
cp examples/frameworks/vue/useToggleCraft.js src/composables/useToggleCraft.js
```

### 2. Initialize the client

Initialize ToggleCraft once in your app (e.g., `main.js`):

```javascript
// main.js
import { createApp } from 'vue';
import { initToggleCraft } from './composables/useToggleCraft';
import App from './App.vue';

// Initialize ToggleCraft before creating the app
initToggleCraft({
  sdkKey: import.meta.env.VITE_TOGGLECRAFT_SDK_KEY,
  debug: import.meta.env.DEV
});

const app = createApp(App);
app.mount('#app');
```

## Usage Examples

### Boolean Flags (Options API)

```vue
<template>
  <div>
    <div v-if="!isReady">Loading...</div>
    <NewFeature v-else-if="enabled" />
    <OldFeature v-else />
  </div>
</template>

<script>
import { useFeatureFlag } from '@/composables/useToggleCraft';
import NewFeature from './NewFeature.vue';
import OldFeature from './OldFeature.vue';

export default {
  name: 'MyComponent',
  components: { NewFeature, OldFeature },

  setup() {
    const { enabled, isReady } = useFeatureFlag('new-feature', {
      user: {
        id: '123',
        email: 'user@example.com'
      }
    });

    return { enabled, isReady };
  }
};
</script>
```

### Boolean Flags (Composition API / script setup)

```vue
<template>
  <div>
    <div v-if="!isReady">Loading...</div>
    <NewFeature v-else-if="enabled" />
    <OldFeature v-else />
  </div>
</template>

<script setup>
import { useFeatureFlag } from '@/composables/useToggleCraft';
import NewFeature from './NewFeature.vue';
import OldFeature from './OldFeature.vue';

const { enabled, isReady } = useFeatureFlag('new-feature', {
  user: {
    id: '123',
    email: 'user@example.com'
  }
});
</script>
```

### Multivariate Flags

```vue
<template>
  <div>
    <div v-if="!isReady">Loading...</div>
    <component v-else :is="currentPricing" />
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useVariant } from '@/composables/useToggleCraft';
import PricingA from './PricingA.vue';
import PricingB from './PricingB.vue';
import PricingC from './PricingC.vue';
import DefaultPricing from './DefaultPricing.vue';

const { variant, isReady } = useVariant('pricing-test', {
  user: { id: '123' }
});

const currentPricing = computed(() => {
  switch (variant.value) {
    case 'variant-a': return PricingA;
    case 'variant-b': return PricingB;
    case 'variant-c': return PricingC;
    default: return DefaultPricing;
  }
});
</script>
```

### Percentage Rollouts

```vue
<template>
  <div>
    <div v-if="!isReady">Loading...</div>
    <div v-else-if="inPercentage" class="beta-badge">
      <NewUI />
    </div>
    <LegacyUI v-else />
  </div>
</template>

<script setup>
import { usePercentageFlag } from '@/composables/useToggleCraft';
import NewUI from './NewUI.vue';
import LegacyUI from './LegacyUI.vue';

const { inPercentage, isReady } = usePercentageFlag('gradual-rollout', {
  user: { id: '123' }  // Required for consistent hashing
});
</script>
```

### Reactive Context

The composables support reactive context values:

```vue
<script setup>
import { ref, computed } from 'vue';
import { useFeatureFlag } from '@/composables/useToggleCraft';
import { useUserStore } from '@/stores/user';

const userStore = useUserStore();

// Context automatically updates when user changes
const context = computed(() => ({
  user: {
    id: userStore.currentUser.id,
    email: userStore.currentUser.email,
    plan: userStore.currentUser.plan
  }
}));

const { enabled, isReady } = useFeatureFlag('premium-feature', context);
</script>
```

### Access All Flags (Debug/Admin)

```vue
<template>
  <div>
    <h3>Active Feature Flags ({{ flagKeys.length }})</h3>
    <ul v-if="isReady">
      <li v-for="key in flagKeys" :key="key">
        <code>{{ key }}</code>
      </li>
    </ul>
    <div v-else>Loading flags...</div>
  </div>
</template>

<script setup>
import { useAllFlags } from '@/composables/useToggleCraft';

const { flagKeys, isReady } = useAllFlags();
</script>
```

## Advanced Patterns

### Conditional Rendering with Suspense

```vue
<template>
  <Suspense>
    <template #default>
      <Feature />
    </template>
    <template #fallback>
      <FeatureSkeleton />
    </template>
  </Suspense>
</template>

<script setup>
import Feature from './Feature.vue';
import FeatureSkeleton from './FeatureSkeleton.vue';
</script>
```

### Using with Pinia Store

```javascript
// stores/features.js
import { defineStore } from 'pinia';
import { ref } from 'vue';
import { useFeatureFlag } from '@/composables/useToggleCraft';

export const useFeatureStore = defineStore('features', () => {
  const { enabled: newDashboard, isReady: dashboardReady } = useFeatureFlag('new-dashboard');
  const { enabled: analytics, isReady: analyticsReady } = useFeatureFlag('analytics-widget');

  return {
    newDashboard,
    dashboardReady,
    analytics,
    analyticsReady
  };
});
```

```vue
<!-- Component using the store -->
<template>
  <div>
    <NewDashboard v-if="features.newDashboard" />
    <LegacyDashboard v-else />
  </div>
</template>

<script setup>
import { useFeatureStore } from '@/stores/features';

const features = useFeatureStore();
</script>
```

### Vue Router Integration

```javascript
// router/index.js
import { createRouter, createWebHistory } from 'vue-router';
import { getToggleCraftClient } from '@/composables/useToggleCraft';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/beta',
      component: () => import('@/views/BetaFeature.vue'),
      beforeEnter: (to, from, next) => {
        const client = getToggleCraftClient();

        if (!client || !client.isReady()) {
          // Wait for client to be ready
          setTimeout(() => next(), 100);
          return;
        }

        const enabled = client.isEnabled('beta-access', {
          user: { id: currentUser.id }
        });

        if (enabled) {
          next();
        } else {
          next('/coming-soon');
        }
      }
    }
  ]
});

export default router;
```

### Component Wrapper for Feature Flags

```vue
<!-- FeatureFlag.vue -->
<template>
  <slot v-if="enabled" />
  <slot v-else name="fallback" />
</template>

<script setup>
import { useFeatureFlag } from '@/composables/useToggleCraft';

const props = defineProps({
  flag: { type: String, required: true },
  context: { type: Object, default: () => ({}) }
});

const { enabled } = useFeatureFlag(props.flag, props.context);
</script>
```

```vue
<!-- Usage -->
<template>
  <FeatureFlag flag="new-feature">
    <NewFeature />
    <template #fallback>
      <OldFeature />
    </template>
  </FeatureFlag>
</template>
```

## Performance Considerations

### Reactive Context Objects

```vue
<script setup>
import { ref, computed } from 'vue';
import { useFeatureFlag } from '@/composables/useToggleCraft';

const userId = ref('123');

// ✅ GOOD - Computed property creates stable reference
const context = computed(() => ({
  user: { id: userId.value }
}));

const { enabled } = useFeatureFlag('flag', context);

// ❌ BAD - Inline object creates new reference every render
// const { enabled } = useFeatureFlag('flag', { user: { id: userId.value } });
</script>
```

### Cleanup

The composables automatically clean up event listeners when components are unmounted. No manual cleanup needed!

## TypeScript Support

The composables work with TypeScript out of the box:

```typescript
// useToggleCraft.ts
import type { Ref } from 'vue';
import { ref, onMounted, onUnmounted, watch } from 'vue';
import { ToggleCraftClient } from '@togglecraft/js-sdk';

interface EvaluationContext {
  user?: {
    id: string;
    email?: string;
    plan?: string;
  };
  [key: string]: any;
}

export function useFeatureFlag(
  flagKey: string | Ref<string>,
  context: EvaluationContext | Ref<EvaluationContext> = {},
  defaultValue: boolean = false
): { enabled: Ref<boolean>; isReady: Ref<boolean> } {
  // Implementation...
}
```

## Troubleshooting

### Composable returns default values

**Problem:** `isReady` is always `false` and `enabled` is always the default value.

**Solution:** Make sure you called `initToggleCraft()` in `main.js` before creating the Vue app:

```javascript
// ❌ Wrong order
const app = createApp(App);
initToggleCraft({ sdkKey: '...' });  // Too late!
app.mount('#app');

// ✅ Correct order
initToggleCraft({ sdkKey: '...' });
const app = createApp(App);
app.mount('#app');
```

### Context changes not triggering updates

**Problem:** Flag doesn't re-evaluate when reactive context changes.

**Solution:** Make sure to pass a reactive ref or computed property:

```javascript
// ❌ Won't update - plain object
const { enabled } = useFeatureFlag('flag', { user: { id: '123' } });

// ✅ Will update - computed property
const context = computed(() => ({ user: { id: userId.value } }));
const { enabled } = useFeatureFlag('flag', context);

// ✅ Will update - ref
const context = ref({ user: { id: '123' } });
const { enabled } = useFeatureFlag('flag', context);
```

## API Reference

### `initToggleCraft(config)`

Initialize the ToggleCraft client. Call once in `main.js`.

**Parameters:**
- `config.sdkKey` (string, required) - Your SDK key
- `config.debug` (boolean, optional) - Enable debug logging

**Returns:** `ToggleCraftClient` instance

### `useFeatureFlag(flagKey, context, defaultValue)`

Composable for boolean feature flags.

**Parameters:**
- `flagKey` (string | Ref\<string\>, required) - Flag identifier (can be reactive)
- `context` (object | Ref\<object\>, optional) - Evaluation context (can be reactive)
- `defaultValue` (boolean, optional) - Default value (default: false)

**Returns:** `{ enabled: Ref<boolean>, isReady: Ref<boolean> }`

### `useVariant(flagKey, context, defaultVariant)`

Composable for multivariate flags.

**Parameters:**
- `flagKey` (string | Ref\<string\>, required) - Flag identifier
- `context` (object | Ref\<object\>, optional) - Evaluation context
- `defaultVariant` (string|null, optional) - Default variant (default: null)

**Returns:** `{ variant: Ref<string|null>, isReady: Ref<boolean> }`

### `usePercentageFlag(flagKey, context, defaultValue)`

Composable for percentage rollout flags.

**Parameters:**
- `flagKey` (string | Ref\<string\>, required) - Flag identifier
- `context` (object with user.id | Ref\<object\>, required) - Must include `user.id` for consistent hashing
- `defaultValue` (boolean, optional) - Default value (default: false)

**Returns:** `{ inPercentage: Ref<boolean>, isReady: Ref<boolean> }`

### `useAllFlags()`

Composable to get all available flag keys.

**Returns:** `{ flagKeys: Ref<string[]>, isReady: Ref<boolean> }`

## License

MIT

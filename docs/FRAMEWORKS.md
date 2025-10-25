# Framework Integration

Production-ready integrations for popular JavaScript frameworks.

## Table of Contents

- [React](#react)
- [Vue 3](#vue-3)
- [Other Frameworks](#other-frameworks)

---

## React

Production-ready React hooks with full TypeScript support, automatic cleanup, and reactive context handling.

### Installation

```bash
npm install @togglecraft/js-sdk react
```

### Setup

#### 1. Download the hooks file

```bash
# Download from GitHub (examples not included in npm package)
curl -o src/hooks/useToggleCraft.js https://raw.githubusercontent.com/togglecraft/js-sdk/main/examples/frameworks/react/useToggleCraft.js
```

#### 2. Initialize the client

Initialize ToggleCraft once in your app (e.g., `App.jsx` or `main.jsx`):

```javascript
// App.jsx
import { initToggleCraft } from './hooks/useToggleCraft';

// Initialize on app mount
initToggleCraft({
  sdkKey: import.meta.env.VITE_TOGGLECRAFT_SDK_KEY,
  debug: import.meta.env.DEV
});

function App() {
  return <YourApp />;
}
```

### Basic Usage

#### Boolean Flags

```javascript
import { useFeatureFlag } from './hooks/useToggleCraft';

function MyComponent() {
  const { enabled, isReady } = useFeatureFlag('new-feature', {
    user: {
      id: currentUser.id,
      email: currentUser.email,
      plan: 'enterprise'
    }
  });

  if (!isReady) {
    return <div>Loading...</div>;
  }

  return enabled ? <NewFeature /> : <OldFeature />;
}
```

#### Multivariate Flags

```javascript
import { useVariant } from './hooks/useToggleCraft';

function PricingPage() {
  const { variant, isReady } = useVariant('pricing-test', {
    user: { id: currentUser.id }
  });

  if (!isReady) return <Loading />;

  switch (variant) {
    case 'variant-a':
      return <PricingTableA />;
    case 'variant-b':
      return <PricingTableB />;
    case 'variant-c':
      return <PricingTableC />;
    default:
      return <DefaultPricing />;
  }
}
```

#### Percentage Rollouts

```javascript
import { usePercentageFlag } from './hooks/useToggleCraft';

function BetaFeature() {
  const { inPercentage, isReady } = usePercentageFlag('gradual-rollout', {
    user: { id: currentUser.id }  // Required for consistent hashing
  });

  if (!isReady) return <Loading />;

  return inPercentage ? (
    <div className="beta-badge">
      <NewUI />
    </div>
  ) : (
    <LegacyUI />
  );
}
```

#### Access All Flags (Debug/Admin)

```javascript
import { useAllFlags } from './hooks/useToggleCraft';

function FeatureFlagDebugger() {
  const { flagKeys, isReady } = useAllFlags();

  if (!isReady) return <div>Loading flags...</div>;

  return (
    <div>
      <h3>Active Feature Flags ({flagKeys.length})</h3>
      <ul>
        {flagKeys.map(key => (
          <li key={key}>
            <code>{key}</code>
          </li>
        ))}
      </ul>
    </div>
  );
}
```

### Advanced Patterns

#### Conditional Rendering with Loading States

```javascript
function Feature() {
  const { enabled, isReady } = useFeatureFlag('feature-x');

  if (!isReady) {
    return <FeatureSkeleton />;
  }

  if (!enabled) {
    return null;  // Don't render anything
  }

  return <FeatureContent />;
}
```

#### TypeScript Support

```typescript
import { useFeatureFlag, useVariant } from './hooks/useToggleCraft';

interface User {
  id: string;
  email: string;
  plan: 'free' | 'pro' | 'enterprise';
}

interface FeatureProps {
  user: User;
}

function Feature({ user }: FeatureProps) {
  const { enabled, isReady } = useFeatureFlag('premium-feature', {
    user: {
      id: user.id,
      plan: user.plan
    }
  });

  if (!isReady) return <Loading />;

  return enabled ? <PremiumContent /> : <FreeContent />;
}
```

#### Combining Multiple Flags

```javascript
function Dashboard() {
  const newDashboard = useFeatureFlag('new-dashboard');
  const analyticsWidget = useFeatureFlag('analytics-widget');
  const aiAssistant = useFeatureFlag('ai-assistant');

  if (!newDashboard.isReady || !analyticsWidget.isReady || !aiAssistant.isReady) {
    return <DashboardSkeleton />;
  }

  return (
    <div>
      {newDashboard.enabled ? <NewDashboard /> : <LegacyDashboard />}
      {analyticsWidget.enabled && <AnalyticsWidget />}
      {aiAssistant.enabled && <AIAssistantPanel />}
    </div>
  );
}
```

#### React Router Integration

```javascript
import { useFeatureFlag } from './hooks/useToggleCraft';
import { Navigate } from 'react-router-dom';

function ProtectedRoute({ children }) {
  const { enabled, isReady } = useFeatureFlag('beta-access', {
    user: { id: currentUser.id }
  });

  if (!isReady) {
    return <RouteLoadingSpinner />;
  }

  if (!enabled) {
    return <Navigate to="/coming-soon" replace />;
  }

  return children;
}

// In your router
<Route
  path="/beta"
  element={
    <ProtectedRoute>
      <BetaFeature />
    </ProtectedRoute>
  }
/>
```

### Performance Considerations

#### Avoid Inline Context Objects

```javascript
// ❌ BAD - Creates new object on every render
function BadExample() {
  const { enabled } = useFeatureFlag('flag', {
    user: { id: '123' }  // New object every render!
  });
}

// ✅ GOOD - Memoize or define outside component
function GoodExample({ userId }) {
  const context = useMemo(() => ({
    user: { id: userId }
  }), [userId]);

  const { enabled } = useFeatureFlag('flag', context);
}

// ✅ BETTER - Pass stable reference
function BetterExample() {
  const user = useUser();  // Stable reference from context
  const context = useMemo(() => ({
    user: { id: user.id }
  }), [user.id]);

  const { enabled } = useFeatureFlag('flag', context);
}
```

#### Cleanup

The hooks automatically clean up event listeners when components unmount. No manual cleanup needed!

### Troubleshooting

#### Hook returns default values

**Problem:** `isReady` is always `false` and `enabled` is always the default value.

**Solution:** Make sure you called `initToggleCraft()` before using hooks:

```javascript
// ❌ Wrong - hooks used before init
function App() {
  const { enabled } = useFeatureFlag('test');  // Won't work!

  useEffect(() => {
    initToggleCraft({ sdkKey: '...' });  // Too late
  }, []);
}

// ✅ Correct - init before component tree
initToggleCraft({ sdkKey: '...' });

function App() {
  const { enabled } = useFeatureFlag('test');  // Works!
}
```

#### Context changes not triggering updates

**Problem:** Flag doesn't re-evaluate when context changes.

**Solution:** Make sure context is properly memoized or passed as a stable reference. The hooks use `JSON.stringify()` to detect context changes.

### API Reference

#### `initToggleCraft(config)`

Initialize the ToggleCraft client. Call once at app startup.

**Parameters:**
- `config.sdkKey` (string, required) - Your SDK key
- `config.debug` (boolean, optional) - Enable debug logging

**Returns:** `ToggleCraftClient` instance

#### `useFeatureFlag(flagKey, context, defaultValue)`

Hook for boolean feature flags.

**Parameters:**
- `flagKey` (string, required) - Flag identifier
- `context` (object, optional) - Evaluation context
- `defaultValue` (boolean, optional) - Default value (default: false)

**Returns:** `{ enabled: boolean, isReady: boolean }`

#### `useVariant(flagKey, context, defaultVariant)`

Hook for multivariate flags.

**Parameters:**
- `flagKey` (string, required) - Flag identifier
- `context` (object, optional) - Evaluation context
- `defaultVariant` (string|null, optional) - Default variant (default: null)

**Returns:** `{ variant: string|null, isReady: boolean }`

#### `usePercentageFlag(flagKey, context, defaultValue)`

Hook for percentage rollout flags.

**Parameters:**
- `flagKey` (string, required) - Flag identifier
- `context` (object with user.id, required) - Must include `user.id` for consistent hashing
- `defaultValue` (boolean, optional) - Default value (default: false)

**Returns:** `{ inPercentage: boolean, isReady: boolean }`

#### `useAllFlags()`

Hook to get all available flag keys.

**Returns:** `{ flagKeys: string[], isReady: boolean }`

---

## Vue 3

Production-ready Vue 3 composables with reactivity, automatic cleanup, and TypeScript support.

### Installation

```bash
npm install @togglecraft/js-sdk vue@^3
```

### Setup

#### 1. Download the composables file

```bash
# Download from GitHub (examples not included in npm package)
curl -o src/composables/useToggleCraft.js https://raw.githubusercontent.com/togglecraft/js-sdk/main/examples/frameworks/vue/useToggleCraft.js
```

#### 2. Initialize the client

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

### Basic Usage

#### Boolean Flags (Options API)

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

#### Boolean Flags (Composition API / script setup)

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

#### Multivariate Flags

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

#### Percentage Rollouts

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

#### Reactive Context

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

#### Access All Flags (Debug/Admin)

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

### Advanced Patterns

#### Conditional Rendering with Suspense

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

#### Using with Pinia Store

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

#### Vue Router Integration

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

#### Component Wrapper for Feature Flags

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

### Performance Considerations

#### Reactive Context Objects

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

#### Cleanup

The composables automatically clean up event listeners when components are unmounted. No manual cleanup needed!

### TypeScript Support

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

### Troubleshooting

#### Composable returns default values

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

#### Context changes not triggering updates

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

### API Reference

#### `initToggleCraft(config)`

Initialize the ToggleCraft client. Call once in `main.js`.

**Parameters:**
- `config.sdkKey` (string, required) - Your SDK key
- `config.debug` (boolean, optional) - Enable debug logging

**Returns:** `ToggleCraftClient` instance

#### `useFeatureFlag(flagKey, context, defaultValue)`

Composable for boolean feature flags.

**Parameters:**
- `flagKey` (string | Ref\<string\>, required) - Flag identifier (can be reactive)
- `context` (object | Ref\<object\>, optional) - Evaluation context (can be reactive)
- `defaultValue` (boolean, optional) - Default value (default: false)

**Returns:** `{ enabled: Ref<boolean>, isReady: Ref<boolean> }`

#### `useVariant(flagKey, context, defaultVariant)`

Composable for multivariate flags.

**Parameters:**
- `flagKey` (string | Ref\<string\>, required) - Flag identifier
- `context` (object | Ref\<object\>, optional) - Evaluation context
- `defaultVariant` (string|null, optional) - Default variant (default: null)

**Returns:** `{ variant: Ref<string|null>, isReady: Ref<boolean> }`

#### `usePercentageFlag(flagKey, context, defaultValue)`

Composable for percentage rollout flags.

**Parameters:**
- `flagKey` (string | Ref\<string\>, required) - Flag identifier
- `context` (object with user.id | Ref\<object\>, required) - Must include `user.id` for consistent hashing
- `defaultValue` (boolean, optional) - Default value (default: false)

**Returns:** `{ inPercentage: Ref<boolean>, isReady: Ref<boolean> }`

#### `useAllFlags()`

Composable to get all available flag keys.

**Returns:** `{ flagKeys: Ref<string[]>, isReady: Ref<boolean> }`

---

## Other Frameworks

### Angular

Coming soon! In the meantime, you can use the vanilla JavaScript SDK:

```typescript
import { ToggleCraftClient } from '@togglecraft/js-sdk';

@Injectable({
  providedIn: 'root'
})
export class FeatureFlagService {
  private client: ToggleCraftClient;

  constructor() {
    this.client = new ToggleCraftClient({
      sdkKey: environment.togglecraftSdkKey
    });
    this.client.connect();
  }

  isEnabled(flagKey: string, context?: any): boolean {
    return this.client.isEnabled(flagKey, context);
  }
}
```

### Svelte

Coming soon! In the meantime, you can use the vanilla JavaScript SDK with Svelte stores:

```javascript
import { writable } from 'svelte/store';
import { ToggleCraftClient } from '@togglecraft/js-sdk';

const client = new ToggleCraftClient({
  sdkKey: 'your-sdk-key'
});

export const flags = writable({});

client.on('flagsUpdated', (newFlags) => {
  flags.set(newFlags);
});

client.connect();

export { client };
```

---

## Related Documentation

- [API Reference](API.md) - Complete API documentation
- [Advanced Features](ADVANCED.md) - Connection pooling, rollout stages, custom configuration
- [Troubleshooting](TROUBLESHOOTING.md) - Common issues and solutions
- [Main README](../README.md) - Getting started guide

# React Integration for ToggleCraft

Production-ready React hooks for seamless ToggleCraft feature flag integration.

## Quick Start

### 1. Install SDK

```bash
npm install @togglecraft/js-sdk react
```

### 2. Download hooks file

```bash
# Download from GitHub (examples not included in npm package)
curl -o src/hooks/useToggleCraft.js https://raw.githubusercontent.com/togglecraft/js-sdk/main/examples/frameworks/react/useToggleCraft.js
```

### 3. Initialize client

```javascript
// App.jsx
import { initToggleCraft } from './hooks/useToggleCraft';

initToggleCraft({
  sdkKey: import.meta.env.VITE_TOGGLECRAFT_SDK_KEY
});

function App() {
  return <YourApp />;
}
```

### 4. Use in components

```jsx
import { useFeatureFlag } from './hooks/useToggleCraft';

function MyComponent() {
  const { enabled, isReady } = useFeatureFlag('new-feature', {
    user: { id: currentUser.id }
  });

  if (!isReady) return <Loading />;
  return enabled ? <NewFeature /> : <OldFeature />;
}
```

## Available Hooks

- **`useFeatureFlag(flagKey, context?, defaultValue?)`** - Boolean flags
- **`useVariant(flagKey, context?, defaultVariant?)`** - Multivariate flags
- **`usePercentageFlag(flagKey, context?, defaultValue?)`** - Percentage rollouts
- **`useAllFlags()`** - Get all flag keys (for debug/admin UIs)

## More Examples

### Multivariate Flags

```jsx
import { useVariant } from './hooks/useToggleCraft';

function PricingPage() {
  const { variant, isReady } = useVariant('pricing-test', {
    user: { id: currentUser.id }
  });

  if (!isReady) return <Loading />;

  switch (variant) {
    case 'variant-a': return <PricingTableA />;
    case 'variant-b': return <PricingTableB />;
    default: return <DefaultPricing />;
  }
}
```

### Percentage Rollouts

```jsx
import { usePercentageFlag } from './hooks/useToggleCraft';

function BetaFeature() {
  const { inPercentage, isReady } = usePercentageFlag('gradual-rollout', {
    user: { id: currentUser.id }
  });

  if (!isReady) return <Loading />;
  return inPercentage ? <NewUI /> : <LegacyUI />;
}
```

## Performance Tip

Memoize context to avoid unnecessary re-renders:

```jsx
const context = useMemo(() => ({
  user: { id: currentUser.id }
}), [currentUser.id]);

const { enabled } = useFeatureFlag('my-flag', context);
```

## Complete Documentation

For comprehensive guides including:
- Advanced patterns (React Router integration, TypeScript, combining flags)
- Performance optimization
- Troubleshooting
- Full API reference

**[📖 View Full React Integration Guide →](../../../docs/FRAMEWORKS.md#react)**

## Related Documentation

- [Main README](../../../README.md) - SDK getting started
- [API Reference](../../../docs/API.md) - Complete API docs
- [Troubleshooting](../../../docs/TROUBLESHOOTING.md) - Common issues

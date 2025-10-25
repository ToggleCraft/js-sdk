# React Integration for ToggleCraft

Custom React hooks for seamless ToggleCraft feature flag integration.

## Installation

```bash
npm install @togglecraft/js-sdk react
```

## Setup

### 1. Copy the hooks file

Copy `useToggleCraft.js` to your project:

```bash
cp examples/frameworks/react/useToggleCraft.js src/hooks/useToggleCraft.js
```

### 2. Initialize the client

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

## Usage Examples

### Boolean Flags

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

### Multivariate Flags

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

### Percentage Rollouts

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

### Access All Flags (Debug/Admin)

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

## Advanced Patterns

### Conditional Rendering with Loading States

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

### Using with TypeScript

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

### Combining Multiple Flags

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

### React Router Integration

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

## Performance Considerations

### Avoid Inline Context Objects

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

### Cleanup

The hooks automatically clean up event listeners when components unmount. No manual cleanup needed!

## Troubleshooting

### Hook returns default values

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

### Context changes not triggering updates

**Problem:** Flag doesn't re-evaluate when context changes.

**Solution:** Make sure context is properly memoized or passed as a stable reference. The hooks use `JSON.stringify()` to detect context changes.

## API Reference

### `initToggleCraft(config)`

Initialize the ToggleCraft client. Call once at app startup.

**Parameters:**
- `config.sdkKey` (string, required) - Your SDK key
- `config.debug` (boolean, optional) - Enable debug logging

**Returns:** `ToggleCraftClient` instance

### `useFeatureFlag(flagKey, context, defaultValue)`

Hook for boolean feature flags.

**Parameters:**
- `flagKey` (string, required) - Flag identifier
- `context` (object, optional) - Evaluation context
- `defaultValue` (boolean, optional) - Default value (default: false)

**Returns:** `{ enabled: boolean, isReady: boolean }`

### `useVariant(flagKey, context, defaultVariant)`

Hook for multivariate flags.

**Parameters:**
- `flagKey` (string, required) - Flag identifier
- `context` (object, optional) - Evaluation context
- `defaultVariant` (string|null, optional) - Default variant (default: null)

**Returns:** `{ variant: string|null, isReady: boolean }`

### `usePercentageFlag(flagKey, context, defaultValue)`

Hook for percentage rollout flags.

**Parameters:**
- `flagKey` (string, required) - Flag identifier
- `context` (object with user.id, required) - Must include `user.id` for consistent hashing
- `defaultValue` (boolean, optional) - Default value (default: false)

**Returns:** `{ inPercentage: boolean, isReady: boolean }`

### `useAllFlags()`

Hook to get all available flag keys.

**Returns:** `{ flagKeys: string[], isReady: boolean }`

## License

MIT

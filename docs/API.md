# API Reference

Complete API documentation for the ToggleCraft JavaScript SDK.

## Table of Contents

- [Client Configuration](#client-configuration)
- [Client Methods](#client-methods)
- [Event Handling](#event-handling)
- [Evaluation Context](#evaluation-context)
- [Flag Types](#flag-types)

## Client Configuration

### ToggleCraftClient(config)

Create a new ToggleCraft client instance.

```javascript
const client = new ToggleCraftClient(config);
```

#### Configuration Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `sdkKey` | string | **required** | Your SDK key from ToggleCraft dashboard |
| `enableCache` | boolean | `true` | Enable flag caching |
| `cacheAdapter` | string | `'memory'` | Cache adapter: `'memory'` or `'localStorage'` |
| `cacheTTL` | number | `300000` | Cache TTL in milliseconds (5 minutes) |
| `reconnectInterval` | number | `1000` | Initial reconnect interval in ms |
| `maxReconnectInterval` | number | `30000` | Maximum reconnect interval for exponential backoff |
| `maxReconnectAttempts` | number | `10` | Max fast reconnection attempts before slow mode |
| `slowReconnectInterval` | number | `60000` | Slow reconnection interval after max attempts |
| `shareConnection` | boolean | `true` | Share SSE connections between instances |
| `connectionPoolKey` | string | `undefined` | Custom connection pool key (advanced use only) |
| `enableRolloutStagePolling` | boolean | `true` | Enable automatic rollout stage checking |
| `rolloutStageCheckInterval` | number | `60000` | Interval for checking rollout stages in ms |
| `fetchJitter` | number | `1500` | Maximum jitter in ms for fetch requests |
| `debug` | boolean | `false` | Enable debug logging |

#### Example

```javascript
const client = new ToggleCraftClient({
  // Required
  sdkKey: 'your-sdk-key',

  // Optional - Caching
  enableCache: true,
  cacheAdapter: 'localStorage',
  cacheTTL: 300000,

  // Optional - Connection
  reconnectInterval: 1000,
  maxReconnectInterval: 30000,
  shareConnection: true,

  // Optional - Debugging
  debug: true
});
```

## Client Methods

### Connection Methods

#### `connect(): Promise<void>`

Connect to the SSE server and retrieve initial flags.

```javascript
await client.connect();
```

**Returns:** Promise that resolves when connected

**Throws:** Error if connection fails

---

#### `disconnect(): void`

Disconnect from the SSE server.

```javascript
client.disconnect();
```

---

#### `reconnect(): Promise<void>`

Manually reconnect to the SSE server.

```javascript
await client.reconnect();
```

**Returns:** Promise that resolves when reconnected

---

#### `isConnected(): boolean`

Check if connected to SSE server.

```javascript
if (client.isConnected()) {
  console.log('Connected to SSE');
}
```

**Returns:** `true` if connected, `false` otherwise

---

#### `isReady(): boolean`

Check if the client is ready with flags loaded.

```javascript
if (client.isReady()) {
  console.log('Flags are loaded');
}
```

**Returns:** `true` if ready, `false` otherwise

---

#### `waitForReady(timeout?: number): Promise<void>`

Wait for the client to be ready with flags loaded.

```javascript
// Wait up to 5 seconds
await client.waitForReady(5000);

// Wait indefinitely (not recommended)
await client.waitForReady();
```

**Parameters:**
- `timeout` (optional) - Timeout in milliseconds (default: 5000)

**Returns:** Promise that resolves when ready

**Throws:** Error if timeout is reached

---

### Flag Evaluation Methods

#### `isEnabled(flagKey, context?, defaultValue?): boolean`

Evaluate a boolean feature flag.

```javascript
const isEnabled = client.isEnabled('dark-mode', {
  user: { id: '123', email: 'user@example.com' }
}, false);
```

**Parameters:**
- `flagKey` (string, required) - The flag identifier
- `context` (object, optional) - Evaluation context with user/request/device data
- `defaultValue` (boolean, optional) - Default value if flag doesn't exist (default: `false`)

**Returns:** Boolean indicating if flag is enabled

---

#### `getVariant(flagKey, context?, defaultVariant?): string | null`

Get the variant for a multivariate flag.

```javascript
const variant = client.getVariant('button-color', context, 'blue');
// Returns: 'red', 'green', 'blue', etc.
```

**Parameters:**
- `flagKey` (string, required) - The flag identifier
- `context` (object, optional) - Evaluation context
- `defaultVariant` (string|null, optional) - Default variant if flag doesn't exist (default: `null`)

**Returns:** Variant key as string, or `null` if not found

---

#### `isInPercentage(flagKey, context?, defaultValue?): boolean`

Check if user is included in percentage rollout.

```javascript
const isIncluded = client.isInPercentage('new-algorithm', {
  user: { id: '123' }  // user.id required for consistent hashing
}, false);
```

**Parameters:**
- `flagKey` (string, required) - The flag identifier
- `context` (object, optional) - Evaluation context (recommended to include `user.id` for consistent hashing)
- `defaultValue` (boolean, optional) - Default value if flag doesn't exist (default: `false`)

**Returns:** Boolean indicating if user is in rollout percentage

**Note:** For consistent hash-based bucketing across evaluations, provide `context.user.id`. Falls back to `user.email` or random value if not provided

---

#### `getPercentage(flagKey): number | null`

Get the current percentage value of a rollout flag.

```javascript
const percentage = client.getPercentage('gradual-rollout');
// Returns: 25 (meaning 25% rollout)
```

**Parameters:**
- `flagKey` (string, required) - The flag identifier

**Returns:** Number between 0-100, or `null` if flag doesn't exist

---

#### `evaluate(flagKey, context?, defaultValue?): any`

Generic evaluation method that works with any flag type.

```javascript
const result = client.evaluate('any-flag', context, defaultValue);
```

**Parameters:**
- `flagKey` (string, required) - The flag identifier
- `context` (object, optional) - Evaluation context
- `defaultValue` (any, optional) - Default value if flag doesn't exist

**Returns:** Flag value (type depends on flag type)

---

### Flag Metadata Methods

#### `getAllFlagKeys(): string[]`

Get all available flag keys.

```javascript
const flags = client.getAllFlagKeys();
// Returns: ['feature-1', 'feature-2', ...]
```

**Returns:** Array of flag key strings

---

#### `getFlagMetadata(flagKey): object | null`

Get metadata about a specific flag.

```javascript
const metadata = client.getFlagMetadata('my-flag');
// Returns: { type: 'boolean', enabled: true, ... }
```

**Parameters:**
- `flagKey` (string, required) - The flag identifier

**Returns:** Flag metadata object, or `null` if flag doesn't exist

**Metadata structure:**
```javascript
{
  type: 'boolean' | 'multivariate' | 'percentage',
  enabled: boolean,
  // Additional fields depending on type
  variants?: Array,          // multivariate flags only
  defaultVariant?: string,   // multivariate flags only
  percentage?: number        // percentage flags only
}
```

---

#### `hasFlag(flagKey): boolean`

Check if a flag exists.

```javascript
if (client.hasFlag('my-feature')) {
  console.log('Flag exists');
}
```

**Parameters:**
- `flagKey` (string, required) - The flag identifier

**Returns:** `true` if flag exists, `false` otherwise

---

### Utility Methods

#### `destroy(): void`

Clean up resources and disconnect.

```javascript
client.destroy();
```

**Use case:** Call when shutting down application or unmounting components

```javascript
// In Node.js
process.on('SIGTERM', () => {
  client.destroy();
  process.exit(0);
});

// In React
useEffect(() => {
  return () => client.destroy();
}, []);
```

---

## Event Handling

The client extends an event emitter pattern for real-time updates.

### Events

| Event | Payload | Description |
|-------|---------|-------------|
| `ready` | none | Fired when client is ready with initial flags |
| `flagsUpdated` | `flags` (object) | Fired when flags are updated |
| `rolloutStageChanged` | `data` (object) | Fired when scheduled rollout stages transition |
| `error` | `error` (Error) | Fired on errors |
| `disconnected` | none | Fired when disconnected from server |
| `reconnecting` | none | Fired when attempting to reconnect |

### Event Methods

#### `on(event, callback): void`

Add an event listener.

```javascript
client.on('flagsUpdated', (flags) => {
  console.log('Flags updated:', flags);
});
```

**Parameters:**
- `event` (string, required) - Event name
- `callback` (function, required) - Callback function

---

#### `once(event, callback): void`

Add a one-time event listener (automatically removed after first call).

```javascript
client.once('ready', () => {
  console.log('Client is ready!');
});
```

**Parameters:**
- `event` (string, required) - Event name
- `callback` (function, required) - Callback function

---

#### `off(event, callback): void`

Remove an event listener.

```javascript
const handler = (flags) => console.log('Flags updated');
client.on('flagsUpdated', handler);

// Later...
client.off('flagsUpdated', handler);
```

**Parameters:**
- `event` (string, required) - Event name
- `callback` (function, required) - Callback function to remove

---

### Event Examples

#### Ready Event

```javascript
client.on('ready', () => {
  console.log('Client is ready with flags loaded');
  // Safe to start evaluating flags
});
```

#### Flags Updated Event

```javascript
client.on('flagsUpdated', (flags) => {
  console.log(`Received ${Object.keys(flags).length} flags`);
  // Flags have been updated in real-time
  // Re-evaluate or update UI
});
```

#### Rollout Stage Changed Event

```javascript
client.on('rolloutStageChanged', (data) => {
  console.log('Rollout stages changed at:', data.timestamp);

  data.flags.forEach(flag => {
    console.log(`${flag.key}: ${flag.oldPercentage}% → ${flag.newPercentage}%`);
  });

  // Re-evaluate percentage flags or refresh UI
});
```

**Data structure:**
```javascript
{
  timestamp: '2024-01-15T10:30:00Z',
  flags: [
    {
      key: 'gradual-rollout',
      oldPercentage: 25,
      newPercentage: 50
    }
  ]
}
```

#### Error Event

```javascript
client.on('error', (error) => {
  console.error('ToggleCraft error:', error.message);
  // Log to error tracking service
  Sentry.captureException(error);
});
```

#### Disconnected Event

```javascript
client.on('disconnected', () => {
  console.log('Disconnected from server - using cached flags');
  // Show offline indicator
  showOfflineBanner();
});
```

#### Reconnecting Event

```javascript
client.on('reconnecting', () => {
  console.log('Attempting to reconnect...');
  // Show reconnecting indicator
  showReconnectingSpinner();
});
```

---

## Evaluation Context

The context object provides data for targeting rules. You can include any attributes needed for your targeting logic.

### Context Structure

```javascript
const context = {
  user: {
    // Standard user properties
    id: 'user-123',              // Recommended for consistent evaluation
    email: 'user@example.com',
    name: 'John Doe',
    plan: 'premium',
    created_at: '2023-01-01',

    // Custom user properties
    role: 'admin',
    company_id: 'acme-corp',
    subscription_tier: 'enterprise',
    beta_tester: true,
    experiment_group: 'variant_a'
  },
  request: {
    ip: '192.168.1.1',
    country: 'US',
    region: 'CA',
    user_agent: 'Mozilla/5.0...',
    referer: 'https://example.com'
  },
  device: {
    type: 'mobile',
    os: 'iOS',
    browser: 'Safari',
    version: '15.0'
  },
  custom: {
    // Any custom attributes
    feature_group: 'beta',
    ab_test_bucket: 'A'
  }
};
```

### Context Best Practices

1. **Always include `user.id`** for consistent evaluation and percentage rollouts
2. **Add custom properties freely** - the SDK evaluates all attributes
3. **Use dot notation** for nested properties (e.g., `user.role`, `device.type`)
4. **Keep context consistent** across evaluations for the same user/session

### Example: Browser Context

```javascript
const context = {
  user: {
    id: currentUser.id,
    email: currentUser.email,
    plan: currentUser.subscription.plan
  },
  device: {
    type: isMobile() ? 'mobile' : 'desktop',
    os: navigator.platform,
    browser: detectBrowser()
  }
};
```

### Example: Server Context (Node.js)

```javascript
const context = {
  user: {
    id: req.user.id,
    email: req.user.email,
    role: req.user.role
  },
  request: {
    ip: req.ip,
    country: req.headers['cf-ipcountry'], // Cloudflare
    user_agent: req.headers['user-agent']
  }
};
```

---

## Flag Types

### Boolean Flags

Simple on/off feature toggles.

**Use cases:**
- Feature switches
- Kill switches
- A/B tests (simple variant)
- Maintenance mode

**Example:**
```javascript
if (client.isEnabled('maintenance-mode', context)) {
  showMaintenancePage();
} else {
  showApplication();
}
```

---

### Multivariate Flags

A/B/n testing with multiple variants.

**Use cases:**
- A/B/n experiments
- Algorithm selection
- UI variations
- Multi-variant tests

**Example:**
```javascript
const checkoutFlow = client.getVariant('checkout-flow', context);

switch (checkoutFlow) {
  case 'one-page':
    renderOnePageCheckout();
    break;
  case 'multi-step':
    renderMultiStepCheckout();
    break;
  case 'express':
    renderExpressCheckout();
    break;
  default:
    renderDefaultCheckout();
}
```

**Metadata structure:**
```javascript
{
  type: 'multivariate',
  enabled: true,
  defaultVariant: 'control',
  variants: [
    { key: 'control', name: 'Control' },
    { key: 'variant-a', name: 'Variant A' },
    { key: 'variant-b', name: 'Variant B' }
  ],
  weights: {
    'control': 34,
    'variant-a': 33,
    'variant-b': 33
  }
}
```

---

### Percentage Rollout Flags

Gradual feature rollouts based on consistent hashing.

**Use cases:**
- Gradual rollouts
- Canary releases
- Staged deployments
- Progressive feature releases

**Example:**
```javascript
if (client.isInPercentage('new-search-algorithm', context)) {
  useNewSearchAlgorithm();
} else {
  useLegacySearchAlgorithm();
}

// Check current rollout percentage
const percentage = client.getPercentage('new-search-algorithm');
console.log(`Currently rolled out to ${percentage}% of users`);
```

**Features:**
- **Consistent hashing** - Same user always gets same result
- **Scheduled stages** - Automatic percentage increases over time
- **Requires `user.id`** - For consistent bucketing

**Metadata structure:**
```javascript
{
  type: 'percentage',
  enabled: true,
  percentage: 25,  // Current percentage
  rollout_stages: [
    { percentage: 10, start_at: '2024-01-01T00:00:00Z' },
    { percentage: 25, start_at: '2024-01-02T00:00:00Z' },
    { percentage: 50, start_at: '2024-01-05T00:00:00Z' },
    { percentage: 100, start_at: '2024-01-10T00:00:00Z' }
  ]
}
```

---

## Express Middleware Example

```javascript
import { ToggleCraftClient } from '@togglecraft/js-sdk';

const flagClient = new ToggleCraftClient({
  sdkKey: process.env.TOGGLECRAFT_SDK_KEY
});

// Initialize on startup
await flagClient.connect();

// Middleware
function featureFlag(flagKey) {
  return (req, res, next) => {
    const context = {
      user: req.user,
      request: {
        ip: req.ip,
        user_agent: req.get('user-agent')
      }
    };

    req.featureFlags = req.featureFlags || {};
    req.featureFlags[flagKey] = flagClient.isEnabled(flagKey, context);
    next();
  };
}

// Usage
app.get('/api/data',
  featureFlag('new-api-version'),
  (req, res) => {
    if (req.featureFlags['new-api-version']) {
      res.json({ version: 'v2', data: newData });
    } else {
      res.json({ version: 'v1', data: legacyData });
    }
  }
);
```

---

## TypeScript Support

The SDK includes full TypeScript definitions:

```typescript
import { ToggleCraftClient, EvaluationContext } from '@togglecraft/js-sdk';

interface User {
  id: string;
  email: string;
  plan: 'free' | 'pro' | 'enterprise';
}

const client = new ToggleCraftClient({
  sdkKey: process.env.TOGGLECRAFT_SDK_KEY!
});

const context: EvaluationContext = {
  user: {
    id: user.id,
    email: user.email,
    plan: user.plan
  }
};

const isEnabled: boolean = client.isEnabled('premium-feature', context);
const variant: string | null = client.getVariant('checkout-flow', context);
```

---

## Related Documentation

- [Advanced Features](ADVANCED.md) - Connection pooling, rollout stages, custom configuration
- [Framework Integration](FRAMEWORKS.md) - React and Vue 3 guides
- [Troubleshooting](TROUBLESHOOTING.md) - Common issues and solutions
- [Main README](../README.md) - Getting started guide

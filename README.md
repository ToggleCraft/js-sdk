# ToggleCraft JavaScript SDK

A lightweight, real-time feature flag SDK for JavaScript applications. Zero dependencies, full TypeScript support, and works in both browser and Node.js environments.

## Features

- 🚀 **Real-time Updates** - Instant flag changes via Server-Sent Events (SSE)
- 💾 **Smart Caching** - Local storage and memory caching with TTL support
- 🎯 **Advanced Targeting** - Complex rules with multiple conditions
- 📦 **Zero Dependencies** - Lightweight and fast
- 🔒 **Type Safe** - Full JSDoc type definitions
- 🌐 **Universal** - Works in browsers and Node.js
- ♻️ **Auto-reconnection** - Resilient connection handling
- 🔌 **Offline Support** - Cached flags work without connection

## Bundle Size

ToggleCraft SDK is designed to be **extremely lightweight** with zero production dependencies:

| Format | Size (Unminified) | Size (Minified) | Size (Gzipped) |
|--------|-------------------|-----------------|----------------|
| Full SDK | 73 KB | 27 KB | **7.5 KB** |

### Comparison with Competitors

| SDK | Bundle Size (Gzipped) | Difference |
|-----|----------------------|------------|
| **ToggleCraft** | **7.5 KB** | - |
| LaunchDarkly JS SDK | ~52 KB | **7x larger** |
| Split.io SDK | ~68 KB | **9x larger** |
| Unleash Proxy Client | ~15 KB | **2x larger** |

### Individual Module Sizes (Gzipped)

Perfect for tree-shaking! Import only what you need:

| Module | Size (Gzipped) | Purpose |
|--------|----------------|---------|
| `client.js` | 2.7 KB | Main client implementation |
| `sse-connection.js` | 1.8 KB | Server-Sent Events connection |
| `shared-sse-connection.js` | 1.1 KB | Connection pooling |
| `evaluator.js` | 1.1 KB | Flag evaluation logic |
| `cache.js` | 1.0 KB | Caching adapters |
| `utils.js` | 0.7 KB | Utility functions |
| `connection-pool.js` | 0.6 KB | Connection management |

### Performance Impact

- **Initial load:** ~10ms to parse and execute
- **Memory footprint:**
  - 2-5 MB (idle)
  - 3-8 MB (with 1000 flags loaded)
- **Flag evaluation:** < 1ms (local, no network calls)

### Tree-Shaking Support

The SDK fully supports tree-shaking when using modern bundlers (Webpack, Rollup, Vite, esbuild):

```javascript
// Import only what you need - unused code will be eliminated
import { ToggleCraftClient } from '@togglecraft/js-sdk';

// Other exports (types, cache adapters, etc.) will be tree-shaken if not used
```

## Installation

### NPM / Yarn

```bash
npm install @togglecraft/js-sdk

# or

yarn add @togglecraft/js-sdk
```

### CDN

```html
<script type="module">
  import ToggleCraftClient from 'https://cdn.jsdelivr.net/npm/@togglecraft/js-sdk/src/index.js';
</script>
```

## Requirements

### System Requirements

- **Node.js 14.0+** for ES Modules support
- **Browser with native EventSource support** (Chrome 61+, Firefox 60+, Safari 11+, Edge 79+)
- For Node.js environments, install the `eventsource` package for SSE support:
  ```bash
  npm install eventsource
  ```

### CommonJS Projects

This SDK is **ESM-only** (ES Modules). If you're using CommonJS (older Node.js projects with `require()`), you have two options:

#### Option 1: Use Dynamic Import (Recommended)

```javascript
// ❌ Won't work
const { ToggleCraftClient } = require('@togglecraft/js-sdk');

// ✅ Use dynamic import instead
async function setupClient() {
  const { ToggleCraftClient } = await import('@togglecraft/js-sdk');
  const client = new ToggleCraftClient({
    sdkKey: 'your-sdk-key'
  });
  return client;
}

// Usage
setupClient().then(client => {
  // Use client here
});
```

#### Option 2: Migrate to ES Modules

Add `"type": "module"` to your `package.json`:

```json
{
  "type": "module"
}
```

Then use standard ESM imports:

```javascript
// your-file.mjs or your-file.js (with "type": "module")
import { ToggleCraftClient } from '@togglecraft/js-sdk';

const client = new ToggleCraftClient({
  sdkKey: 'your-sdk-key'
});
```

## Quick Start

### Browser

```javascript
import { ToggleCraftClient } from '@togglecraft/js-sdk';

// Initialize client
const client = new ToggleCraftClient({
  sdkKey: 'your-sdk-key',
  enableCache: true,
  cacheAdapter: 'localStorage'
});

// Connect and wait for flags
await client.connect();
await client.waitForReady();

// Evaluate boolean flag
if (client.isEnabled('new-feature', { user: currentUser })) {
  // Feature is enabled
}

// Get multivariate flag variant
const variant = client.getVariant('checkout-flow', { user: currentUser });

// Check percentage rollout
if (client.isInPercentage('gradual-rollout', { user: currentUser })) {
  // User is in the rollout percentage
}
```

### Node.js

```javascript
import { ToggleCraftClient } from '@togglecraft/js-sdk';

const client = new ToggleCraftClient({
  sdkKey: 'your-sdk-key',
  enableCache: true,
  cacheAdapter: 'memory' // Use memory cache in Node.js
});

await client.connect();

// Use in your application logic
if (client.isEnabled('feature-flag', context)) {
  // Feature enabled logic
}
```

## Configuration Options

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

**Example:**

```javascript
const client = new ToggleCraftClient({
  // Required
  sdkKey: 'your-sdk-key',              // Your SDK key from dashboard

  // Optional - Caching
  enableCache: true,
  cacheAdapter: 'localStorage',        // Use localStorage in browser
  cacheTTL: 300000,                    // 5 minutes

  // Optional - Connection
  reconnectInterval: 1000,
  maxReconnectInterval: 30000,
  shareConnection: true,

  // Optional - Debugging
  debug: true                          // Enable for troubleshooting
});
```

The SDK automatically connects to the production ToggleCraft servers. No server URL configuration is needed.

## API Reference

### Client Methods

#### `connect(): Promise<void>`
Connect to the SSE server and retrieve initial flags.

```javascript
await client.connect();
```

#### `disconnect(): void`
Disconnect from the SSE server.

```javascript
client.disconnect();
```

#### `isEnabled(flagKey, context?, defaultValue?): boolean`
Evaluate a boolean feature flag.

```javascript
const isEnabled = client.isEnabled('dark-mode', {
  user: { id: '123', email: 'user@example.com' }
}, false);
```

#### `getVariant(flagKey, context?, defaultVariant?): string | null`
Get the variant for a multivariate flag.

```javascript
const variant = client.getVariant('button-color', context, 'blue');
// Returns: 'red', 'green', 'blue', etc.
```

#### `isInPercentage(flagKey, context?, defaultValue?): boolean`
Check if user is in percentage rollout.

```javascript
const isIncluded = client.isInPercentage('new-algorithm', context, false);
```

#### `getPercentage(flagKey): number | null`
Get the current percentage value of a rollout flag.

```javascript
const percentage = client.getPercentage('gradual-rollout');
// Returns: 25 (meaning 25% rollout)
```

#### `evaluate(flagKey, context?, defaultValue?): any`
Generic evaluation method that works with any flag type.

```javascript
const result = client.evaluate('any-flag', context, defaultValue);
```

#### `waitForReady(timeout?): Promise<void>`
Wait for the client to be ready with flags loaded.

```javascript
await client.waitForReady(5000); // 5 second timeout
```

#### `getAllFlagKeys(): string[]`
Get all available flag keys.

```javascript
const flags = client.getAllFlagKeys();
// Returns: ['feature-1', 'feature-2', ...]
```

#### `getFlagMetadata(flagKey): object | null`
Get metadata about a specific flag.

```javascript
const metadata = client.getFlagMetadata('my-flag');
// Returns: { type: 'boolean', enabled: true, ... }
```

#### `hasFlag(flagKey): boolean`
Check if a flag exists.

```javascript
if (client.hasFlag('my-feature')) {
  // Flag exists
}
```

#### `isReady(): boolean`
Check if the client is ready with flags loaded.

```javascript
if (client.isReady()) {
  // Client has flags
}
```

#### `isConnected(): boolean`
Check if SSE connection is active.

```javascript
if (client.isConnected()) {
  // SSE is connected
}
```

### Event Handling

The client extends an event emitter pattern for real-time updates.

#### Events

- `ready` - Fired when client is ready with initial flags
- `flagsUpdated` - Fired when flags are updated
- `rolloutStageChanged` - Fired when scheduled rollout stages transition
- `error` - Fired on errors
- `disconnected` - Fired when disconnected from server
- `reconnecting` - Fired when attempting to reconnect

```javascript
// Add event listener
client.on('flagsUpdated', (flags) => {
  console.log('Flags updated:', flags);
});

// Listen for rollout stage changes
client.on('rolloutStageChanged', (data) => {
  console.log('Rollout stages changed:', data.flags);
  // data.flags: [{ key: 'flag-name', oldPercentage: 25, newPercentage: 50 }]
  // data.timestamp: ISO timestamp
});

// One-time listener
client.once('ready', () => {
  console.log('Client is ready!');
});

// Remove listener
client.off('flagsUpdated', handler);
```

## Evaluation Context

The context object provides data for rule evaluation. ToggleCraft uses three main categories:

- **`user`** - Properties about the user/account
- **`request`** - Properties about the HTTP request
- **`device`** - Properties about the client device

```javascript
const context = {
  user: {
    // Standard user properties
    id: 'user-123',
    email: 'user@example.com',
    name: 'John Doe',
    plan: 'premium',
    created_at: '2023-01-01',

    // Custom user properties (any attributes you need)
    role: 'admin',
    company_id: 'acme-corp',
    subscription_tier: 'enterprise',
    beta_tester: true,
    experiment_group: 'variant_a'
  },
  request: {
    // Request properties
    ip: '192.168.1.1',
    country: 'US',
    region: 'CA',
    user_agent: 'Mozilla/5.0...',
    referer: 'https://example.com'
  },
  device: {
    // Device properties
    type: 'mobile',
    os: 'iOS',
    browser: 'Safari',
    version: '15.0'
  }
};
```

**Note:** You can add any custom properties to `user`, `request`, or `device` objects. The SDK evaluates all properties using dot notation (e.g., `user.role`, `request.country`, `device.os`).

## Flag Types

### Boolean Flags
Simple on/off flags for enabling/disabling features.

```javascript
if (client.isEnabled('maintenance-mode')) {
  showMaintenancePage();
}
```

### Multivariate Flags
A/B/n testing with multiple variants.

```javascript
const checkoutFlow = client.getVariant('checkout-flow', context);
switch (checkoutFlow) {
  case 'one-page':
    renderOnePageCheckout();
    break;
  case 'multi-step':
    renderMultiStepCheckout();
    break;
  default:
    renderDefaultCheckout();
}
```

### Percentage Rollout Flags
Gradual feature rollouts based on consistent hashing.

```javascript
if (client.isInPercentage('new-search-algorithm', context)) {
  useNewSearchAlgorithm();
} else {
  useLegacySearchAlgorithm();
}
```

## Caching

The SDK supports two caching adapters:

### Memory Cache (Default)
Stores flags in memory. Suitable for both browser and Node.js.

```javascript
const client = new ToggleCraftClient({
  cacheAdapter: 'memory',
  cacheTTL: 300000 // 5 minutes
});
```

### LocalStorage Cache (Browser Only)
Persists flags in localStorage for offline support.

```javascript
const client = new ToggleCraftClient({
  cacheAdapter: 'localStorage',
  cacheTTL: 600000 // 10 minutes
});
```

## Advanced Features

### API and Heartbeat Domain Configuration

The SDK automatically connects to the production ToggleCraft servers at `https://sse.togglecraft.io` for both SSE connections and API requests. No configuration is needed for standard usage.

### Connection Pooling

By default, the SDK automatically shares SSE connections between multiple client instances with the same `sdkKey`. This reduces resource usage and improves performance when you have multiple SDK instances in your application.

```javascript
// These two instances will share the same SSE connection
const client1 = new ToggleCraftClient({
  sdkKey: 'my-sdk-key',
  shareConnection: true  // default
});

const client2 = new ToggleCraftClient({
  sdkKey: 'my-sdk-key',
  shareConnection: true  // default
});
```

**When to disable connection pooling:**
- You need completely isolated connections for testing
- You're implementing custom reconnection logic
- You need different connection parameters per instance

```javascript
const client = new ToggleCraftClient({
  sdkKey: 'my-sdk-key',
  shareConnection: false  // Use dedicated connection
});
```

### Hybrid Reconnection Strategy

The SDK uses a **hybrid reconnection approach** that never gives up trying to reconnect, making it resilient to extended backend outages.

**How it works:**

1. **Fast Reconnection Phase** (first 10 attempts by default):
   - Uses exponential backoff: 1s → 2s → 4s → 8s → ... → max 30s
   - Tries to reconnect quickly during brief interruptions
   - Takes ~3 minutes total before switching to slow mode

2. **Slow Reconnection Phase** (after max fast attempts):
   - Switches to a slower, indefinite reconnection mode
   - Tries to reconnect every 60 seconds (configurable) forever
   - Ensures the client will eventually recover from extended outages

**Example Timeline:**
```
00:00 - Backend goes down
00:01 - Fast reconnection attempts (1s, 2s, 4s, ...)
03:00 - Switch to slow reconnection mode (every 60s)
10:00 - Backend comes back up
10:01 - Client reconnects successfully ✓
```

**Configuration:**
```javascript
const client = new ToggleCraftClient({
  sdkKey: 'my-sdk-key',
  maxReconnectAttempts: 10,      // Fast attempts before slow mode
  slowReconnectInterval: 60000,  // Slow mode interval (60 seconds)
  maxReconnectInterval: 30000    // Max interval during fast mode
});
```

**Benefits:**
- ✅ No permanent disconnection after brief outages
- ✅ Automatic recovery from extended backend downtime
- ✅ Efficient reconnection during deployments
- ✅ No manual intervention required

### Rollout Stage Polling

The SDK automatically detects when scheduled rollout stages become active. This enables time-based gradual rollouts without server intervention.

**How it works:**
- Every 60 seconds (configurable), the SDK checks if any rollout stages have transitioned
- When a stage becomes active, cached evaluations are cleared
- The `rolloutStageChanged` event is emitted with details

```javascript
const client = new ToggleCraftClient({
  sdkKey: 'my-sdk-key',
  enableRolloutStagePolling: true,      // default
  rolloutStageCheckInterval: 60000      // 60 seconds (default)
});

// Listen for stage transitions
client.on('rolloutStageChanged', (data) => {
  console.log('Rollout stages changed at:', data.timestamp);
  data.flags.forEach(flag => {
    console.log(`${flag.key}: ${flag.oldPercentage}% → ${flag.newPercentage}%`);
  });

  // Re-evaluate your flags or refresh UI
  refreshFeatureState();
});
```

**Example rollout schedule:**
```javascript
// Server-side flag configuration with scheduled stages:
{
  type: 'percentage',
  rollout_stages: [
    { percentage: 10, start_at: '2024-01-01T00:00:00Z' },  // 10% at launch
    { percentage: 25, start_at: '2024-01-02T00:00:00Z' },  // 25% after 1 day
    { percentage: 50, start_at: '2024-01-05T00:00:00Z' },  // 50% after 4 days
    { percentage: 100, start_at: '2024-01-10T00:00:00Z' }  // 100% after 9 days
  ]
}
```

The SDK will automatically detect and apply these percentage changes as each stage's `start_at` time arrives.

**Disabling automatic polling:**
```javascript
const client = new ToggleCraftClient({
  sdkKey: 'my-sdk-key',
  enableRolloutStagePolling: false  // Disable automatic checks
});
```

## Framework Integrations

### React

Production-ready React hooks with full TypeScript support, automatic cleanup, and reactive context handling.

```bash
# Copy hooks to your project
cp examples/frameworks/react/useToggleCraft.js src/hooks/
```

**Quick Start:**

```javascript
// Initialize once in your app
import { initToggleCraft } from './hooks/useToggleCraft';

initToggleCraft({
  sdkKey: import.meta.env.VITE_TOGGLECRAFT_SDK_KEY
});
```

```jsx
// Use in components
import { useFeatureFlag, useVariant } from './hooks/useToggleCraft';

function MyComponent() {
  const { enabled, isReady } = useFeatureFlag('new-feature', {
    user: { id: currentUser.id }
  });

  if (!isReady) return <Loading />;
  return enabled ? <NewFeature /> : <OldFeature />;
}
```

**Features:**
- ✅ `useFeatureFlag` - Boolean flags
- ✅ `useVariant` - Multivariate flags
- ✅ `usePercentageFlag` - Percentage rollouts
- ✅ `useAllFlags` - Debug/admin interfaces
- ✅ Automatic re-renders on flag updates
- ✅ Reactive context support with `useMemo`
- ✅ Automatic cleanup on unmount

[📖 Full React Integration Guide →](examples/frameworks/react/)

### Vue 3

Production-ready Vue 3 composables with reactivity, automatic cleanup, and TypeScript support.

```bash
# Copy composables to your project
cp examples/frameworks/vue/useToggleCraft.js src/composables/
```

**Quick Start:**

```javascript
// Initialize once in main.js
import { initToggleCraft } from './composables/useToggleCraft';

initToggleCraft({
  sdkKey: import.meta.env.VITE_TOGGLECRAFT_SDK_KEY
});
```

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

**Features:**
- ✅ `useFeatureFlag` - Boolean flags
- ✅ `useVariant` - Multivariate flags
- ✅ `usePercentageFlag` - Percentage rollouts
- ✅ `useAllFlags` - Debug/admin interfaces
- ✅ Reactive context with `ref` and `computed`
- ✅ Automatic cleanup on unmount
- ✅ Works with Options API and Composition API

[📖 Full Vue 3 Integration Guide →](examples/frameworks/vue/)

## Examples

### Express Middleware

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

## Error Handling

```javascript
try {
  await client.connect();
} catch (error) {
  console.error('Failed to connect:', error);
  // Fall back to defaults or cached values
}

// Listen for runtime errors
client.on('error', (error) => {
  console.error('ToggleCraft error:', error);
  // Log to error tracking service
});

// Safe evaluation with defaults
const isEnabled = client.isEnabled('feature', context, false);
// Will return false if flag doesn't exist or on error
```

## Best Practices

1. **Initialize Once**: Create a single client instance and reuse it throughout your application.

2. **Use Context**: Always provide context for better targeting and consistent evaluation.

3. **Handle Offline**: The SDK will use cached values when offline, but always provide sensible defaults.

4. **Clean Up**: Call `destroy()` when shutting down to clean up resources.

```javascript
// On application shutdown
process.on('SIGTERM', () => {
  client.destroy();
});
```

5. **Error Boundaries**: Wrap flag evaluations in try-catch blocks for critical features.

6. **Default Values**: Always provide default values for flags to handle missing or errored flags.

## Running Examples

### Browser Example

```bash
cd examples
# Open browser.html in your web browser
```

### Node.js Example

```bash
npm install eventsource  # Install SSE support for Node.js
node examples/node-example.js
```

## Development

### Running Tests

```bash
npm test
```

### Debug Mode

Enable debug logging to troubleshoot issues:

```javascript
const client = new ToggleCraftClient({
  debug: true,
  // ... other options
});
```

## Browser Support

- Chrome 61+
- Firefox 60+
- Safari 11+
- Edge 79+

For older browsers, you may need to polyfill:
- `Promise`
- `EventSource`
- `Object.entries`

## Node.js Support

- Node.js 14.0+
- Requires `eventsource` package for SSE support (auto-loaded when detected)

## License

MIT

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## Support

For issues and questions, please [open an issue](https://github.com/your-org/togglecraft-js-sdk/issues) on GitHub.
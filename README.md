# ToggleCraft JavaScript SDK

A lightweight, real-time feature flag SDK for JavaScript applications. Zero dependencies, full TypeScript support, and works in both browser and Node.js environments.

## Features

- 🚀 **Real-time Updates** - Instant flag changes via WebSocket connection
- 💾 **Smart Caching** - Local storage and memory caching with TTL support
- 🎯 **Advanced Targeting** - Complex rules with multiple conditions
- 📦 **Zero Dependencies** - Lightweight and fast
- 🔒 **Type Safe** - Full JSDoc type definitions
- 🌐 **Universal** - Works in browsers and Node.js
- ♻️ **Auto-reconnection** - Resilient connection handling
- 🔌 **Offline Support** - Cached flags work without connection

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

### Node.js Requirements

For Node.js environments, install the optional `ws` package for WebSocket support:

```bash
npm install ws
```

## Quick Start

### Browser

```javascript
import { ToggleCraftClient } from '@togglecraft/js-sdk';

// Initialize client
const client = new ToggleCraftClient({
  websocketUrl: 'ws://localhost:8080/cable',
  projectKey: 'your-project-key',
  environmentKey: 'production',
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
  websocketUrl: 'ws://your-server:8080/cable',
  projectKey: 'your-project-key',
  environmentKey: 'production',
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

```javascript
const client = new ToggleCraftClient({
  // Required
  websocketUrl: 'ws://localhost:8080/cable',  // WebSocket server URL
  projectKey: 'your-project-key',             // Your project key
  environmentKey: 'production',               // Environment (development, staging, production)

  // Optional
  enableCache: true,                          // Enable caching (default: true)
  cacheAdapter: 'memory',                     // 'memory' or 'localStorage' (default: 'memory')
  cacheTTL: 300000,                          // Cache TTL in ms (default: 5 minutes)
  reconnectInterval: 1000,                   // Initial reconnect interval in ms
  maxReconnectInterval: 30000,              // Maximum reconnect interval in ms
  maxReconnectAttempts: 10,                 // Maximum reconnection attempts
  debug: false                               // Enable debug logging
});
```

## API Reference

### Client Methods

#### `connect(): Promise<void>`
Connect to the WebSocket server and retrieve initial flags.

```javascript
await client.connect();
```

#### `disconnect(): void`
Disconnect from the WebSocket server.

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
Check if WebSocket is connected.

```javascript
if (client.isConnected()) {
  // WebSocket is connected
}
```

### Event Handling

The client extends an event emitter pattern for real-time updates.

#### Events

- `ready` - Fired when client is ready with initial flags
- `flagsUpdated` - Fired when flags are updated
- `error` - Fired on errors
- `disconnected` - Fired when disconnected from server
- `reconnecting` - Fired when attempting to reconnect

```javascript
// Add event listener
client.on('flagsUpdated', (flags) => {
  console.log('Flags updated:', flags);
});

// One-time listener
client.once('ready', () => {
  console.log('Client is ready!');
});

// Remove listener
client.off('flagsUpdated', handler);
```

## Evaluation Context

The context object provides data for rule evaluation:

```javascript
const context = {
  user: {
    id: 'user-123',
    email: 'user@example.com',
    name: 'John Doe',
    plan: 'premium',
    created_at: '2023-01-01',
    custom_attributes: {
      beta_tester: true,
      company_size: 'enterprise'
    }
  },
  request: {
    ip: '192.168.1.1',
    country: 'US',
    region: 'CA',
    user_agent: 'Mozilla/5.0...'
  },
  device: {
    type: 'mobile',
    os: 'iOS',
    browser: 'Safari',
    version: '15.0'
  },
  custom: {
    // Any custom properties
    ab_test_group: 'A',
    session_id: 'xyz-123'
  }
};
```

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

## Examples

### React Hook

```jsx
import { useEffect, useState } from 'react';
import { ToggleCraftClient } from '@togglecraft/js-sdk';

const client = new ToggleCraftClient({
  websocketUrl: 'ws://localhost:8080/cable',
  projectKey: 'your-project',
  environmentKey: 'production'
});

function useFeatureFlag(flagKey, context = {}) {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const checkFlag = () => {
      setEnabled(client.isEnabled(flagKey, context));
    };

    // Initial check
    if (client.isReady()) {
      checkFlag();
    }

    // Listen for updates
    client.on('flagsUpdated', checkFlag);

    return () => {
      client.off('flagsUpdated', checkFlag);
    };
  }, [flagKey, context]);

  return enabled;
}

// Usage
function MyComponent() {
  const showNewFeature = useFeatureFlag('new-feature', {
    user: currentUser
  });

  return showNewFeature ? <NewFeature /> : <OldFeature />;
}
```

### Express Middleware

```javascript
import { ToggleCraftClient } from '@togglecraft/js-sdk';

const flagClient = new ToggleCraftClient({
  websocketUrl: 'ws://localhost:8080/cable',
  projectKey: 'backend-project',
  environmentKey: process.env.NODE_ENV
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
npm install ws  # Install WebSocket support for Node.js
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
- `WebSocket`
- `Object.entries`

## Node.js Support

- Node.js 14.0+
- Requires `ws` package for WebSocket support

## License

MIT

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## Support

For issues and questions, please [open an issue](https://github.com/your-org/togglecraft-js-sdk/issues) on GitHub.
# Advanced Features

This guide covers advanced features and configuration options for power users.

## Table of Contents

- [Advanced Configuration](#advanced-configuration)
- [Connection Pooling](#connection-pooling)
- [Hybrid Reconnection Strategy](#hybrid-reconnection-strategy)
- [Rollout Stage Polling](#rollout-stage-polling)
- [Custom Cache Adapters](#custom-cache-adapters)
- [Server Configuration](#server-configuration)
- [Performance Optimization](#performance-optimization)

---

## Advanced Configuration

### Full Configuration Reference

```javascript
const client = new ToggleCraftClient({
  // ===== Required =====
  sdkKey: 'your-sdk-key',

  // ===== Caching =====
  enableCache: true,                    // Enable/disable caching
  cacheAdapter: 'localStorage',         // 'memory' or 'localStorage'
  cacheTTL: 300000,                     // Cache time-to-live (5 minutes)

  // ===== Reconnection =====
  reconnectInterval: 1000,              // Initial reconnect interval (1 second)
  maxReconnectInterval: 30000,          // Max interval during exponential backoff (30 seconds)
  maxReconnectAttempts: 10,             // Fast attempts before switching to slow mode
  slowReconnectInterval: 60000,         // Slow reconnection interval (1 minute)

  // ===== Connection Pooling =====
  shareConnection: true,                // Share SSE connections between instances
  connectionPoolKey: undefined,         // Custom pool key (advanced)

  // ===== Rollout Stage Polling =====
  enableRolloutStagePolling: true,      // Enable automatic stage detection
  rolloutStageCheckInterval: 60000,     // Check interval (1 minute)
  fetchJitter: 1500,                    // Max jitter for fetch requests (1.5 seconds)

  // ===== Server Configuration =====
  apiDomain: undefined,                 // Custom API domain (for staging/dev)
  heartbeatDomain: undefined,           // Custom heartbeat domain (for staging/dev)

  // ===== Debugging =====
  debug: false                          // Enable debug logging
});
```

---

## Connection Pooling

By default, the SDK automatically shares SSE connections between multiple client instances with the same `sdkKey`. This reduces resource usage and improves performance.

### How It Works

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

// Only one SSE connection is established
// Both clients receive the same flag updates
```

### Benefits

- ✅ Reduced network connections
- ✅ Lower memory usage
- ✅ Better browser connection limits handling
- ✅ Improved performance in multi-instance scenarios

### When to Disable Connection Pooling

You might want dedicated connections when:

1. **Testing** - You need completely isolated connections
2. **Custom reconnection logic** - You're implementing your own reconnection strategy
3. **Different connection parameters** - Each instance needs different configuration

```javascript
const client = new ToggleCraftClient({
  sdkKey: 'my-sdk-key',
  shareConnection: false  // Use dedicated connection
});
```

### Advanced: Custom Connection Pool Keys

For advanced scenarios, you can create separate connection pools using custom keys:

```javascript
// These clients share a connection (pool "team-a")
const client1 = new ToggleCraftClient({
  sdkKey: 'key-1',
  shareConnection: true,
  connectionPoolKey: 'team-a'
});

const client2 = new ToggleCraftClient({
  sdkKey: 'key-2',
  shareConnection: true,
  connectionPoolKey: 'team-a'
});

// This client uses a separate connection (pool "team-b")
const client3 = new ToggleCraftClient({
  sdkKey: 'key-3',
  shareConnection: true,
  connectionPoolKey: 'team-b'
});
```

**Use cases:**
- Multi-tenant applications with different SDK keys
- Isolating different parts of your application
- Custom connection management strategies

---

## Hybrid Reconnection Strategy

The SDK uses a **hybrid reconnection approach** that never gives up trying to reconnect, making it resilient to extended backend outages.

### How It Works

#### Phase 1: Fast Reconnection (first 10 attempts by default)

Uses exponential backoff with configurable parameters:

```
Attempt 1: 1 second
Attempt 2: 2 seconds
Attempt 3: 4 seconds
Attempt 4: 8 seconds
Attempt 5: 16 seconds
Attempt 6-10: 30 seconds (capped at maxReconnectInterval)
```

Total time in fast mode: **~3 minutes**

#### Phase 2: Slow Reconnection (after max fast attempts)

Switches to slower, indefinite reconnection:

```
Every 60 seconds forever
```

### Timeline Example

```
00:00 - Backend goes down
00:01 - Fast reconnection attempts (1s, 2s, 4s, ...)
03:00 - Switch to slow reconnection mode (every 60s)
10:00 - Backend comes back up
10:01 - Client reconnects successfully ✓
```

### Configuration

```javascript
const client = new ToggleCraftClient({
  sdkKey: 'my-sdk-key',

  // Fast reconnection phase
  reconnectInterval: 1000,          // Initial interval (1 second)
  maxReconnectInterval: 30000,      // Max interval during fast phase (30 seconds)
  maxReconnectAttempts: 10,         // Attempts before switching to slow mode

  // Slow reconnection phase
  slowReconnectInterval: 60000      // Slow mode interval (60 seconds)
});
```

### Monitoring Reconnection

```javascript
let reconnectCount = 0;

client.on('reconnecting', () => {
  reconnectCount++;
  console.log(`Reconnection attempt #${reconnectCount}`);

  // Alert after many failed attempts
  if (reconnectCount > 20) {
    alertOps('ToggleCraft connection issues');
  }
});

client.on('ready', () => {
  if (reconnectCount > 0) {
    console.log(`Reconnected after ${reconnectCount} attempts`);
    reconnectCount = 0;
  }
});
```

### Benefits

- ✅ No permanent disconnection after brief outages
- ✅ Automatic recovery from extended backend downtime
- ✅ Efficient reconnection during deployments
- ✅ No manual intervention required
- ✅ Configurable for different network environments

---

## Rollout Stage Polling

The SDK automatically detects when scheduled rollout stages become active, enabling time-based gradual rollouts without server intervention.

### How It Works

- Every 60 seconds (configurable), the SDK checks if any rollout stages have transitioned
- When a stage becomes active, cached evaluations are cleared
- The `rolloutStageChanged` event is emitted with details

### Configuration

```javascript
const client = new ToggleCraftClient({
  sdkKey: 'my-sdk-key',
  enableRolloutStagePolling: true,      // Enable (default: true)
  rolloutStageCheckInterval: 60000      // Check every 60 seconds (default)
});
```

### Example: Scheduled Rollout

Server-side flag configuration with scheduled stages:

```javascript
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

### Listening for Stage Transitions

```javascript
client.on('rolloutStageChanged', (data) => {
  console.log('Rollout stages changed at:', data.timestamp);

  data.flags.forEach(flag => {
    console.log(`Flag: ${flag.key}`);
    console.log(`  Old: ${flag.oldPercentage}%`);
    console.log(`  New: ${flag.newPercentage}%`);

    // Re-evaluate flags or refresh UI
    const isIncluded = client.isInPercentage(flag.key, context);
    if (isIncluded) {
      enableFeature(flag.key);
    }
  });
});
```

### Disabling Automatic Polling

If you prefer to handle rollout stages differently:

```javascript
const client = new ToggleCraftClient({
  sdkKey: 'my-sdk-key',
  enableRolloutStagePolling: false  // Disable automatic checks
});
```

### Benefits

- ✅ Zero-latency gradual rollouts
- ✅ No server-side percentage changes needed
- ✅ Schedule entire rollout plan in advance
- ✅ Automatic transition detection
- ✅ Configurable check interval

---

## Custom Cache Adapters

The SDK supports two built-in cache adapters: `memory` and `localStorage`. For advanced use cases, you can implement custom cache adapters.

### Memory Cache (Default)

Stores flags in memory. Suitable for both browser and Node.js.

```javascript
const client = new ToggleCraftClient({
  cacheAdapter: 'memory',
  cacheTTL: 300000  // 5 minutes
});
```

**Pros:**
- Fast access
- Works everywhere
- No storage limits

**Cons:**
- Lost on page reload
- Not shared between tabs
- Lost on process restart (Node.js)

### LocalStorage Cache (Browser Only)

Persists flags in browser localStorage for offline support.

```javascript
const client = new ToggleCraftClient({
  cacheAdapter: 'localStorage',
  cacheTTL: 600000  // 10 minutes
});
```

**Pros:**
- Survives page reloads
- Offline support
- Faster initial load

**Cons:**
- Browser only
- Storage limits (5-10 MB)
- Visible in DevTools
- Security considerations for sensitive flags

### Cache TTL (Time to Live)

Control how long flags are cached:

```javascript
const client = new ToggleCraftClient({
  enableCache: true,
  cacheTTL: 300000  // 5 minutes in milliseconds
});
```

**Recommendations:**
- **Short TTL (1-5 min):** Frequently changing flags
- **Medium TTL (5-15 min):** Standard use cases
- **Long TTL (30-60 min):** Stable flags, offline support

### Disabling Cache

```javascript
const client = new ToggleCraftClient({
  enableCache: false  // Always fetch fresh flags
});
```

**Use cases:**
- Testing
- Security-sensitive flags
- Guaranteed fresh data

---

## Server Configuration

### Custom API Domain

For staging, development, or self-hosted instances:

```javascript
const client = new ToggleCraftClient({
  sdkKey: 'your-sdk-key',
  apiDomain: 'https://staging-sse.yourdomain.com'  // Custom SSE endpoint
});
```

### Custom Heartbeat Domain

Override the heartbeat endpoint separately:

```javascript
const client = new ToggleCraftClient({
  sdkKey: 'your-sdk-key',
  apiDomain: 'https://sse.yourdomain.com',
  heartbeatDomain: 'https://api.yourdomain.com'  // Separate heartbeat endpoint
});
```

### Production (Default)

No configuration needed - automatically connects to production servers:

```javascript
const client = new ToggleCraftClient({
  sdkKey: 'your-sdk-key'
  // Automatically uses: https://sse.togglecraft.io
});
```

---

## Performance Optimization

### Request Jitter

The SDK adds random jitter to fetch requests to prevent thundering herd problems:

```javascript
const client = new ToggleCraftClient({
  fetchJitter: 1500  // Add 0-1500ms random delay (default)
});
```

**Why jitter?**
- Prevents all clients from requesting simultaneously
- Reduces server load spikes
- Smooths out traffic patterns

**Adjust based on your needs:**
- **High traffic apps:** Increase jitter (3000-5000ms)
- **Low latency requirements:** Decrease jitter (500-1000ms)
- **Development:** Set to 0 for predictable timing

### Connection Timeout Best Practices

```javascript
const client = new ToggleCraftClient({
  sdkKey: 'your-sdk-key'
});

// Wait for ready with timeout
try {
  await client.waitForReady(5000);  // 5 second timeout
  // Start using flags
} catch (error) {
  console.error('Timeout waiting for flags');
  // Fall back to defaults
}
```

### Memory Management

```javascript
// Clean up when done
window.addEventListener('beforeunload', () => {
  client.destroy();
});

// In React
useEffect(() => {
  return () => client.destroy();
}, []);

// In Vue
onUnmounted(() => {
  client.destroy();
});

// In Node.js
process.on('SIGTERM', () => {
  client.destroy();
  process.exit(0);
});
```

### Bundle Size Optimization

The SDK is tree-shakeable. Import only what you need:

```javascript
// Full SDK
import { ToggleCraftClient } from '@togglecraft/js-sdk';

// Tree-shaking will automatically remove unused code
// when using modern bundlers (Webpack 5, Rollup, Vite, esbuild)
```

**Individual module sizes (gzipped):**
- `client.js`: 2.7 KB
- `sse-connection.js`: 1.8 KB
- `evaluator.js`: 1.1 KB
- `cache.js`: 1.0 KB
- `utils.js`: 0.7 KB

---

## Debug Mode

Enable detailed logging for troubleshooting:

```javascript
const client = new ToggleCraftClient({
  sdkKey: 'your-sdk-key',
  debug: true
});
```

**Debug output includes:**
- Connection lifecycle events
- Flag evaluations
- Cache operations
- Reconnection attempts
- Error details

**Example output:**
```
[ToggleCraft] Connecting to SSE...
[ToggleCraft] Connected successfully
[ToggleCraft] Flags received: 42 flags
[ToggleCraft] Cache updated: 42 flags cached
[ToggleCraft] Evaluating flag "new-feature" with context {...}
[ToggleCraft] Result: true
```

---

## Production Best Practices

### 1. Singleton Pattern

Create one client instance and reuse it:

```javascript
// client.js
let clientInstance = null;

export function getToggleCraftClient() {
  if (!clientInstance) {
    clientInstance = new ToggleCraftClient({
      sdkKey: process.env.TOGGLECRAFT_SDK_KEY
    });
  }
  return clientInstance;
}

// Use everywhere
import { getToggleCraftClient } from './client';
const client = getToggleCraftClient();
```

### 2. Graceful Degradation

Always provide fallback values:

```javascript
// ✅ Good - graceful fallback
const isEnabled = client.isEnabled('feature', context, false);

// ❌ Bad - no fallback
const isEnabled = client.isEnabled('feature', context);
```

### 3. Error Monitoring

Track connection issues:

```javascript
client.on('error', (error) => {
  // Log to error tracking
  Sentry.captureException(error, {
    tags: { component: 'togglecraft' }
  });
});

client.on('disconnected', () => {
  // Track disconnection events
  analytics.track('togglecraft_disconnected');
});
```

### 4. Performance Monitoring

Track flag evaluation performance:

```javascript
function evaluateWithTiming(flagKey, context) {
  const start = performance.now();
  const result = client.isEnabled(flagKey, context);
  const duration = performance.now() - start;

  if (duration > 5) {
    console.warn(`Slow flag evaluation: ${flagKey} took ${duration}ms`);
  }

  return result;
}
```

### 5. Health Checks

Monitor client health:

```javascript
// Health check endpoint (Node.js)
app.get('/health/togglecraft', (req, res) => {
  const isReady = client.isReady();
  const isConnected = client.isConnected();

  if (isReady && isConnected) {
    res.status(200).json({ status: 'healthy' });
  } else {
    res.status(503).json({
      status: 'unhealthy',
      ready: isReady,
      connected: isConnected
    });
  }
});
```

---

## Related Documentation

- [API Reference](API.md) - Complete API documentation
- [Framework Integration](FRAMEWORKS.md) - React and Vue 3 guides
- [Troubleshooting](TROUBLESHOOTING.md) - Common issues and solutions
- [Main README](../README.md) - Getting started guide

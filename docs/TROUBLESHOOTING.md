# Troubleshooting Guide

Solutions to common issues when using the ToggleCraft JavaScript SDK.

## Table of Contents

- [Connection Issues](#connection-issues)
- [Flags Not Loading](#flags-not-loading)
- [Framework Integration Issues](#framework-integration-issues)
- [CommonJS Projects](#commonjs-projects)
- [Performance Issues](#performance-issues)
- [Error Messages](#error-messages)

---

## Connection Issues

### Client won't connect

**Symptoms:**
- `client.connect()` hangs or times out
- No flags are received
- `isReady()` returns `false`

**Solutions:**

#### 1. Verify SDK key

```javascript
// Check your SDK key is correct
const client = new ToggleCraftClient({
  sdkKey: 'your-sdk-key'  // Should start with 'tc_'
});
```

Get your SDK key from the ToggleCraft dashboard under Settings → SDK Keys.

#### 2. Check firewall/network

Ensure your network allows connections to `sse.togglecraft.io`:

```bash
# Test connection
curl https://sse.togglecraft.io/health

# Check if blocked by firewall
ping sse.togglecraft.io
```

#### 3. Verify EventSource support

```javascript
// Browser
if (typeof EventSource === 'undefined') {
  console.error('EventSource not supported - use a polyfill');
}

// Node.js - install eventsource package
npm install eventsource
```

#### 4. Enable debug mode

```javascript
const client = new ToggleCraftClient({
  sdkKey: 'your-sdk-key',
  debug: true  // Enable detailed logging
});
```

Check console for error messages.

### Connection keeps dropping

**Symptoms:**
- Frequent `disconnected` events
- Reconnection attempts failing

**Solutions:**

#### 1. Check network stability

```javascript
client.on('disconnected', () => {
  console.log('Disconnected - check network');
});

client.on('reconnecting', () => {
  console.log('Attempting to reconnect...');
});
```

#### 2. Adjust reconnection settings

```javascript
const client = new ToggleCraftClient({
  sdkKey: 'your-sdk-key',
  reconnectInterval: 2000,        // Start with 2 seconds
  maxReconnectInterval: 60000,    // Max 60 seconds
  maxReconnectAttempts: 20        // More attempts before slow mode
});
```

#### 3. Verify no rate limiting

If you see 429 errors, you may be rate-limited. Reduce reconnection frequency.

### CORS errors in browser

**Symptoms:**
- CORS error in browser console
- `Access-Control-Allow-Origin` errors

**Solutions:**

This shouldn't happen with production `sse.togglecraft.io`, but if using custom domains:

```javascript
// Ensure your server sends proper CORS headers
Access-Control-Allow-Origin: *
Access-Control-Allow-Methods: GET, POST
Access-Control-Allow-Headers: X-SDK-Key
```

---

## Flags Not Loading

### Flags are empty

**Symptoms:**
- `getAllFlagKeys()` returns `[]`
- All evaluations return default values
- `isReady()` returns `true` but no flags

**Solutions:**

#### 1. Verify project/environment

Make sure your SDK key matches the correct project and environment:

- Development keys start with `tc_dev_`
- Staging keys start with `tc_stg_`
- Production keys start with `tc_live_`

#### 2. Check if flags exist

Log into the ToggleCraft dashboard and verify:
- Project has flags configured
- Flags are enabled for the environment
- SDK key has access to the project

#### 3. Wait for ready state

```javascript
// Don't evaluate immediately
const client = new ToggleCraftClient({ sdkKey: 'your-key' });
await client.connect();
await client.waitForReady(5000);  // Wait up to 5 seconds

// Now flags should be loaded
console.log(client.getAllFlagKeys());
```

### Flags not updating in real-time

**Symptoms:**
- Flag changes in dashboard don't reflect in app
- `flagsUpdated` event not firing

**Solutions:**

#### 1. Verify SSE connection

```javascript
console.log('Connected:', client.isConnected());

client.on('disconnected', () => {
  console.error('SSE connection lost!');
});
```

#### 2. Check cache settings

```javascript
const client = new ToggleCraftClient({
  sdkKey: 'your-key',
  enableCache: true,
  cacheTTL: 60000  // Shorter TTL for testing
});
```

#### 3. Listen for updates

```javascript
client.on('flagsUpdated', (flags) => {
  console.log('Flags updated:', Object.keys(flags));
  // Refresh UI or re-evaluate
});
```

### Wrong flag values

**Symptoms:**
- Flag returns unexpected value
- Evaluation doesn't match dashboard settings

**Solutions:**

#### 1. Check evaluation context

```javascript
// Make sure context is correct
const context = {
  user: {
    id: 'user-123',  // Required!
    email: 'user@example.com'
  }
};

// Log what you're passing
console.log('Context:', context);
const result = client.isEnabled('my-flag', context);
console.log('Result:', result);
```

#### 2. Verify flag metadata

```javascript
const metadata = client.getFlagMetadata('my-flag');
console.log('Flag metadata:', metadata);

// Check:
// - Flag type matches your evaluation method
// - Flag is enabled
// - Rules are configured correctly
```

#### 3. Test with no context

```javascript
// Test with empty context to see default behavior
const result = client.isEnabled('my-flag', {});
console.log('Default result:', result);
```

---

## Framework Integration Issues

### React: Hooks return default values

**Symptoms:**
- `isReady` always `false`
- `enabled` always default value
- No flags loaded

**Solutions:**

#### 1. Initialize before component tree

```javascript
// ❌ WRONG - init inside component
function App() {
  useEffect(() => {
    initToggleCraft({ sdkKey: '...' });  // Too late!
  }, []);

  const { enabled } = useFeatureFlag('test');  // Won't work
}

// ✅ CORRECT - init before App renders
initToggleCraft({ sdkKey: '...' });

function App() {
  const { enabled } = useFeatureFlag('test');  // Works!
}
```

#### 2. Verify hooks file path

```bash
# Make sure you copied the hooks file
cp node_modules/@togglecraft/js-sdk/examples/frameworks/react/useToggleCraft.js src/hooks/

# Import from correct path
import { useFeatureFlag } from './hooks/useToggleCraft';
```

### React: Context changes not triggering updates

**Symptoms:**
- Changing context doesn't re-evaluate flag
- Flag stuck on initial value

**Solutions:**

Use `useMemo` to create stable context reference:

```javascript
// ❌ BAD - new object every render
const { enabled } = useFeatureFlag('flag', {
  user: { id: userId }  // New object each time!
});

// ✅ GOOD - memoized context
const context = useMemo(() => ({
  user: { id: userId }
}), [userId]);

const { enabled } = useFeatureFlag('flag', context);
```

### Vue: Composables return default values

**Symptoms:**
- `isReady` always `false`
- Flags not loading

**Solutions:**

#### 1. Initialize before app mount

```javascript
// ❌ WRONG order
const app = createApp(App);
initToggleCraft({ sdkKey: '...' });  // Too late!
app.mount('#app');

// ✅ CORRECT order
initToggleCraft({ sdkKey: '...' });
const app = createApp(App);
app.mount('#app');
```

#### 2. Use reactive context

```javascript
// ❌ Won't update - plain object
const { enabled } = useFeatureFlag('flag', { user: { id: '123' } });

// ✅ Will update - computed
const context = computed(() => ({
  user: { id: userId.value }
}));
const { enabled } = useFeatureFlag('flag', context);
```

---

## CommonJS Projects

### `require()` not working

**Symptoms:**
```javascript
const { ToggleCraftClient } = require('@togglecraft/js-sdk');
// Error: require() of ES Module not supported
```

**Solutions:**

This SDK is **ESM-only**. You have two options:

#### Option 1: Use dynamic import (recommended)

```javascript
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

Add to `package.json`:
```json
{
  "type": "module"
}
```

Then use standard imports:
```javascript
import { ToggleCraftClient } from '@togglecraft/js-sdk';
```

**Or** rename your files to `.mjs`:
```bash
mv index.js index.mjs
```

---

## Performance Issues

### Slow flag evaluations

**Symptoms:**
- Flag evaluation takes >5ms
- UI feels sluggish

**Solutions:**

#### 1. Reduce context size

```javascript
// ❌ BAD - huge context object
const context = {
  user: {
    id: '123',
    // 50 other properties...
  }
};

// ✅ GOOD - only what you need
const context = {
  user: {
    id: '123',
    email: 'user@example.com'
  }
};
```

#### 2. Avoid repeated evaluations

```javascript
// ❌ BAD - evaluate multiple times
function render() {
  if (client.isEnabled('flag', context)) { /* ... */ }
  if (client.isEnabled('flag', context)) { /* ... */ }
  if (client.isEnabled('flag', context)) { /* ... */ }
}

// ✅ GOOD - evaluate once
function render() {
  const isEnabled = client.isEnabled('flag', context);
  if (isEnabled) { /* ... */ }
  if (isEnabled) { /* ... */ }
  if (isEnabled) { /* ... */ }
}
```

#### 3. Use caching

```javascript
const client = new ToggleCraftClient({
  sdkKey: 'your-key',
  enableCache: true,  // Enable caching
  cacheTTL: 300000    // 5 minute cache
});
```

### High memory usage

**Symptoms:**
- Memory usage grows over time
- Browser tab becomes slow

**Solutions:**

#### 1. Clean up event listeners

```javascript
// Store reference to handler
const handler = (flags) => console.log(flags);
client.on('flagsUpdated', handler);

// Remove when done
client.off('flagsUpdated', handler);
```

#### 2. Call destroy() when done

```javascript
// Browser - on page unload
window.addEventListener('beforeunload', () => {
  client.destroy();
});

// React - on unmount
useEffect(() => {
  return () => client.destroy();
}, []);

// Vue - on unmount
onUnmounted(() => {
  client.destroy();
});
```

#### 3. Disable connection pooling if many instances

```javascript
// If creating many client instances
const client = new ToggleCraftClient({
  sdkKey: 'your-key',
  shareConnection: false  // Dedicated connections
});
```

### Large bundle size

**Symptoms:**
- Bundle size larger than expected
- Slow initial page load

**Solutions:**

#### 1. Verify tree-shaking

Make sure your bundler supports tree-shaking:

```javascript
// vite.config.js
export default {
  build: {
    rollupOptions: {
      output: {
        manualChunks: undefined
      }
    }
  }
};

// webpack.config.js
module.exports = {
  optimization: {
    usedExports: true,
    sideEffects: false
  }
};
```

#### 2. Use production build

```bash
# Development builds are larger
npm run build

# Check bundle size
npm run size
```

#### 3. Lazy load the SDK

```javascript
// Load SDK only when needed
const loadFeatureFlags = async () => {
  const { ToggleCraftClient } = await import('@togglecraft/js-sdk');
  return new ToggleCraftClient({ sdkKey: 'your-key' });
};
```

---

## Error Messages

### "sdkKey is required"

**Error:**
```
Error: sdkKey is required
```

**Solution:**
```javascript
// ❌ Missing sdkKey
const client = new ToggleCraftClient({});

// ✅ Provide sdkKey
const client = new ToggleCraftClient({
  sdkKey: 'your-sdk-key'
});
```

### "EventSource is not defined" (Node.js)

**Error:**
```
ReferenceError: EventSource is not defined
```

**Solution:**

Install the `eventsource` package:

```bash
npm install eventsource
```

The SDK will automatically use it in Node.js environments.

### "Failed to fetch flags"

**Error event:**
```javascript
// Emitted via 'error' event
{
  type: 'fetch_failed',
  message: 'Failed to fetch flags...'
}
```

**Solutions:**

#### 1. SDK key is incorrect
Double-check your SDK key in the dashboard.

#### 2. SDK key expired or revoked
Generate a new SDK key.

#### 3. Project/environment mismatch
Make sure the SDK key matches your target environment.

### "Connection timeout"

**Error:**
```
Error: Connection timeout after 5000ms
```

**Solutions:**

#### 1. Increase timeout

```javascript
await client.waitForReady(10000);  // Wait 10 seconds
```

#### 2. Check network connectivity

```bash
# Test connection
curl https://sse.togglecraft.io/health
```

#### 3. Retry connection

```javascript
try {
  await client.connect();
} catch (error) {
  console.error('First attempt failed, retrying...');
  await client.reconnect();
}
```

### "Maximum reconnection attempts reached"

**Error:**
```
Warning: Maximum reconnection attempts reached, switching to slow mode
```

**This is not an error!** The SDK automatically switches to slow reconnection mode and will keep trying indefinitely.

**To monitor:**

```javascript
client.on('reconnecting', () => {
  console.log('Still trying to reconnect...');
});

client.on('ready', () => {
  console.log('Reconnected successfully!');
});
```

### "Cache quota exceeded" (Browser)

**Error:**
```
Error: QuotaExceededError: The quota has been exceeded
```

**Solutions:**

#### 1. Use memory cache instead

```javascript
const client = new ToggleCraftClient({
  cacheAdapter: 'memory'  // Don't use localStorage
});
```

#### 2. Reduce cache TTL

```javascript
const client = new ToggleCraftClient({
  cacheAdapter: 'localStorage',
  cacheTTL: 60000  // Only 1 minute
});
```

#### 3. Clear localStorage

```javascript
// Clear ToggleCraft cache
localStorage.removeItem('togglecraft_flags_cache');
```

---

## Still Having Issues?

### Check Debug Logs

Enable debug mode to see detailed logs:

```javascript
const client = new ToggleCraftClient({
  sdkKey: 'your-key',
  debug: true
});
```

### Verify SDK Version

Make sure you're using the latest version:

```bash
npm list @togglecraft/js-sdk
npm update @togglecraft/js-sdk
```

### Check Browser Compatibility

Minimum requirements:
- Chrome 61+
- Firefox 60+
- Safari 11+
- Edge 79+

### Report an Issue

If you're still stuck:

1. **GitHub Issues:** [github.com/togglecraft/js-sdk/issues](https://github.com/togglecraft/js-sdk/issues)
2. **Email Support:** support@togglecraft.io
3. **Security Issues:** security@togglecraft.io (see [SECURITY.md](../SECURITY.md))

Please include:
- SDK version
- Browser/Node.js version
- Error messages
- Debug logs
- Minimal reproduction example

---

## Related Documentation

- [API Reference](API.md) - Complete API documentation
- [Advanced Features](ADVANCED.md) - Connection pooling, rollout stages, custom configuration
- [Framework Integration](FRAMEWORKS.md) - React and Vue 3 guides
- [Security Best Practices](../SECURITY.md) - Security guidelines
- [Main README](../README.md) - Getting started guide

# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | :white_check_mark: |
| < 1.0   | :x:                |

## Reporting a Vulnerability

If you discover a security vulnerability in the ToggleCraft JavaScript SDK, please report it to us privately.

**DO NOT** open a public GitHub issue for security vulnerabilities.

### How to Report

Send an email to: **security@togglecraft.io**

Include:
- Description of the vulnerability
- Steps to reproduce
- Potential impact
- Suggested fix (if any)

### Response Timeline

- **Acknowledgment:** Within 48 hours
- **Initial Assessment:** Within 1 week
- **Fix Timeline:** Depends on severity
  - Critical: 24-48 hours
  - High: 1 week
  - Medium: 2 weeks
  - Low: Next release

### Responsible Disclosure

We follow responsible disclosure practices:
1. We'll acknowledge your report
2. We'll investigate and develop a fix
3. We'll release a security patch
4. We'll publicly credit you (if desired)

## Security Best Practices

### SDK Key Management

**❌ Never commit SDK keys to version control:**
```javascript
// DON'T DO THIS
const client = new ToggleCraftClient({
  sdkKey: 'tc_live_abc123...'  // Hard-coded key
});
```

**✅ Use environment variables:**
```javascript
// DO THIS - Browser (with build tools)
const client = new ToggleCraftClient({
  sdkKey: import.meta.env.VITE_TOGGLECRAFT_SDK_KEY
});

// DO THIS - Node.js
const client = new ToggleCraftClient({
  sdkKey: process.env.TOGGLECRAFT_SDK_KEY
});
```

### Content Security Policy (CSP)

ToggleCraft SDK is CSP-compliant. Add these directives to your CSP:

```
connect-src https://sse.togglecraft.io;
```

For self-hosted instances, replace with your SSE endpoint:

```
connect-src https://your-sse-endpoint.com;
```

### HTTPS

**Always use HTTPS in production:**

```javascript
// ✅ GOOD - HTTPS in production
const client = new ToggleCraftClient({
  url: 'https://sse.togglecraft.io',  // HTTPS only
  sdkKey: process.env.SDK_KEY
});

// ⚠️ ONLY for local development
const client = new ToggleCraftClient({
  url: 'http://localhost:8080',  // HTTP only for local dev
  sdkKey: process.env.SDK_KEY
});
```

### Secure Cache Storage

By default, the SDK uses `localStorage` for caching flags. For sensitive flags, use the memory adapter:

```javascript
import { MemoryCacheAdapter } from '@togglecraft/js-sdk';

const client = new ToggleCraftClient({
  url: 'https://sse.togglecraft.io',
  sdkKey: process.env.SDK_KEY,
  cacheAdapter: new MemoryCacheAdapter()  // No persistent storage
});
```

**Trade-offs:**
- `LocalStorageCacheAdapter` (default): Persists flags across page reloads, but stored in plaintext
- `MemoryCacheAdapter`: More secure, but flags are lost on page reload

## Known Limitations

### Client-Side SDK Keys

**Important:** SDK keys are visible to clients. Do not use server-side secrets or sensitive credentials as SDK keys.

- SDK keys should be scoped per environment (dev, staging, production)
- Rotate SDK keys if compromised
- Use separate keys for different applications if needed

### EventSource Authentication

The browser's `EventSource` API does not support custom headers, so authentication is performed via query parameter:

```
GET /api/v1/flags/stream?sdk_key=YOUR_KEY
```

This is a limitation of the EventSource specification, not the SDK. The query parameter is transmitted over HTTPS, which encrypts it in transit.

### Local Storage Exposure

When using `LocalStorageCacheAdapter` (default), cached flags are stored in browser localStorage:

- Flags are visible in browser DevTools
- Flags persist across sessions
- Flags are accessible to JavaScript on the same origin

**Recommendation:** If your flags contain sensitive configuration, use `MemoryCacheAdapter` instead.

## Dependency Security

The SDK has minimal dependencies to reduce attack surface:

- **Production Dependencies:** 0 (zero!)
- **Optional Dependencies:** `eventsource` (for Node.js environments only)
- **Dev Dependencies:** `eslint`, `typescript`

We actively monitor dependencies for security vulnerabilities using:
- `npm audit` (automated in CI)
- GitHub Dependabot alerts
- Manual security reviews

## Security Updates

Security patches are released as soon as possible after verification:

1. **Critical vulnerabilities:** Immediate patch release (1.x.y → 1.x.y+1)
2. **High vulnerabilities:** Within 1 week
3. **Medium/Low vulnerabilities:** Next minor release

Subscribe to releases on GitHub to receive security update notifications.

## Secure Development Practices

This SDK follows secure development practices:

- **No eval() or Function()** - No dynamic code execution
- **Input validation** - All user inputs are validated
- **No inline scripts** - Compatible with strict CSP
- **Minimal dependencies** - Reduces supply chain attack risk
- **Automated security scanning** - npm audit runs on every PR
- **Type safety** - TypeScript definitions catch common errors

## Contact

For security concerns, contact: **security@togglecraft.io**

For general support: **support@togglecraft.io**

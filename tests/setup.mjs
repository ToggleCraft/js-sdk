/**
 * Global test setup for all test files
 * Run with: node --test --import ./tests/setup.mjs tests/*.test.js
 *
 * This file sets up global mocks BEFORE any modules are imported,
 * preventing test hangs caused by:
 * 1. Real EventSource connections (via eventsource npm package)
 * 2. Real fetch() calls that create TCP sockets (especially heartbeat requests)
 */

// Mock EventSource BEFORE any imports
class MockEventSource {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSED = 2;

  constructor(url) {
    this.url = url;
    this.readyState = MockEventSource.CONNECTING;

    // Simulate async connection with minimal delay
    setTimeout(() => {
      this.readyState = MockEventSource.OPEN;
      if (this.onopen) {
        this.onopen();
      }
    }, 10);
  }

  close() {
    this.readyState = MockEventSource.CLOSED;
  }

  // Helper method for tests to simulate messages
  simulateMessage(data) {
    if (this.onmessage) {
      this.onmessage({ data: JSON.stringify(data) });
    }
  }

  // Helper method for tests to simulate errors
  simulateError(error) {
    if (this.onerror) {
      this.onerror(error);
    }
  }
}

// Set globally BEFORE any module imports
globalThis.EventSource = MockEventSource;

// Mock fetch() to prevent TCP socket creation from heartbeat requests
// This is the KEY fix for the hanging test issue
const originalFetch = globalThis.fetch;

globalThis.fetch = async function mockFetch(url, options) {
  const urlString = url.toString();

  // Mock heartbeat requests to prevent TCP socket creation
  if (urlString.includes('/heartbeat') || urlString.includes('/api/v1/heartbeat')) {
    // console.log('[Test Setup] Mocked heartbeat fetch:', urlString);
    return {
      ok: true,
      status: 200,
      statusText: 'OK',
      headers: new Map([['content-type', 'application/json']]),
      json: async () => ({
        success: true,
        timestamp: new Date().toISOString()
      }),
      text: async () => 'OK'
    };
  }

  // Mock flag fetch requests
  if (urlString.includes('/flags/') && urlString.includes('/v/')) {
    // console.log('[Test Setup] Mocked flags fetch:', urlString);
    return {
      ok: true,
      status: 200,
      statusText: 'OK',
      headers: new Map([['content-type', 'application/json']]),
      json: async () => ({
        version: 1,
        flags: {}
      }),
      text: async () => '{"version":1,"flags":{}}'
    };
  }

  // For any other fetch calls, use original fetch if available
  // (though tests shouldn't make real network requests)
  if (originalFetch) {
    return originalFetch(url, options);
  }

  // Fallback: return generic mock response
  return {
    ok: true,
    status: 200,
    statusText: 'OK',
    headers: new Map(),
    json: async () => ({}),
    text: async () => ''
  };
};

console.log('[Test Setup] Global mocks initialized (EventSource + fetch)');
console.log('[Test Setup] EventSource type:', typeof globalThis.EventSource);
console.log('[Test Setup] fetch type:', typeof globalThis.fetch);

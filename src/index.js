/**
 * ToggleCraft JavaScript SDK
 *
 * A lightweight, real-time feature flag SDK for JavaScript applications
 */

export { ToggleCraftClient } from './client.js';
export { Evaluator } from './evaluator.js';
export { Cache } from './cache.js';
export { WebSocketConnection } from './websocket-connection.js';
export { ConnectionPool } from './connection-pool.js';
export { SharedWebSocketConnection } from './shared-websocket-connection.js';

// Default export for convenience
import { ToggleCraftClient } from './client.js';
export default ToggleCraftClient;
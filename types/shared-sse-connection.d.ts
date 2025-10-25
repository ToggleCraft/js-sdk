/**
 * SharedSSEConnection wraps an SSEConnection to support multiple clients
 */
export class SharedSSEConnection {
    /**
     * @param {Object} config - Connection configuration
     * @param {string} poolKey - Unique key for this connection in the pool
     */
    constructor(config: Object, poolKey: string);
    config: Object;
    poolKey: string;
    clients: Set<any>;
    connection: SSEConnection | null;
    lastPayload: any;
    isConnecting: boolean;
    connectionPromise: Promise<void> | null;
    debug: any;
    onEmptyCallback: Function | null;
    /**
     * Add a client to this shared connection
     * @param {Object} client - The ToggleCraftClient instance
     * @returns {Promise<void>} Promise that resolves when client is initialized
     */
    addClient(client: Object): Promise<void>;
    /**
     * Remove a client from this shared connection
     * @param {Object} client - The ToggleCraftClient instance
     */
    removeClient(client: Object): void;
    /**
     * Connect to the SSE server
     * @param {Object} [clientToAdd] - Client to add when connecting
     * @returns {Promise<void>}
     */
    connect(clientToAdd?: Object): Promise<void>;
    /**
     * Create the actual SSE connection
     * @private
     * @returns {Promise<void>}
     */
    private createConnection;
    /**
     * Disconnect from the SSE server
     */
    disconnect(): void;
    /**
     * Force disconnect (used by pool cleanup)
     */
    forceDisconnect(): void;
    /**
     * Reconnect to the SSE server
     * @returns {Promise<void>}
     */
    reconnect(): Promise<void>;
    /**
     * Handle incoming messages from SSE
     * @private
     */
    private handleMessage;
    /**
     * Handle SSE connection
     * @private
     */
    private handleConnect;
    /**
     * Handle SSE disconnection
     * @private
     */
    private handleDisconnect;
    /**
     * Handle SSE errors
     * @private
     */
    private handleError;
    /**
     * Clean up resources
     * @private
     */
    private cleanup;
    /**
     * Check if connected
     * @returns {boolean}
     */
    isConnected(): boolean;
    /**
     * Get the number of connected clients
     * @returns {number}
     */
    getClientCount(): number;
    /**
     * Set callback for when connection becomes empty
     * @param {Function} callback
     */
    onEmpty(callback: Function): void;
    /**
     * Enable or disable debug logging
     * @param {boolean} enabled
     */
    setDebug(enabled: boolean): void;
    /**
     * Log debug messages
     * @private
     */
    private log;
}
export default SharedSSEConnection;
import { SSEConnection } from './sse-connection.js';

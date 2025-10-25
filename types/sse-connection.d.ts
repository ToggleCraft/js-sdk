export class SSEConnection {
    /**
     * @param {Object} options
     * @param {string} options.url - SSE endpoint URL (e.g., http://localhost:8080/events)
     * @param {string} options.sdkKey - SDK key for authentication
     * @param {number} [options.reconnectInterval=1000] - Initial reconnect interval
     * @param {number} [options.maxReconnectInterval=30000] - Maximum reconnect interval
     * @param {number} [options.maxReconnectAttempts=10] - Max fast reconnection attempts
     * @param {number} [options.slowReconnectInterval=60000] - Slow reconnection interval
     * @param {number} [options.heartbeatInterval=300000] - Heartbeat interval (5 minutes)
     * @param {string} [options.heartbeatDomain=https://sse.togglecraft.io] - Full URL (with protocol) for heartbeat endpoint
     * @param {boolean} [options.debug=false] - Enable debug logging
     * @param {Function} [options.onMessage] - Message handler
     * @param {Function} [options.onConnect] - Connection handler
     * @param {Function} [options.onDisconnect] - Disconnection handler
     * @param {Function} [options.onError] - Error handler
     */
    constructor(options: {
        url: string;
        sdkKey: string;
        reconnectInterval?: number | undefined;
        maxReconnectInterval?: number | undefined;
        maxReconnectAttempts?: number | undefined;
        slowReconnectInterval?: number | undefined;
        heartbeatInterval?: number | undefined;
        heartbeatDomain?: string | undefined;
        debug?: boolean | undefined;
        onMessage?: Function | undefined;
        onConnect?: Function | undefined;
        onDisconnect?: Function | undefined;
        onError?: Function | undefined;
    });
    baseUrl: string;
    sseUrl: string;
    sdkKey: string;
    reconnectInterval: number;
    maxReconnectInterval: number;
    maxReconnectAttempts: number;
    slowReconnectInterval: number;
    debug: boolean;
    heartbeatInterval: number;
    heartbeatDomain: string;
    heartbeatTimer: number | null;
    onMessage: Function;
    onConnect: Function;
    onDisconnect: Function;
    onError: Function;
    eventSource: EventSource | null;
    connected: boolean;
    reconnectAttempts: number;
    reconnectTimer: number | null;
    shouldReconnect: boolean;
    connectionId: any;
    /**
     * Connect to the SSE server
     * @returns {Promise<void>}
     */
    connect(): Promise<void>;
    /**
     * Handle incoming messages
     * @private
     */
    private handleMessage;
    /**
     * Handle disconnection
     * @private
     */
    private handleDisconnection;
    /**
     * Schedule a reconnection attempt with hybrid exponential backoff
     * @private
     */
    private scheduleReconnection;
    /**
     * Disconnect from the SSE server
     */
    disconnect(): void;
    /**
     * Reconnect to the SSE server
     */
    reconnect(): Promise<void>;
    /**
     * Check if connected
     * @returns {boolean}
     */
    isConnected(): boolean;
    /**
     * Start sending periodic heartbeats via HTTP POST
     * @private
     */
    private startHeartbeat;
    /**
     * Stop heartbeat timer
     * @private
     */
    private stopHeartbeat;
    /**
     * Send heartbeat via HTTP POST
     * This prevents zombie connections when SSE doesn't properly close
     * @private
     */
    private sendHeartbeat;
    /**
     * Log debug messages
     * @private
     */
    private log;
}
export default SSEConnection;

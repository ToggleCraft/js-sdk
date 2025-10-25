/**
 * ToggleCraft JavaScript SDK Client
 */
export class ToggleCraftClient {
    /**
     * Initialize the ToggleCraft client
     * @param {import('./types.js').ClientConfig} config - Client configuration
     */
    constructor(config: import("./types.js").ClientConfig);
    config: {
        sdkKey: string;
        url: string;
        enableCache: boolean;
        cacheAdapter: string;
        cacheTTL: number;
        reconnectInterval: number;
        maxReconnectInterval: number;
        maxReconnectAttempts: number;
        slowReconnectInterval: number;
        shareConnection: boolean;
        connectionPoolKey?: string;
        apiDomain: string;
        heartbeatDomain?: string;
        debug: boolean;
        enableRolloutStagePolling: boolean;
        rolloutStageCheckInterval: number;
        fetchJitter: number;
    };
    evaluator: Evaluator;
    cache: Cache | null;
    listeners: {
        ready: never[];
        flagsUpdated: never[];
        error: never[];
        disconnected: never[];
        reconnecting: never[];
        rolloutStageChanged: never[];
    };
    ready: boolean;
    flags: {};
    currentVersion: any;
    projectKey: any;
    environmentKey: any;
    fetchInProgress: boolean;
    rolloutStageCheckInterval: number | null;
    rolloutStagePercentages: {};
    emitFlagsUpdated: Function;
    /**
     * Initialize the connection (shared or dedicated)
     * @private
     */
    private initializeConnection;
    connection: SSEConnection | import("./shared-sse-connection.js").SharedSSEConnection | null | undefined;
    usingSharedConnection: boolean | undefined;
    /**
     * Connect to the SSE server
     * @returns {Promise<void>}
     */
    connect(): Promise<void>;
    /**
     * Disconnect from the SSE server
     */
    disconnect(): void;
    /**
     * Reconnect to the SSE server
     * @returns {Promise<void>}
     */
    reconnect(): Promise<void>;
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
     * Handle errors
     * @private
     */
    private handleError;
    /**
     * Handle flag updates from SSE
     * @private
     */
    private handleFlagsUpdate;
    /**
     * Handle version update notification from SSE
     * @private
     */
    private handleVersionUpdate;
    /**
     * Fetch flags via HTTP using versioned URL
     * Server will automatically redirect if version is outdated
     * @private
     */
    private fetchFlagsViaHttp;
    /**
     * Process a full flags payload (from HTTP or WebSocket)
     * @private
     */
    private processFlagsPayload;
    /**
     * Check if a boolean flag is enabled
     * @param {string} flagKey - The flag key
     * @param {import('./types.js').EvaluationContext} [context] - Evaluation context
     * @param {boolean} [defaultValue=false] - Default value
     * @returns {boolean}
     */
    isEnabled(flagKey: string, context?: import("./types.js").EvaluationContext, defaultValue?: boolean): boolean;
    /**
     * Get the variant for a multivariate flag
     * @param {string} flagKey - The flag key
     * @param {import('./types.js').EvaluationContext} [context] - Evaluation context
     * @param {string|null} [defaultVariant=null] - Default variant
     * @returns {string|null}
     */
    getVariant(flagKey: string, context?: import("./types.js").EvaluationContext, defaultVariant?: string | null): string | null;
    /**
     * Check if a percentage rollout flag is enabled
     * @param {string} flagKey - The flag key
     * @param {import('./types.js').EvaluationContext} [context] - Evaluation context
     * @param {boolean} [defaultValue=false] - Default value
     * @returns {boolean}
     */
    isInPercentage(flagKey: string, context?: import("./types.js").EvaluationContext, defaultValue?: boolean): boolean;
    /**
     * Get the current percentage value of a flag
     * @param {string} flagKey - The flag key
     * @returns {number|null}
     */
    getPercentage(flagKey: string): number | null;
    /**
     * Evaluate any flag type
     * @param {string} flagKey - The flag key
     * @param {import('./types.js').EvaluationContext} [context] - Evaluation context
     * @param {*} [defaultValue=false] - Default value
     * @returns {*}
     */
    evaluate(flagKey: string, context?: import("./types.js").EvaluationContext, defaultValue?: any): any;
    /**
     * Get all flag keys
     * @returns {string[]}
     */
    getAllFlagKeys(): string[];
    /**
     * Get flag metadata
     * @param {string} flagKey - The flag key
     * @returns {Object|null}
     */
    getFlagMetadata(flagKey: string): Object | null;
    /**
     * Check if a flag exists
     * @param {string} flagKey - The flag key
     * @returns {boolean}
     */
    hasFlag(flagKey: string): boolean;
    /**
     * Check if the client is ready
     * @returns {boolean}
     */
    isReady(): boolean;
    /**
     * Check if connected to SSE server
     * @returns {boolean}
     */
    isConnected(): boolean;
    /**
     * Wait for the client to be ready
     * @param {number} [timeout=5000] - Timeout in milliseconds
     * @returns {Promise<void>}
     */
    waitForReady(timeout?: number): Promise<void>;
    /**
     * Add an event listener
     * @param {import('./types.js').EventType} event - Event type
     * @param {Function} callback - Callback function
     */
    on(event: import("./types.js").EventType, callback: Function): void;
    /**
     * Add a one-time event listener
     * @param {import('./types.js').EventType} event - Event type
     * @param {Function} callback - Callback function
     */
    once(event: import("./types.js").EventType, callback: Function): void;
    /**
     * Remove an event listener
     * @param {import('./types.js').EventType} event - Event type
     * @param {Function} callback - Callback function
     */
    off(event: import("./types.js").EventType, callback: Function): void;
    /**
     * Emit an event
     * @private
     * @param {import('./types.js').EventType} event - Event type
     * @param {...any} args - Event arguments
     */
    private emit;
    /**
     * Initialize tracking of current percentages for rollout stage detection
     * @private
     */
    private initializeRolloutStageTracking;
    /**
     * Start polling for rollout stage changes
     * @private
     */
    private startRolloutStagePolling;
    /**
     * Check if any rollout stages have transitioned
     * @private
     */
    private checkRolloutStageChanges;
    /**
     * Clear evaluation cache for specific flags
     * @private
     * @param {string[]} flagKeys - Array of flag keys to clear cache for
     */
    private clearEvaluationCacheForFlags;
    /**
     * Stop rollout stage polling
     * @private
     */
    private stopRolloutStagePolling;
    /**
     * Log debug messages
     * @private
     */
    private log;
    /**
     * Clean up resources
     */
    destroy(): void;
}
export default ToggleCraftClient;
import { Evaluator } from './evaluator.js';
import { Cache } from './cache.js';
import { SSEConnection } from './sse-connection.js';

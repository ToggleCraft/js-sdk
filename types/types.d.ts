declare const _default: {};
export default _default;
export type ClientConfig = {
    /**
     * - The SSE endpoint URL
     */
    url: string;
    /**
     * - The SDK key for authentication
     */
    sdkKey: string;
    /**
     * - Whether to enable caching
     */
    enableCache?: boolean | undefined;
    /**
     * - Cache storage adapter
     */
    cacheAdapter?: "memory" | "localStorage" | undefined;
    /**
     * - Cache time-to-live in milliseconds (5 minutes)
     */
    cacheTTL?: number | undefined;
    /**
     * - Initial reconnect interval in ms
     */
    reconnectInterval?: number | undefined;
    /**
     * - Maximum reconnect interval in ms
     */
    maxReconnectInterval?: number | undefined;
    /**
     * - Maximum number of reconnect attempts
     */
    maxReconnectAttempts?: number | undefined;
    /**
     * - Whether to share SSE connections between SDK instances (connection pooling)
     */
    shareConnection?: boolean | undefined;
    /**
     * - Custom key for connection pooling (advanced use only)
     */
    connectionPoolKey?: string | undefined;
    /**
     * - Full URL (with protocol) for API requests (can be overridden for staging/dev)
     */
    apiDomain?: string | undefined;
    /**
     * - Full URL (with protocol) for heartbeat endpoint (can be overridden for staging/dev)
     */
    heartbeatDomain?: string | undefined;
    /**
     * - Enable debug logging
     */
    debug?: boolean | undefined;
    /**
     * - Enable automatic rollout stage checking
     */
    enableRolloutStagePolling?: boolean | undefined;
    /**
     * - Interval for checking rollout stages (ms)
     */
    rolloutStageCheckInterval?: number | undefined;
};
export type EvaluationContext = {
    /**
     * - User information
     */
    user?: {
        /**
         * - User ID
         */
        id?: string | undefined;
        /**
         * - User email
         */
        email?: string | undefined;
        /**
         * - User name
         */
        name?: string | undefined;
        /**
         * - User subscription plan
         */
        plan?: string | undefined;
        /**
         * - User creation date
         */
        created_at?: string | undefined;
        /**
         * - Custom user attributes
         */
        custom_attributes?: Object | undefined;
    } | undefined;
    /**
     * - Request information
     */
    request?: {
        /**
         * - IP address
         */
        ip?: string | undefined;
        /**
         * - Country code
         */
        country?: string | undefined;
        /**
         * - Region
         */
        region?: string | undefined;
        /**
         * - User agent string
         */
        user_agent?: string | undefined;
        /**
         * - Referrer URL
         */
        referer?: string | undefined;
    } | undefined;
    /**
     * - Device information
     */
    device?: {
        /**
         * - Device type (mobile, tablet, desktop)
         */
        type?: string | undefined;
        /**
         * - Operating system
         */
        os?: string | undefined;
        /**
         * - Browser name
         */
        browser?: string | undefined;
        /**
         * - App version
         */
        version?: string | undefined;
    } | undefined;
    /**
     * - Custom attributes
     */
    custom?: Object | undefined;
};
export type FlagCondition = {
    /**
     * - The attribute path to evaluate
     */
    attribute: string;
    /**
     * - The comparison operator
     */
    operator: string;
    /**
     * - The values to compare against
     */
    values: Array<string>;
    /**
     * - How to combine with other conditions
     */
    combinator?: "AND" | "OR" | undefined;
};
export type FlagRule = {
    /**
     * - Rule conditions
     */
    conditions: Array<FlagCondition>;
    /**
     * - The value to return if rule matches (boolean flags)
     */
    value: any;
    /**
     * - The variant to return (multivariate flags)
     */
    variant?: string | undefined;
    /**
     * - Whether enabled (percentage flags)
     */
    enabled?: boolean | undefined;
};
export type BooleanFlag = {
    /**
     * - Flag type
     */
    type: "boolean";
    /**
     * - Whether the flag is enabled
     */
    enabled: boolean;
    /**
     * - The default value
     */
    value: boolean;
    /**
     * - Targeting rules
     */
    rules: Array<FlagRule>;
};
export type MultivariateVariant = {
    /**
     * - Variant key
     */
    key: string;
    /**
     * - Variant name
     */
    name: string;
};
export type MultivariateFlag = {
    /**
     * - Flag type
     */
    type: "multivariate";
    /**
     * - Whether the flag is enabled
     */
    enabled: boolean;
    /**
     * - Default variant key
     */
    defaultVariant: string;
    /**
     * - Available variants
     */
    variants: Array<MultivariateVariant>;
    /**
     * - Targeting rules
     */
    rules: Array<FlagRule>;
    /**
     * - Variant weights for distribution
     */
    weights: {
        [x: string]: number;
    };
};
export type RolloutStage = {
    /**
     * - Percentage for this stage (0-100)
     */
    percentage: number;
    /**
     * - ISO8601 timestamp when stage becomes active
     */
    start_at: string;
    /**
     * - ISO8601 timestamp when stage ends (null = no end)
     */
    end_at: string | null;
};
export type PercentageFlag = {
    /**
     * - Flag type
     */
    type: "percentage";
    /**
     * - Whether the flag is enabled
     */
    enabled: boolean;
    /**
     * - Base percentage (used if no active stages)
     */
    percentage: number;
    /**
     * - Scheduled rollout stages
     */
    rollout_stages: RolloutStage[];
    /**
     * - Targeting rules
     */
    rules: Array<FlagRule>;
};
export type Flag = BooleanFlag | MultivariateFlag | PercentageFlag;
export type FlagsPayload = {
    /**
     * - Map of flag keys to flag configurations
     */
    flags: {
        [x: string]: Flag;
    };
    /**
     * - ISO 8601 timestamp
     */
    timestamp: string;
    /**
     * - Environment key
     */
    environment: string;
    /**
     * - Project key
     */
    project: string;
};
export type ActionCableMessage = {
    /**
     * - Message type (welcome, confirm_subscription, etc.)
     */
    type?: string | undefined;
    /**
     * - Channel identifier (JSON string)
     */
    identifier?: string | undefined;
    /**
     * - The actual payload for data messages
     */
    message?: FlagsPayload | undefined;
};
export type EventType = "ready" | "flagsUpdated" | "error" | "disconnected" | "reconnecting" | "rolloutStageChanged";
export type CacheEntry = {
    /**
     * - The cached value
     */
    value: any;
    /**
     * - When the entry was cached
     */
    timestamp: number;
    /**
     * - Time-to-live in milliseconds
     */
    ttl: number;
};

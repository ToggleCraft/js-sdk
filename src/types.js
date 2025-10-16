/**
 * Type definitions for ToggleCraft JavaScript SDK
 * @module types
 */

/**
 * @typedef {Object} ClientConfig
 * @property {string} url - The SSE endpoint URL
 * @property {string} sdkKey - The SDK key for authentication
 * @property {boolean} [enableCache=true] - Whether to enable caching
 * @property {'memory'|'localStorage'} [cacheAdapter='memory'] - Cache storage adapter
 * @property {number} [cacheTTL=300000] - Cache time-to-live in milliseconds (5 minutes)
 * @property {number} [reconnectInterval=1000] - Initial reconnect interval in ms
 * @property {number} [maxReconnectInterval=30000] - Maximum reconnect interval in ms
 * @property {number} [maxReconnectAttempts=10] - Maximum number of reconnect attempts
 * @property {boolean} [shareConnection=true] - Whether to share SSE connections between SDK instances (connection pooling)
 * @property {string} [connectionPoolKey] - Custom key for connection pooling (advanced use only)
 * @property {string} [apiDomain='https://sse.togglecraft.io'] - Full URL (with protocol) for API requests (can be overridden for staging/dev)
 * @property {string} [heartbeatDomain='https://sse.togglecraft.io'] - Full URL (with protocol) for heartbeat endpoint (can be overridden for staging/dev)
 * @property {boolean} [debug=false] - Enable debug logging
 * @property {boolean} [enableRolloutStagePolling=true] - Enable automatic rollout stage checking
 * @property {number} [rolloutStageCheckInterval=60000] - Interval for checking rollout stages (ms)
 */

/**
 * @typedef {Object} EvaluationContext
 * @property {Object} [user] - User information
 * @property {string} [user.id] - User ID
 * @property {string} [user.email] - User email
 * @property {string} [user.name] - User name
 * @property {string} [user.plan] - User subscription plan
 * @property {string} [user.created_at] - User creation date
 * @property {Object} [user.custom_attributes] - Custom user attributes
 * @property {Object} [request] - Request information
 * @property {string} [request.ip] - IP address
 * @property {string} [request.country] - Country code
 * @property {string} [request.region] - Region
 * @property {string} [request.user_agent] - User agent string
 * @property {string} [request.referer] - Referrer URL
 * @property {Object} [device] - Device information
 * @property {string} [device.type] - Device type (mobile, tablet, desktop)
 * @property {string} [device.os] - Operating system
 * @property {string} [device.browser] - Browser name
 * @property {string} [device.version] - App version
 * @property {Object} [custom] - Custom attributes
 */

/**
 * @typedef {Object} FlagCondition
 * @property {string} attribute - The attribute path to evaluate
 * @property {string} operator - The comparison operator
 * @property {Array<string>} values - The values to compare against
 * @property {'AND'|'OR'} [combinator='AND'] - How to combine with other conditions
 */

/**
 * @typedef {Object} FlagRule
 * @property {Array<FlagCondition>} conditions - Rule conditions
 * @property {*} value - The value to return if rule matches (boolean flags)
 * @property {string} [variant] - The variant to return (multivariate flags)
 * @property {boolean} [enabled] - Whether enabled (percentage flags)
 */

/**
 * @typedef {Object} BooleanFlag
 * @property {'boolean'} type - Flag type
 * @property {boolean} enabled - Whether the flag is enabled
 * @property {boolean} value - The default value
 * @property {Array<FlagRule>} rules - Targeting rules
 */

/**
 * @typedef {Object} MultivariateVariant
 * @property {string} key - Variant key
 * @property {string} name - Variant name
 */

/**
 * @typedef {Object} MultivariateFlag
 * @property {'multivariate'} type - Flag type
 * @property {boolean} enabled - Whether the flag is enabled
 * @property {string} defaultVariant - Default variant key
 * @property {Array<MultivariateVariant>} variants - Available variants
 * @property {Array<FlagRule>} rules - Targeting rules
 * @property {Object<string, number>} weights - Variant weights for distribution
 */

/**
 * @typedef {Object} RolloutStage
 * @property {number} percentage - Percentage for this stage (0-100)
 * @property {string} start_at - ISO8601 timestamp when stage becomes active
 * @property {string|null} end_at - ISO8601 timestamp when stage ends (null = no end)
 */

/**
 * @typedef {Object} PercentageFlag
 * @property {'percentage'} type - Flag type
 * @property {boolean} enabled - Whether the flag is enabled
 * @property {number} percentage - Base percentage (used if no active stages)
 * @property {RolloutStage[]} rollout_stages - Scheduled rollout stages
 * @property {Array<FlagRule>} rules - Targeting rules
 */

/**
 * @typedef {BooleanFlag|MultivariateFlag|PercentageFlag} Flag
 */

/**
 * @typedef {Object} FlagsPayload
 * @property {Object<string, Flag>} flags - Map of flag keys to flag configurations
 * @property {string} timestamp - ISO 8601 timestamp
 * @property {string} environment - Environment key
 * @property {string} project - Project key
 */

/**
 * @typedef {Object} ActionCableMessage
 * @property {string} [type] - Message type (welcome, confirm_subscription, etc.)
 * @property {string} [identifier] - Channel identifier (JSON string)
 * @property {FlagsPayload} [message] - The actual payload for data messages
 */

/**
 * @typedef {'ready'|'flagsUpdated'|'error'|'disconnected'|'reconnecting'|'rolloutStageChanged'} EventType
 */

/**
 * @typedef {Object} CacheEntry
 * @property {*} value - The cached value
 * @property {number} timestamp - When the entry was cached
 * @property {number} ttl - Time-to-live in milliseconds
 */

export default {};
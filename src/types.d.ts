/**
 * ToggleCraft JavaScript SDK Type Definitions
 */

export interface ClientConfig {
  /** The SDK key for authentication */
  sdkKey: string;

  /** The SSE endpoint URL (defaults to production: https://sse.togglecraft.io) */
  url?: string;

  /** Whether to enable caching (default: true) */
  enableCache?: boolean;

  /** Cache storage adapter (default: 'memory') */
  cacheAdapter?: 'memory' | 'localStorage';

  /** Cache time-to-live in milliseconds (default: 300000 = 5 minutes) */
  cacheTTL?: number;

  /** Initial reconnect interval in ms (default: 1000) */
  reconnectInterval?: number;

  /** Maximum reconnect interval in ms (default: 30000) */
  maxReconnectInterval?: number;

  /** Maximum number of fast reconnect attempts (default: 10) */
  maxReconnectAttempts?: number;

  /** Slow reconnection interval after max attempts (default: 60000) */
  slowReconnectInterval?: number;

  /** Whether to share SSE connections between SDK instances (default: true) */
  shareConnection?: boolean;

  /** Custom key for connection pooling (advanced use only) */
  connectionPoolKey?: string;

  /** Full URL for API requests (default: 'https://sse.togglecraft.io') */
  apiDomain?: string;

  /** Full URL for heartbeat endpoint (default: 'https://sse.togglecraft.io') */
  heartbeatDomain?: string;

  /** Enable debug logging (default: false) */
  debug?: boolean;

  /** Enable automatic rollout stage checking (default: true) */
  enableRolloutStagePolling?: boolean;

  /** Interval for checking rollout stages in ms (default: 60000) */
  rolloutStageCheckInterval?: number;

  /** Maximum jitter in ms for fetch requests (default: 1500) */
  fetchJitter?: number;
}

export interface EvaluationContext {
  user?: {
    id?: string;
    email?: string;
    name?: string;
    plan?: string;
    created_at?: string;
    [key: string]: any;
  };
  request?: {
    ip?: string;
    country?: string;
    region?: string;
    user_agent?: string;
    referer?: string;
    [key: string]: any;
  };
  device?: {
    type?: string;
    os?: string;
    browser?: string;
    version?: string;
    [key: string]: any;
  };
  [key: string]: any;
}

export interface FlagMetadata {
  type: 'boolean' | 'multivariate' | 'percentage';
  enabled: boolean;
  variants?: Array<{ key: string; name: string }>;
  defaultVariant?: string;
  percentage?: number;
}

export interface RolloutStageChangeEvent {
  flags: Array<{
    key: string;
    oldPercentage: number;
    newPercentage: number;
  }>;
  timestamp: string;
}

export type EventType =
  | 'ready'
  | 'flagsUpdated'
  | 'error'
  | 'disconnected'
  | 'reconnecting'
  | 'rolloutStageChanged';

export type EventCallback<T = any> = (data: T) => void;

export class ToggleCraftClient {
  constructor(config: ClientConfig);

  /** Connect to the SSE server */
  connect(): Promise<void>;

  /** Disconnect from the SSE server */
  disconnect(): void;

  /** Reconnect to the SSE server */
  reconnect(): Promise<void>;

  /** Evaluate a boolean feature flag */
  isEnabled(flagKey: string, context?: EvaluationContext, defaultValue?: boolean): boolean;
  isEnabled(flagKey: string, defaultValue: boolean): boolean;

  /** Get the variant for a multivariate flag */
  getVariant(flagKey: string, context?: EvaluationContext, defaultVariant?: string | null): string | null;
  getVariant(flagKey: string, defaultVariant: string | null): string | null;

  /** Check if user is in percentage rollout */
  isInPercentage(flagKey: string, context?: EvaluationContext, defaultValue?: boolean): boolean;
  isInPercentage(flagKey: string, defaultValue: boolean): boolean;

  /** Get the current percentage value of a flag */
  getPercentage(flagKey: string): number | null;

  /** Evaluate any flag type */
  evaluate(flagKey: string, context?: EvaluationContext, defaultValue?: any): any;

  /** Wait for the client to be ready */
  waitForReady(timeout?: number): Promise<void>;

  /** Get all flag keys */
  getAllFlagKeys(): string[];

  /** Get flag metadata */
  getFlagMetadata(flagKey: string): FlagMetadata | null;

  /** Check if a flag exists */
  hasFlag(flagKey: string): boolean;

  /** Check if the client is ready */
  isReady(): boolean;

  /** Check if connected to SSE server */
  isConnected(): boolean;

  /** Add an event listener */
  on(event: 'ready', callback: EventCallback<void>): void;
  on(event: 'flagsUpdated', callback: EventCallback<Record<string, any>>): void;
  on(event: 'rolloutStageChanged', callback: EventCallback<RolloutStageChangeEvent>): void;
  on(event: 'error', callback: EventCallback<Error | any>): void;
  on(event: 'disconnected', callback: EventCallback<void>): void;
  on(event: 'reconnecting', callback: EventCallback<void>): void;
  on(event: EventType, callback: EventCallback): void;

  /** Add a one-time event listener */
  once(event: EventType, callback: EventCallback): void;

  /** Remove an event listener */
  off(event: EventType, callback: EventCallback): void;

  /** Clean up resources */
  destroy(): void;
}

export class Evaluator {
  updateFlags(flags: Record<string, any>): void;
  evaluateBoolean(flagKey: string, context: EvaluationContext, defaultValue: boolean): boolean;
  evaluateMultivariate(flagKey: string, context: EvaluationContext, defaultVariant: string | null): string | null;
  evaluatePercentage(flagKey: string, context: EvaluationContext, defaultValue: boolean): boolean;
  getPercentage(flagKey: string): number | null;
  evaluate(flagKey: string, context: EvaluationContext, defaultValue: any): any;
  hasFlag(flagKey: string): boolean;
  getFlagKeys(): string[];
  getFlagMetadata(flagKey: string): FlagMetadata | null;
}

export class Cache {
  constructor(options?: { adapter?: 'memory' | 'localStorage'; ttl?: number });
  get(key: string): any;
  set(key: string, value: any, ttl?: number): void;
  delete(key: string): boolean;
  clear(): void;
  has(key: string): boolean;
  clearByPrefix(prefix: string): void;
  getAllFlags(): Record<string, any>;
  setAllFlags(flags: Record<string, any>, ttl?: number): void;
  destroy(): void;
}

export default ToggleCraftClient;

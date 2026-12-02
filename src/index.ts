/**
 * @vault-flow/provider-api
 *
 * TypeScript type definitions for Vault Flow media provider development.
 * This package defines the contract between the Vault Flow core and
 * media providers (e.g., Douyin, X/Twitter, Instagram).
 *
 * Providers implement the {@link VaultProvider} interface and are loaded
 * dynamically at runtime by the server's provider registry.
 */

import type { Browser, BrowserContext, Page, Response, Cookie } from 'playwright-core';

// ─── Enums ───

/**
 * Task execution result state.
 */
export enum TaskState {
  /** Task execution failed */
  Error = 0,
  /** Task completed successfully */
  Success = 1,
  /** Login session expired */
  LoginExpired = 2,
}

/**
 * Download record status.
 */
export enum DownloadStatus {
  /** Download completed */
  Success = 1,
  /** Download failed */
  Failed = 2,
  /** Download in progress */
  Downloading = 3,
}

/**
 * Media file type.
 */
export enum MediaType {
  /** Video file */
  Video = 'video',
  /** Image file */
  Image = 'image',
  /** Text content */
  Text = 'text',
}

/**
 * Download file status.
 */
export enum FileStatus {
  /** Download in progress */
  Downloading = 'downloading',
  /** Download completed */
  Success = 'success',
  /** Download failed */
  Failed = 'failed',
}

// ─── Localized String ───

/**
 * Localized string - either a plain string or a record of locale to string.
 * Supports multi-language by providing translations as key-value pairs.
 *
 * @example
 * // Plain string
 * "Douyin"
 *
 * // Multi-language
 * { "zh-CN": "抖音", "en-US": "Douyin" }
 */
export type LocalizedString = string | Record<string, string>;

// ─── Download Types ───

/**
 * Information about a single download file.
 */
export interface DownloadFile {
  /** File type (video/image/text) */
  type: MediaType;
  /** Filename including extension */
  filename: string;
  /** Download source URL */
  url: string;
  /** Current file size in bytes */
  fileSize: number;
  /** Expected file size in bytes */
  fileExpectedSize: number;
  /** File download status */
  fileStatus: FileStatus;
}

/**
 * Download record data for creating or updating download records.
 */
export interface DownloadData {
  /** Unique content identifier on the platform */
  id: string;
  /** Content author display name */
  author: string;
  /** Author's platform ID */
  authorId: string;
  /** Content description or title */
  desc: string;
  /** Download status */
  state: DownloadStatus;
  /** Status message (displayed in UI) */
  stateMessage: string;
  /** List of files */
  files: DownloadFile[];
  /** Additional metadata */
  dataJson: Record<string, unknown>;
}

// ─── Download API ───

/**
 * One downloadable file of a work. The core executes the actual transfer
 * (providers never download files themselves).
 */
export interface DownloadFileRequest {
  /** File type (video/image/text) */
  type: MediaType;
  /** Filename including extension */
  filename: string;
  /**
   * Candidate source URLs, tried in order until one succeeds.
   */
  urls: string[];
  /** Extra request headers sent with the download (Cookie, Referer, Origin, ...) */
  headers?: Record<string, string>;
  /** Absolute destination path of the file on disk */
  savePath: string;
}

/**
 * Batch download request for one work (post/item): all of its files at once.
 * The core downloads them (bounded concurrency, fixed retries), writes the
 * download record, and reports the outcome through the returned result and
 * optional {@link ProviderContext.onDownloadEvent} events.
 */
export interface DownloadRequest {
  /** Work/content identifier — also the download-record key */
  postId: string;
  /** Author display name (record metadata) */
  author?: string;
  /** Author's platform ID (record metadata) */
  authorId?: string;
  /** Content description or title (record metadata) */
  desc?: string;
  /** All files of this work */
  files: DownloadFileRequest[];
  /** Additional metadata stored with the record */
  dataJson?: Record<string, unknown>;
  /**
   * Outcome recorded when `files` is empty — e.g. a work with no downloadable
   * media. Defaults to a failed "no download urls" record.
   */
  emptyOutcome?: { success: boolean; message: string };
}

/**
 * Download lifecycle events surfaced to providers.
 *
 * - `start` — batch started
 * - `end` — batch finished (all files settled)
 * - `wait` — file queued, waiting for a download slot
 * - `complete` — file downloaded successfully
 * - `error` — file failed after all attempts
 */
export type DownloadEventType = 'start' | 'end' | 'wait' | 'complete' | 'error';

/** A single download lifecycle event. */
export interface DownloadEvent {
  type: DownloadEventType;
  /** Work/content identifier */
  postId: string;
  /** File the event refers to — absent on batch-level `start`/`end` */
  filename?: string;
  /** Bytes written (on `complete`) */
  size?: number;
  /** Failure message (on `error`) */
  message?: string;
}

/** Per-file outcome of a batch download. */
export interface DownloadFileResult {
  filename: string;
  /** True when the file was downloaded successfully */
  success: boolean;
  /** Bytes written to disk */
  size: number;
  /** The source URL that succeeded */
  url?: string;
  /** Failure message when `success` is false */
  error?: string;
}

/** Result of a batch download. */
export interface DownloadResult {
  postId: string;
  /** Per-file outcomes, in request order */
  files: DownloadFileResult[];
  /** True when every file succeeded */
  success: boolean;
}

// ─── Provider Storage ───

/**
 * Provider persistent storage interface.
 * Key-value storage scoped to the current task, backed by JSON files on disk.
 * Intended for provider-internal data (e.g., cursors, caches), not for task config.
 */
export interface ProviderStorage {
  /**
   * Get a value by key.
   * @param key - Storage key
   * @returns Stored value, or undefined if not found
   */
  get<T = unknown>(key: string): T | undefined;

  /**
   * Set a value by key.
   * @param key - Storage key
   * @param value - Value to store
   */
  set<T = unknown>(key: string, value: T): void;

  /**
   * Remove a value by key.
   * @param key - Storage key
   */
  remove(key: string): void;

  /**
   * Get all storage keys.
   * @returns Array of storage keys
   */
  keys(): string[];

  /**
   * Clear all storage data for this provider.
   */
  clear(): void;
}

// ─── Task Config ───

/**
 * Task configuration stored in the database.
 * Contains all user-configured parameters for a task (cookies, downloadPath, etc.).
 * Providers read this instead of using storage for config.
 */
export interface TaskConfig {
  [key: string]: unknown;
}

// ─── Provider Result Types ───

/**
 * Result of successfully adding a task.
 */
export interface AddTaskResult {
  /** Operation succeeded */
  success: true;
  /** Task display name (typically username) */
  name: string;
}

/**
 * Result of successfully deleting a task.
 */
export interface DeleteTaskResult {
  /** Operation succeeded */
  success: true;
}

/**
 * Task execution result.
 */
export interface ExecuteTaskResult {
  /** Execution result state */
  state: TaskState;
  /** Result message */
  message: string;
  /** Number of successful downloads */
  downloaded: number;
  /** Number of failed downloads */
  failed: number;
  /** Total items processed */
  total: number;
  /** Execution duration in milliseconds */
  duration: number;
}

/**
 * Provider operation failure result.
 * Returned when an operation fails. Server will reject config save on error.
 */
export interface TaskErrorResult {
  /** Operation failed */
  success: false;
  /** Error message */
  message: string;
}

// ─── QR Code Types ───

/**
 * QR code payload returned by {@link VaultProvider.getQrcode}.
 */
export interface QrcodeResult {
  /** Operation succeeded */
  success: true;
  /** QR code image as a data URL (e.g. "data:image/png;base64,...") */
  image: string;
}

/**
 * QR scan status reported by {@link ProviderContext.emitQrcodeScanResult}.
 */
export type QrcodeScanStatus = 'scanned' | 'succeeded' | 'failed';

/**
 * QR scan progress/result pushed by the provider.
 */
export interface QrcodeScanResult {
  /** Scan status */
  status: QrcodeScanStatus;
  /** Logged-in cookie string — only present when status is 'succeeded' */
  cookies?: string;
  /** Error message — only present when status is 'failed' */
  message?: string;
}

// ─── Browser Types ───

/**
 * Playwright browser types re-exported for provider convenience.
 *
 * The Vault Flow core owns the single Playwright browser instance and hands
 * out isolated {@link BrowserContext}s via {@link ProviderContext.getBrowserContext}.
 * Providers receive live objects from the core — they must NOT install or
 * launch any browser engine themselves.
 */
export type { Browser, BrowserContext, Page, Response, Cookie };

// ─── Provider Context ───

/**
 * Provider context passed during task operations.
 * Contains all necessary utilities and state for a provider to execute its logic.
 */
export interface ProviderContext {
  /** Current task ID */
  taskId: string;

  /**
   * Task configuration from the database.
   * Contains all user-configured parameters (cookies, downloadPath, etc.).
   * Providers should read config from here, not from storage.
   */
  config: TaskConfig;

  /**
   * Persistent storage for provider-internal data (cursors, caches, etc.).
   * Scoped to the current task. Not intended for task config.
   */
  storage: ProviderStorage;

  /** Global download directory path */
  downloadDir: string;

  /** Current app locale (e.g. "zh-CN", "en-US"). Use for localized error messages. */
  locale: string;

  /** App version */
  version: string;

  /**
   * Get the persistent Playwright BrowserContext for `key`, creating it on first use.
   *
   * The core guarantees a single browser process; different keys map to isolated
   * BrowserContexts (separate cookies / localStorage) so providers never share state.
   * Context data is persisted across runs by the core, keeping the login state alive.
   *
   * Rules for providers:
   * - Pass a stable key (recommended: `ctx.taskId`).
   * - Only open/close `Page`s on the context; never call `context.close()` or
   *   launch/close any browser — the core owns their lifecycle.
   *
   * @param key - Provider-defined identity for the desired BrowserContext
   * @returns The BrowserContext bound to `key`
   */
  getBrowserContext(key: string): Promise<BrowserContext>;

  /**
   * Save the entire task config to the database.
   * Use this to update config during task execution (e.g., rewriting cookies after refresh).
   * @param config - The complete config object to save
   */
  saveConfig(config: TaskConfig): void;

  /**
   * Download all files of one work. The core executes the transfers
   * (bounded concurrency with a waiting queue, fixed retries/timeout) and
   * manages the download record — providers never write download records
   * themselves.
   * @param request - Work metadata and its files (URLs, headers, save paths)
   * @returns Per-file outcome summary
   */
  download(request: DownloadRequest): Promise<DownloadResult>;

  /**
   * Subscribe to download lifecycle events (`start`/`end`/`wait`/`complete`/
   * `error`) for logging or progress reporting. Optional — the promise result
   * of {@link ProviderContext.download} is enough for control flow.
   * @param handler - Event callback
   * @returns Unsubscribe function
   */
  onDownloadEvent(handler: (event: DownloadEvent) => void): () => void;

  /**
   * Emit task progress event to UI.
   * @param processed - Number of items processed
   * @param total - Total number of items
   */
  emitTaskProgress(processed: number, total: number): void;

  /**
   * Push a refreshed QR code image to the UI (provider-initiated refresh).
   * Call this when the provider replaces the current login QR code — e.g. the
   * previous code expired and the login page produced a new one.
   * @param image - New QR code image as a data URL (e.g. "data:image/png;base64,...")
   */
  emitQrcodeUpdate(image: string): void;

  /**
   * Report QR scan progress/result to the UI.
   * Emit `scanned` once when the code is scanned but not yet confirmed,
   * then exactly one terminal state (`succeeded` with cookies, or `failed`).
   * @param result - Scan progress/result
   */
  emitQrcodeScanResult(result: QrcodeScanResult): void;

  /**
   * Check if a content has been successfully downloaded.
   * @param postId - Content identifier
   * @returns Whether a successful download record exists
   */
  hasSuccessfulDownloadRecord(postId: string): boolean;

  /**
   * Check if a content has any download record.
   * @param postId - Content identifier
   * @returns Whether any download record exists
   */
  hasPostDownloadRecord(postId: string): boolean;

  /**
   * Add a log entry.
   * @param level - Log level (info/warn/error)
   * @param message - Log message
   */
  addLog(level: string, message: string): void;

  /** File system utilities */
  fs: {
    /**
     * Check if a path exists.
     * @param path - File or directory path
     * @returns Whether the path exists
     */
    existsSync(path: string): boolean;
    /**
     * Create a directory.
     * @param path - Directory path
     * @param options - Options (e.g., { recursive: true })
     */
    mkdirSync(path: string, options?: { recursive?: boolean }): void;
    /**
     * Synchronously read file contents.
     * @param path - File path
     * @returns File contents as string
     */
    readFileSync(path: string): string;
    /**
     * Synchronously write file contents (replaces the file).
     * @param path - File path
     * @param data - Text or binary data to write
     */
    writeFileSync(path: string, data: string | Uint8Array): void;
    /**
     * Synchronously append to a file. Lets callers stream large downloads to
     * disk chunk by chunk instead of buffering whole files in memory.
     * @param path - File path
     * @param data - Text or binary data to append
     */
    appendFileSync(path: string, data: string | Uint8Array): void;
  };

  /** Path utilities */
  path: {
    /**
     * Join multiple path segments.
     * @param paths - Path segments
     * @returns Joined path
     */
    join(...paths: string[]): string;
  };
}

// ─── Vault Provider Interface ───

/**
 * Main interface that providers must implement.
 * Each provider handles authentication, content fetching, and download
 * logic for a specific media platform.
 */
export interface VaultProvider {
  /**
   * Validate task creation. Checks cookies/credentials and returns task name.
   * Do NOT save config here — server handles persistence after this returns success.
   * @param ctx - Provider context with config from database
   * @returns Task name on success, or error
   */
  addTask(ctx: ProviderContext): Promise<AddTaskResult | TaskErrorResult>;

  /**
   * Delete a task. Server has already verified no associated downloads exist.
   * @param ctx - Provider context
   * @param taskId - Task ID
   * @returns Deletion result
   */
  deleteTask(ctx: ProviderContext, taskId: string): Promise<DeleteTaskResult | TaskErrorResult>;

  /**
   * Execute a task. Main download logic.
   * @param ctx - Provider context with config
   * @returns Execution result with stats
   */
  executeTask(ctx: ProviderContext): Promise<ExecuteTaskResult>;

  /**
   * Called when task config is updated by the user.
   * Implement if provider needs to react to config changes (e.g., re-validate cookies).
   * Server saves config to database AFTER this returns success.
   * @param ctx - Provider context with new config
   * @param taskId - Task ID
   * @returns Success or error — error prevents config from being saved
   */
  onTaskConfigUpdate(ctx: ProviderContext, taskId: string): Promise<DeleteTaskResult | TaskErrorResult>;

  /**
   * Generate a login QR code for a `cookies` config field whose manifest entry
   * has `qrcode: true`. Called when the user clicks the QR button in the UI.
   *
   * Implementations should start a background scan session and report progress
   * via {@link ProviderContext.emitQrcodeScanResult} / push refreshed codes via
   * {@link ProviderContext.emitQrcodeUpdate} until the session ends
   * (success / failure / {@link VaultProvider.cancelQrcode}).
   *
   * @param ctx - Provider context. `ctx.taskId` correlates this QR session.
   * @returns The QR code image on success, or error
   */
  getQrcode?(ctx: ProviderContext): Promise<QrcodeResult | TaskErrorResult>;

  /**
   * Cancel an ongoing QR code session started by {@link VaultProvider.getQrcode}.
   * Called when the user dismisses the QR UI. Stop background polling / close
   * any pages opened for the session. Must be safe to call when no session is active.
   * @param ctx - Provider context
   * @returns Success or error
   */
  cancelQrcode?(ctx: ProviderContext): Promise<DeleteTaskResult | TaskErrorResult>;
}

// ─── Provider Definition ───

/**
 * Provider factory function type.
 * Each provider package must export a default function of this type.
 *
 * @example
 * ```typescript
 * const createMyProvider: ProviderDefinition = () => new MyProvider();
 * export default createMyProvider;
 * ```
 */
export type ProviderDefinition = () => VaultProvider;

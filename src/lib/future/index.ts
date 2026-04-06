/**
 * Future expansion hooks (not implemented).
 * Android WebView / Flutter wrapper, cloud sync, and multi-user accounts
 * can integrate here without refactoring core domain logic.
 */

export type FutureAuthUser = { id: string; displayName: string };

/** Placeholder for a future sync adapter (e.g. REST or WebSocket). */
export interface CloudSyncAdapter {
  pushProject(projectId: string): Promise<void>;
  pullProjects(): Promise<void>;
}

/** Placeholder for multi-user / workspace identity. */
export interface AccountContext {
  userId: string | null;
  tenantId: string | null;
}

export const futureStub = {
  cloudSync: null as CloudSyncAdapter | null,
  account: null as AccountContext | null,
};

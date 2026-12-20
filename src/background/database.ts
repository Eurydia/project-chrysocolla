import { type IDBPDatabase, openDB } from "idb";
import { LegacyBlockedChannelSchema } from "#/types/block-record.ts";
import type { BlockedChannelDb } from "#/types/blocked-channel-db.d.ts";

const DB_NAME = "youtube-channel-blocker";
const STORE = "blocked-channels";
const BLOCK_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

let databasePromise: Promise<IDBPDatabase<BlockedChannelDb>> | undefined;

export function appDatabase(): Promise<IDBPDatabase<BlockedChannelDb>> {
  databasePromise ??= openDB<BlockedChannelDb>(DB_NAME, 2, {
    async upgrade(database, oldVersion, _newVersion, transaction) {
      if (oldVersion === 0) {
        database.createObjectStore(STORE, { keyPath: "key" });
        return;
      }
      if (oldVersion < 2) {
        const store = transaction.objectStore(STORE);
        let cursor = await store.openCursor();
        while (cursor) {
          const legacy = LegacyBlockedChannelSchema.safeParse(cursor.value);
          if (legacy.success) {
            await cursor.update({
              ...legacy.data,
              expiresAt: legacy.data.blockedAt + BLOCK_DURATION_MS,
            });
          }
          cursor = await cursor.continue();
        }
      }
    },
    terminated() {
      databasePromise = undefined;
    },
  }).catch((error) => {
    databasePromise = undefined;
    throw error;
  });
  return databasePromise;
}

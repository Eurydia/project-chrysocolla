import type { DBSchema } from "idb";
import type { BlockedChannel } from "#/types/block-record.ts";

export interface BlockedChannelDb extends DBSchema {
  "blocked-channels": {
    key: string;
    value: BlockedChannel;
  };
}

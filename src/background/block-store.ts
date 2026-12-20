import type { Channel } from "#/types/channel.ts";
import {
  type BlockedChannel,
  BlockedChannelSchema,
} from "#/types/block-record.ts";
import { appDatabase } from "#/background/database.ts";

const STORE = "blocked-channels";
const BLOCK_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

async function readChannels(): Promise<BlockedChannel[]> {
  const database = await appDatabase();
  return BlockedChannelSchema.array().parse(await database.getAll(STORE));
}

async function removeChannels(keys: string[]): Promise<void> {
  if (!keys.length) return;
  const database = await appDatabase();
  const transaction = database.transaction(STORE, "readwrite");
  await Promise.all(keys.map((key) => transaction.store.delete(key)));
  await transaction.done;
}

export async function listActiveChannels(): Promise<{
  channels: BlockedChannel[];
  removedExpired: boolean;
}> {
  const all = await readChannels();
  const now = Date.now();
  const channels = all.filter((channel) => channel.expiresAt > now);
  const expired = all.filter((channel) => channel.expiresAt <= now);
  await removeChannels(expired.map((channel) => channel.key));
  return { channels, removedExpired: expired.length > 0 };
}

export async function blockChannel(
  channel: Channel,
  aliases: string[],
): Promise<BlockedChannel> {
  const all = await readChannels();
  const now = Date.now();
  const existing = all.find(
    (item) =>
      item.expiresAt > now &&
      item.aliases.some((alias) => aliases.includes(alias)),
  );
  const record = BlockedChannelSchema.parse({
    key: existing?.key ?? channel.key,
    name: channel.name,
    url: channel.url,
    aliases: [...new Set([...(existing?.aliases ?? []), ...aliases])],
    blockedAt: now,
    expiresAt: now + BLOCK_DURATION_MS,
  });
  const database = await appDatabase();
  const transaction = database.transaction(STORE, "readwrite");
  await transaction.store.put(record);
  await transaction.done;
  return record;
}

export async function unblockChannel(key: string): Promise<void> {
  await removeChannels([key]);
}

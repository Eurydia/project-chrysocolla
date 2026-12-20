import { channelFromUrl } from "#/channel-url.ts";
import type { Channel } from "#/types/channel.ts";
import {
  blockChannel,
  listActiveChannels,
  unblockChannel,
} from "#/background/block-store.ts";
import { RequestSchema } from "#/types/messages.ts";

const EXPIRY_ALARM = "expire-blocked-channels";

async function broadcastChange(): Promise<void> {
  let tabs: Array<{ id?: number }>;
  try {
    tabs = await browser.tabs.query({});
  } catch (error) {
    console.error("Could not notify YouTube tabs:", error);
    return;
  }
  await Promise.allSettled(
    tabs
      .filter((tab) => tab.id !== undefined)
      .map((tab) =>
        browser.tabs.sendMessage(tab.id!, { type: "channelsChanged" })
      ),
  );
}

async function refreshChannels() {
  const { channels, removedExpired } = await listActiveChannels();
  const nextExpiry = channels.reduce(
    (earliest, channel) => Math.min(earliest, channel.expiresAt),
    Infinity,
  );
  if (Number.isFinite(nextExpiry)) {
    await browser.alarms.create(EXPIRY_ALARM, { when: nextExpiry });
  } else {
    await browser.alarms.clear(EXPIRY_ALARM);
  }
  if (removedExpired) await broadcastChange();
  return channels;
}

browser.runtime.onMessage.addListener((message: unknown) => {
  const parsed = RequestSchema.safeParse(message);
  if (!parsed.success) return undefined;
  const request = parsed.data;

  if (request.type === "list") return refreshChannels();
  if (request.type === "block") {
    return (async () => {
      const channels: Channel[] = [];
      for (const candidate of request.channels) {
        const channel = channelFromUrl(candidate.url, candidate.name);
        if (channel) channels.push(channel);
      }
      const primary = channels.find((channel) =>
        channel.key.startsWith("/channel/")
      ) ??
        channels[0];
      if (!primary) throw new Error("Channel URL could not be identified.");
      const record = await blockChannel(
        primary,
        channels.map((channel) => channel.key),
      );
      await refreshChannels();
      await broadcastChange();
      return record;
    })();
  }
  if (request.type === "unblock") {
    return (async () => {
      await unblockChannel(request.key);
      await refreshChannels();
      await broadcastChange();
      return true;
    })();
  }
  return undefined;
});

browser.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === EXPIRY_ALARM) {
    void refreshChannels().catch((error) =>
      console.error("Could not expire blocked channels:", error)
    );
  }
});

browser.runtime.onStartup.addListener(() => {
  void refreshChannels().catch((error) =>
    console.error("Could not refresh blocked channels:", error)
  );
});

import { BlockedChannelSchema } from "#/types/block-record.ts";
import { channelFromUrl } from "#/channel-url.ts";
import type { Channel } from "#/types/channel.ts";
import { ChannelsChangedSchema } from "#/types/messages.ts";
import { triggerDontRecommendChannel } from "#/content/recommendation-menu.ts";

const CARD_SELECTOR = [
  "ytd-rich-grid-media",
  "ytd-video-renderer",
  "ytd-compact-video-renderer",
  "ytd-grid-video-renderer",
  "ytd-playlist-video-renderer",
  "ytd-reel-item-renderer",
  "ytd-reel-video-renderer",
  "ytd-rich-grid-slim-media",
  "yt-lockup-view-model",
].join(", ");

const removedCards = new Map<Comment, HTMLElement>();
let blockedKeys = new Set<string>();
let ready = false;
let scanTimer: number | undefined;

function channelsIn(element: Element): Channel[] {
  const channels = new Map<string, Channel>();
  for (const anchor of element.querySelectorAll<HTMLAnchorElement>("a[href]")) {
    const channel = channelFromUrl(anchor.href, anchor.textContent ?? "");
    if (channel) channels.set(channel.key, channel);
  }
  return [...channels.values()];
}

function isBlocked(channels: Channel[]): boolean {
  return channels.some((channel) => blockedKeys.has(channel.key));
}

function isCurrentShort(card: HTMLElement): boolean {
  if (!location.pathname.startsWith("/shorts/")) return false;
  for (const anchor of card.querySelectorAll<HTMLAnchorElement>("a[href]")) {
    try {
      if (new URL(anchor.href).pathname === location.pathname) return true;
    } catch {
      continue;
    }
  }
  return false;
}

async function blockFrom(
  element: HTMLElement,
  button: HTMLButtonElement,
): Promise<void> {
  button.disabled = true;
  try {
    const channels = channelsIn(element);
    if (!channels.length) throw new Error("No channel link was found.");

    try {
      await triggerDontRecommendChannel(element);
    } catch (error) {
      console.error("Could not select YouTube channel feedback:", error);
    }
    await browser.runtime.sendMessage({ type: "block", channels });
    await reloadBlockedChannels();
  } catch (error) {
    console.error("YouTube Channel Blocker:", error);
    globalThis.alert("Could not block this video's channel.");
    button.disabled = false;
  }
}

function ensureButton(element: HTMLElement, channel: Channel): void {
  let button = element.querySelector<HTMLButtonElement>(
    ":scope > .ytcb-block-button",
  );
  if (!button) {
    button = document.createElement("button");
    button.type = "button";
    button.className = "ytcb-block-button";
    button.textContent = "×";
    const createdButton = button;
    button.addEventListener("pointerdown", (event) => event.stopPropagation());
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      void blockFrom(element, createdButton);
    });
    element.prepend(button);
  }
  button.setAttribute("aria-label", `Block channel ${channel.name}`);
  button.title = `Block ${channel.name}`;
}

function scanCard(card: HTMLElement): void {
  if (!card.isConnected) return;
  const channels = channelsIn(card);
  if (isBlocked(channels)) {
    if (isCurrentShort(card)) location.replace("https://www.youtube.com/");
    const placeholder = document.createComment("Blocked channel video");
    card.replaceWith(placeholder);
    removedCards.set(placeholder, card);
    return;
  }
  if (channels.length) ensureButton(card, channels[0]);
  else card.querySelector(":scope > .ytcb-block-button")?.remove();
}

function restoreUnblockedCards(): void {
  for (const [placeholder, card] of removedCards) {
    if (!placeholder.isConnected) {
      removedCards.delete(placeholder);
      continue;
    }
    if (isBlocked(channelsIn(card))) continue;
    placeholder.replaceWith(card);
    removedCards.delete(placeholder);
  }
}

function scanOwner(): void {
  const owner = document.querySelector<HTMLElement>(
    "ytd-watch-flexy ytd-video-owner-renderer",
  );
  if (!owner) return;
  const channels = channelsIn(owner);

  if (isBlocked(channels)) {
    location.replace("https://www.youtube.com/");
    return;
  }
  if (channels.length) ensureButton(owner, channels[0]);
}

function scan(): void {
  if (!ready) return;
  restoreUnblockedCards();
  for (const card of document.querySelectorAll<HTMLElement>(CARD_SELECTOR)) {
    scanCard(card);
  }
  scanOwner();
}

function queueScan(): void {
  if (scanTimer !== undefined) return;
  scanTimer = setTimeout(() => {
    scanTimer = undefined;
    scan();
  }, 120);
}

async function reloadBlockedChannels(): Promise<void> {
  const channels = BlockedChannelSchema.array().parse(
    await browser.runtime.sendMessage({ type: "list" }),
  );
  blockedKeys = new Set(channels.flatMap((channel) => channel.aliases));
  ready = true;
  queueScan();
}

browser.runtime.onMessage.addListener((message: unknown) => {
  if (ChannelsChangedSchema.safeParse(message).success) {
    void reloadBlockedChannels();
  }
});

new MutationObserver(queueScan).observe(document.documentElement, {
  childList: true,
  subtree: true,
});
void reloadBlockedChannels().catch((error) => {
  console.error("Could not load blocked channels:", error);
  ready = true;
  queueScan();
});

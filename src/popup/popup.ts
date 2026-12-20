import { BlockedChannelSchema } from "#/types/block-record.ts";

const list = document.querySelector<HTMLUListElement>("#blocked-list")!;
const status = document.querySelector<HTMLElement>("#status")!;

async function render(): Promise<void> {
  const channels = BlockedChannelSchema.array().parse(
    await browser.runtime.sendMessage({ type: "list" }),
  );
  list.replaceChildren();
  status.textContent = channels.length ? "" : "No channels blocked yet.";

  for (const channel of channels.sort((a, b) => a.name.localeCompare(b.name))) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = channel.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = channel.name;

    const expiry = document.createElement("time");
    expiry.dateTime = new Date(channel.expiresAt).toISOString();
    expiry.textContent = `Unblocks ${
      new Date(
        channel.expiresAt,
      ).toLocaleString()
    }`;

    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Unblock";
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        await browser.runtime.sendMessage({
          type: "unblock",
          key: channel.key,
        });
        await render();
      } catch (error) {
        console.error("Could not unblock channel:", error);
        status.textContent = "Could not unblock this channel.";
        button.disabled = false;
      }
    });

    item.append(link, expiry, button);
    list.append(item);
  }
}

void render().catch((error) => {
  console.error("Could not load blocked channels:", error);
  status.textContent = "Could not load blocked channels.";
});

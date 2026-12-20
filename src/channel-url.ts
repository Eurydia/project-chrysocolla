import { type Channel, ChannelSchema } from "#/types/channel.ts";

function isYouTubeHost(hostname: string): boolean {
  return hostname === "youtube.com" || hostname === "www.youtube.com" ||
    hostname === "m.youtube.com";
}

export function channelFromUrl(href: string, name = ""): Channel | null {
  let url: URL;
  try {
    url = new URL(href, "https://www.youtube.com");
  } catch {
    return null;
  }
  if (!isYouTubeHost(url.hostname)) return null;

  const parts = url.pathname.split("/").filter(Boolean);
  const first = parts[0];
  const second = parts[1];
  let path: string;
  if (first?.startsWith("@") && first.length > 1) {
    path = `/${first.toLowerCase()}`;
  } else if (
    second && (first === "channel" || first === "user" || first === "c")
  ) {
    path = `/${first}/${first === "channel" ? second : second.toLowerCase()}`;
  } else {
    return null;
  }

  const result = ChannelSchema.safeParse({
    key: path,
    name: name.trim() || path.split("/").at(-1),
    url: `https://www.youtube.com${path}`,
  });
  return result.success ? result.data : null;
}

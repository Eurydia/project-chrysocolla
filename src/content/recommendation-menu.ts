function visibleMenuItems(): HTMLElement[] {
  const menus = [...document.querySelectorAll<HTMLElement>('[role="menu"]')];
  for (const menu of menus.reverse()) {
    if (!menu.getClientRects().length) continue;
    const items = [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')]
      .filter((item) => item.getClientRects().length > 0);
    if (items.length) return items;
  }
  return [];
}

function waitForMenuItems(): Promise<HTMLElement[]> {
  const current = visibleMenuItems();
  if (current.length) return Promise.resolve(current);

  return new Promise((resolve) => {
    const observer = new MutationObserver(() => {
      const items = visibleMenuItems();
      if (items.length) finish(items);
    });
    const timeout = setTimeout(() => finish([]), 1500);
    function finish(items: HTMLElement[]): void {
      clearTimeout(timeout);
      observer.disconnect();
      resolve(items);
    }
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });
  });
}

function isDontRecommendChannel(item: HTMLElement): boolean {
  const label = (item.textContent ?? "")
    .replaceAll("’", "'")
    .replaceAll("\n", " ")
    .replaceAll("\t", " ")
    .split(" ")
    .filter(Boolean)
    .join(" ")
    .trim()
    .toLowerCase();
  return label.includes("don't recommend channel") ||
    label.includes("do not recommend channel");
}

export async function triggerDontRecommendChannel(
  card: HTMLElement,
): Promise<boolean> {
  const menuButton = card.querySelector<HTMLButtonElement>(
    'ytd-menu-renderer button[aria-label="Action menu"], button[aria-label="More actions"], button[aria-label="Action menu"]',
  );
  if (!menuButton) return false;

  menuButton.click();
  const items = await waitForMenuItems();
  const item = items.find(isDontRecommendChannel);
  if (!item) {
    if (items.length) menuButton.click();
    return false;
  }
  (item.querySelector<HTMLElement>('tp-yt-paper-item[role="menuitem"]') ?? item)
    .click();
  return true;
}

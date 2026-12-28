/**
 * host.openLink 的空串兜底逻辑（无 Obsidian 运行时依赖，便于单测）。
 */
export function openLinkIfNonEmpty<TEvent, TMod>(
  href: string,
  ev: TEvent,
  openLinkText: (linktext: string, sourcePath: string, newLeaf: TMod) => unknown,
  sourcePath: () => string,
  isModEvent: (ev: NoInfer<TEvent>) => TMod,
): boolean {
  const target = href.trim();
  if (!target) return false;
  void openLinkText(target, sourcePath(), isModEvent(ev));
  return true;
}

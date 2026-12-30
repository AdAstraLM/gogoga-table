/**
 * 实时预览里按 ↑ / ↓ 跨过整块表格装饰（含紧邻的隐藏注释行）的纯逻辑计算。
 * 只认 `spec.block === true` 的装饰，避开表标题/表注的 `Decoration.line` 标记；
 * 引用块 / callout 里的落点保持在 `>` 前缀之后。
 */

import type { Line, Text } from "@codemirror/state";
import type { DecorationSet } from "@codemirror/view";
import { linePrefix } from "../core/find";

export interface BlockSpan {
  from: number;
  to: number;
  callout: boolean;
}

export type CrossTableResult =
  | { kind: "pass" }
  | { kind: "stay" }
  | { kind: "move"; pos: number };

const MAX_CONTIGUOUS_BLOCKS = 16;

/** 取覆盖 `pos` 的块级装饰（忽略 `Decoration.line`） */
export function blockAtPos(deco: DecorationSet, pos: number): BlockSpan | null {
  let hit: BlockSpan | null = null;
  deco.between(pos, pos, (from, to, value) => {
    const spec = value.spec as { block?: unknown; widget?: { callout?: unknown }; callout?: unknown };
    if (!spec.block) return undefined;
    if (pos >= from && pos <= to) {
      hit = { from, to, callout: Boolean(spec.widget?.callout || spec.callout) };
      return false;
    }
    return undefined;
  });
  return hit;
}

/** `pos` 是否落在折叠范围内 */
export function inFoldedRange(folded: DecorationSet | null | undefined, pos: number): boolean {
  if (!folded || folded.size === 0) return false;
  let hit = false;
  folded.between(pos, pos, (from, to) => {
    if (pos >= from && pos <= to) {
      hit = true;
      return false;
    }
    return undefined;
  });
  return hit;
}

/** 计算跨过表格后在目标行的落点：保留相对列偏移，引用块/callout 内始终落在 `>` 后 */
export function targetPosOnLine(curText: string, curCh: number, targetLine: Line): number {
  const curPrefix = linePrefix(curText);
  const curMin = curPrefix.includes(">") ? curPrefix.length : 0;
  const relCol = Math.max(0, curCh - curMin);
  const targetPrefix = linePrefix(targetLine.text);
  const targetMin = targetPrefix.includes(">") ? targetPrefix.length : 0;
  const targetCh = Math.min(targetLine.length, targetMin + relCol);
  return targetLine.from + targetCh;
}

/**
 * 判断光标在 `head` 处按方向 `dir`（-1 上 / +1 下）时是否需要接管并跨过表格块。
 * - `movedHead` 为 `view.moveVertically` 的试算位置：仍在当前逻辑行内（折行段落）则交还默认处理；
 * - 遇到折叠范围则交还默认处理；
 * - 跨过所有紧邻的块级装饰（表格 + 注释行，或相邻多张表），非装饰行（`^id`、`TBLFM`、`%%`、Linter 空行）保持可达；
 * - 撞到文档开头或末尾没有下一行时返回 `stay`，避免落回表格内或改写笔记。
 */
export function resolveCrossTable(
  doc: Text,
  deco: DecorationSet,
  head: number,
  dir: -1 | 1,
  movedHead?: number | null,
  folded?: DecorationSet | null,
): CrossTableResult {
  const curLine = doc.lineAt(head);
  if (movedHead != null && movedHead !== head && movedHead >= curLine.from && movedHead <= curLine.to) {
    return { kind: "pass" };
  }
  const adjPos = dir < 0 ? curLine.from - 1 : curLine.to + 1;
  if (adjPos < 0 || adjPos > doc.length || inFoldedRange(folded, adjPos)) {
    return { kind: "pass" };
  }
  let hit = blockAtPos(deco, adjPos);
  if (!hit && movedHead != null) {
    const movedToward = dir < 0 ? movedHead < curLine.from : movedHead > curLine.to;
    if (movedToward && !inFoldedRange(folded, movedHead)) {
      hit = blockAtPos(deco, movedHead);
    }
  }
  if (!hit) return { kind: "pass" };
  for (let i = 0; i < MAX_CONTIGUOUS_BLOCKS; i++) {
    const nextProbe = dir < 0 ? hit.from - 1 : hit.to + 1;
    if (nextProbe < 0 || nextProbe > doc.length) {
      return { kind: "stay" };
    }
    const nextHit = blockAtPos(deco, nextProbe);
    if (nextHit) {
      hit = nextHit;
      continue;
    }
    if (inFoldedRange(folded, nextProbe)) {
      return { kind: "pass" };
    }
    return {
      kind: "move",
      pos: targetPosOnLine(curLine.text, head - curLine.from, doc.lineAt(nextProbe)),
    };
  }
  return { kind: "stay" };
}

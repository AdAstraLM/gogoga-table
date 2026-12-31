/** 按内容在笔记里找回一张表，写回文件时用 */

import type { TFile, Vault } from "obsidian";
import { blockTable, findTables, type TableBlock, writeBlock } from "../core/find";
import type { Table } from "../core/table";
import { sameTable } from "../editor/editor";

/** 笔记里和 base 内容一样的表格，按离 near 行的远近排。给了 quote 就只找同样几层引用里的 */
export function locateTable(lines: string[], base: Table, near: number, quote?: number): { from: number; to: number; block: TableBlock }[] {
  return findTables(lines, { quotes: true })
    .filter((b) => {
      if (quote !== undefined && b.quote !== quote) return false;
      const t = blockTable(lines, b);
      return t && sameTable(t, base);
    })
    .map((b) => ({ from: b.start, to: b.stop, block: b, dist: Math.abs(b.start - near) }))
    .sort((a, b) => a.dist - b.dist);
}

/** 把文件里的 prev 换成 next。刚关掉的笔记可能还没存完盘，找不到就等一会儿再试；一直找不到返回 false，文件不动 */
export async function writeTableFile(vault: Vault, file: TFile, next: Table, prev: Table, near: number): Promise<boolean> {
  for (let i = 0; i < 6; i++) {
    if (i) await new Promise((r) => window.setTimeout(r, 400));
    let ok = false;
    try {
      await vault.process(file, (data) => {
        const all = data.split("\n");
        const at = locateTable(all, prev, near)[0];
        if (!at) return data;
        all.splice(at.from, at.to - at.from, ...writeBlock(next, at.block));
        ok = true;
        return all.join("\n");
      });
    } catch {
      return false;
    }
    if (ok) return true;
  }
  return false;
}

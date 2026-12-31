/** 2026-12-31 审查 12-18 之后的版本发现的问题：整格加粗越按越多、无边线表格断开、公式引用的列名没跟着走 */
import assert from "node:assert/strict";
import test from "node:test";
import { hasOuterMark, toggleOuterMark } from "../../src/core/coltype";
import { findTables, blockTable, writeBlock } from "../../src/core/find";
import { renameAllInFormula } from "../../src/core/formula";
import { deleteCol, deleteRow, duplicateCol, editCell, insertCol, insertCols, moveCol, normalize, subTable } from "../../src/core/ops";
import { parseMetaLine, parseTable, type Table } from "../../src/core/table";

test("整格加粗：格子里已经有几处加粗，连按三次还是一加一去", () => {
  const press = (v: string, m: string) => toggleOuterMark(v, m, !hasOuterMark(v, m));
  for (const [m, src, on, off] of [
    ["**", "**A** 和 **B**", "**A 和 B**", "A 和 B"],
    ["~~", "~~A~~ 和 ~~B~~", "~~A 和 B~~", "A 和 B"],
    ["==", "==A== 和 ==B==", "==A 和 B==", "A 和 B"],
    ["*", "*A* 和 *B*", "*A 和 B*", "A 和 B"],
    ["`", "`A` 和 `B`", "`A 和 B`", "A 和 B"],
    ["*", "**A** 和 **B**", "***A** 和 **B***", "**A** 和 **B**"],
    ["**", "*A* 和 *B*", "***A* 和 *B***", "*A* 和 *B*"],
    ["**", "`a**b` 和 **B**", "`a**b` 和 **B**", ""],
    ["==", "[[a==b==c|x]] 和 ==B==", "[[a==b==c|x]] 和 ==B==", ""],
  ]) {
    const one = press(src, m);
    assert.equal(one, on, `${m} ${src}`);
    if (!off) continue;
    assert.equal(press(one, m), off);
    assert.equal(press(press(one, m), m), press(off, m));
  }
});

test("随机文字：开了就认得出，认不出就一个字不动；再开一次不变", () => {
  let seed = 7;
  const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n;
  const bits = ["**", "*", "==", "~~", "`", "A", "字", " ", "\\*", "_", "__", "[[n]]", "\n"];
  for (let i = 0; i < 20000; i++) {
    const v = Array.from({ length: 1 + rnd(8) }, () => bits[rnd(bits.length)]).join("");
    for (const m of ["**", "*", "==", "~~"]) {
      const on = toggleOuterMark(v, m, true);
      if (on !== v) assert.ok(hasOuterMark(on, m), JSON.stringify([v, m, on]));
      assert.equal(toggleOuterMark(on, m, true), on, JSON.stringify([v, m]));
    }
  }
});

test("两侧不写竖线的表格：清空首格、加列、删到一列、首格写列表记号，读回来还是整张表", () => {
  const src = ["正文", "", "姓名 | 分数 | 备注", "--- | --- | ---", "张三 | 90 | 好", "李四 | 80 | 差", "", "后"];
  const go = (f: (t: Table) => Table) => {
    const b = findTables(src)[0];
    const next = normalize(f(blockTable(src, b)!));
    const lines = [...src.slice(0, b.start), ...writeBlock(next, b), ...src.slice(b.stop)];
    const b2 = findTables(lines)[0];
    assert.ok(b2, lines.join("\n"));
    assert.deepEqual(blockTable(lines, b2)!.cells, next.cells);
    return lines;
  };
  assert.deepEqual(go((t) => editCell(t, 1, 0, "")).slice(2, 6), ["姓名 | 分数 | 备注", "--- | --- | ---", "|  | 90 | 好 |", "李四 | 80 | 差"]);
  go((t) => editCell(t, 0, 0, ""));
  go((t) => editCell(t, 0, 2, ""));
  go((t) => insertCol(t, 0));
  go((t) => insertCol(t, 3));
  go((t) => deleteCol(deleteCol(t, 2), 1));
  for (const x of ["- 项", "1. 项", "> 引", "# 题", "<b>x</b>", "* 项"]) go((t) => editCell(t, 1, 0, x));
  assert.equal(go((t) => editCell(t, 1, 0, "王五"))[4], "王五 | 90 | 好", "平常的行照旧不写竖线");
});

const P = (lines: string[], meta: object) => parseTable(lines, parseMetaLine(`<!-- gogoga-table: ${JSON.stringify(meta)} -->`))!;
const col = (t: Table, c: number) => t.cells.map((r) => r[c]);

test("没有表头：插、删、挪、复制列以后，公式还引用原来那几列", () => {
  const t = P(["| 甲 | 5 | 2 | 10 |", "| --- | --- | --- | --- |", "| 乙 | 4 | 3 | 12 |"], { head: 0, fx: [null, null, null, "{B}*{C}"], fxd: [null, null, null, 0] });
  const ok = (n: Table, c: number, fx: string) => {
    const x = normalize(n);
    assert.equal(x.meta.fx?.[c], fx);
    assert.deepEqual(col(x, c), ["10", "12"]);
  };
  ok(insertCol(t, 0), 4, "{C}*{D}");
  ok(insertCols(t, 2, 2), 5, "{B}*{E}");
  ok(deleteCol(t, 0), 2, "{A}*{B}");
  ok(moveCol(t, 0, 2), 3, "{A}*{B}");
  ok(moveCol(t, 3, 0), 0, "{C}*{D}");
  ok(duplicateCol(t, 1), 4, "{B}*{D}");
  ok(duplicateCol(t, 3), 4, "{B}*{C}");
  ok(subTable(t, { r1: 0, c1: 1, r2: 1, c2: 3 }), 2, "{A}*{B}");
  // 引用的列删了：去掉公式，算好的数留着（留着 {B} 会算到后面那列上）
  const gone = normalize(deleteCol(t, 1));
  assert.equal(gone.meta.fx, undefined);
  assert.equal(gone.meta.fxd, undefined);
  assert.deepEqual(col(gone, 2), ["10", "12"]);
});

test("有表头：插删挪列不改公式", () => {
  const t = P(["| 单价 | 数量 | 金额 |", "| --- | --- | --- |", "| 5 | 2 | 10 |"], { fx: [null, null, "{单价}*{数量}"] });
  assert.equal(insertCol(t, 0).meta.fx?.[3], "{单价}*{数量}");
  assert.equal(moveCol(t, 0, 1).meta.fx?.[2], "{单价}*{数量}");
});

test("删掉表头行：公式跟到新的列名；新列名是空的或重名就去掉公式、数留着", () => {
  const src = ["| Price | Qty | Amt |", "| --- | --- | --- |", "| 单价 | 数量 | 金额 |", "| 5 | 2 | 10 |", "| 3 | 4 | 12 |"];
  const one = normalize(deleteRow(P(src, { fx: [null, null, "{Price}*{Qty}"] }), 0));
  assert.equal(one.meta.fx?.[2], "{单价}*{数量}");
  assert.deepEqual(col(one, 2), ["金额", "10", "12"]);
  const two = normalize(deleteRow(P(src, { head: 2, fx: [null, null, "{单价}*{数量}"] }), 1));
  assert.equal(two.meta.fx?.[2], "{Price}*{Qty}");
  assert.deepEqual(col(two, 2), ["Amt", "10", "12"]);
  const dup = normalize(deleteRow(P(["| p | q | s |", "| --- | --- | --- |", "| 2 | 2 | 4 |", "| 3 | 4 | 12 |"], { fx: [null, null, "{p}*{q}"] }), 0));
  assert.equal(dup.meta.fx, undefined);
  assert.deepEqual(col(dup, 2), ["4", "12"]);
});

test("几个列名同时换：换出来的新名不会再被换一次", () => {
  assert.equal(renameAllInFormula("{A}+{B}*{ C }", new Map([["A", "B"], ["B", "C"]])), "{B}+{C}*{ C }");
});

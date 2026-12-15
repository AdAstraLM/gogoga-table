/**
 * 没有表头（注释里 "head":0）：Markdown 的第一行也当普通的行。
 * 读写、插删挪复制第一行、排序合计填充算上第一行、折叠不可用、公式按列号引用、截取一块
 */
import assert from "node:assert/strict";
import test from "node:test";
import { findTables } from "../../src/core/find";
import {
  calcColumn,
  canSetHead,
  columnNames,
  deleteRow,
  duplicateRow,
  fillRange,
  formulaError,
  headRows,
  insertRow,
  moveRow,
  setFolded,
  setFormula,
  setTableLook,
  sortRows,
  subTable,
} from "../../src/core/ops";
import { parseMetaLine, parseRange, parseTable, serializeBlock, type Table } from "../../src/core/table";

const SRC = `| 清辅音 | /p/ | /t/ | /k/ |
| --- | --- | --- | --- |
| 浊辅音 | /b/ | /d/ | /g/ |
<!-- gogoga-table: {"head":0} -->`;
const load = (md = SRC): Table => {
  const lines = md.split("\n");
  const b = findTables(lines)[0];
  return parseTable(lines.slice(b.start, b.end), b.meta)!;
};
const md = (t: Table) => serializeBlock(t, []).join("\n");
const NUM = `| 3 | 30 |
| --- | --- |
| 1 | 10 |
| 2 | 20 |
<!-- gogoga-table: {"head":0} -->`;

test("读写：head 认 0，写回原样带着；1 还是不写", () => {
  const t = load();
  assert.equal(headRows(t), 0);
  assert.ok(md(t).includes('"head":0'));
  assert.equal(parseMetaLine('<!-- gogoga-table: {"head":0} -->')?.head, 0);
  assert.equal(parseMetaLine('<!-- gogoga-table: {"head":-1} -->')?.head, undefined);
  const one = setTableLook(t, { head: 1 });
  assert.equal(headRows(one), 1);
  assert.equal(one.meta.head, undefined);
  assert.equal(setTableLook(one, { head: 0 }).meta.head, 0);
});

test("什么时候都能设成没有表头，有合并也行", () => {
  const t = load("| A | B |\n| --- | --- |\n| a | b |\n<!-- gogoga-table: {\"merge\":[\"A1:A2\"]} -->");
  assert.equal(canSetHead(t, 0), true);
  assert.equal(headRows(setTableLook(t, { head: 0 })), 0);
  assert.equal(canSetHead(t, -1), false);
});

test("第一行前面能插行；新插的那行写成 Markdown 的表头行", () => {
  const n = insertRow(load(), 0);
  assert.deepEqual(n.cells.map((r) => r[0]), ["", "清辅音", "浊辅音"]);
  assert.equal(headRows(n), 0);
  assert.ok(md(n).startsWith("|  |"));
});

test("第一行能删（下一行顶上去），至少留一行；删的时候合并、底色跟着挪", () => {
  const t = load("| a | b |\n| --- | --- |\n| c | d |\n| e | f |\n<!-- gogoga-table: {\"head\":0,\"bg\":{\"A2\":\"red\"}} -->");
  const n = deleteRow(t, 0);
  assert.deepEqual(n.cells.map((r) => r[0]), ["c", "e"]);
  assert.deepEqual(n.meta.bg, { A1: "red" });
  assert.equal(headRows(n), 0);
  const one = deleteRow(deleteRow(n, 0), 0);
  assert.equal(one.cells.length, 1, "只剩一行时不删");
});

test("第一行能挪、能复制", () => {
  const t = load();
  assert.deepEqual(moveRow(t, 0, 1).cells.map((r) => r[0]), ["浊辅音", "清辅音"]);
  assert.deepEqual(moveRow(t, 1, 0).cells.map((r) => r[0]), ["浊辅音", "清辅音"]);
  assert.deepEqual(duplicateRow(t, 0).cells.map((r) => r[0]), ["清辅音", "清辅音", "浊辅音"]);
});

test("排序、合计、往上填都算上第一行", () => {
  const t = load(NUM);
  assert.deepEqual(sortRows(t, 0, false).cells.map((r) => r[0]), ["1", "2", "3"]);
  // calcColumn 把最后一行当合计行：数据是 3、1、2（第一行也算）
  assert.equal(calcColumn({ ...t, cells: [...t.cells, ["", ""]] }, 0, "sum"), "6");
  const up = fillRange(t, { r1: 1, c1: 0, r2: 1, c2: 0 }, "up", 1, true);
  assert.equal(up.table.cells[0][0], "1");
});

test("没有表头时不能折叠；设成没有表头时折叠去掉", () => {
  const t = load();
  assert.equal(setFolded(t, true), t);
  const folded = setFolded(setTableLook(t, { head: 1 }), true);
  assert.equal(folded.meta.fold, 1);
  assert.equal(setTableLook(folded, { head: 0 }).meta.fold, undefined);
});

test("公式按列号引用；切换表头时公式里的列名跟着换", () => {
  const t = load("| 单价 | 数量 | 金额 |\n| --- | --- | --- |\n| 2 | 3 |  |\n<!-- gogoga-table: {} -->");
  const fx = setFormula(t, 2, "{单价}*{数量}");
  assert.equal(formulaError(fx, 2), null);
  const none = setTableLook(fx, { head: 0 });
  assert.deepEqual(columnNames(none), ["A", "B", "C"]);
  assert.equal(none.meta.fx?.[2], "{A}*{B}");
  assert.equal(formulaError(none, 2), null);
  const back = setTableLook(none, { head: 1 });
  assert.equal(back.meta.fx?.[2], "{单价}*{数量}");
});

test("截一块出来还是没有表头", () => {
  const n = subTable(load(), parseRange("B1:C2")!);
  assert.equal(headRows(n), 0);
  assert.equal(n.meta.head, 0);
  assert.deepEqual(n.cells, [["/p/", "/t/"], ["/b/", "/d/"]]);
});

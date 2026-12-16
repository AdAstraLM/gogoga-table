/**
 * 隐藏列（注释 hide，每列 1 / null）：读写、坏值丢掉、至少留一列、插删挪列时跟着走、截取一片时跟着平移
 */
import assert from "node:assert/strict";
import test from "node:test";
import { findTables } from "../../src/core/find";
import { deleteCol, hiddenCols, insertCol, isHiddenCol, moveCol, setHidden, subTable, visibleCols } from "../../src/core/ops";
import { parseMetaLine, parseTable, serializeBlock, type Table } from "../../src/core/table";

const SRC = `| 名称 | A | B | C |
| --- | --- | --- | --- |
| 一 | 1 | 10 | x |
| 二 | 2 | 20 | y |`;
const load = (md = SRC): Table => {
  const lines = md.split("\n");
  const b = findTables(lines)[0];
  return parseTable(lines.slice(b.start, b.end), b.meta)!;
};
const out = (t: Table) => serializeBlock(t, []).join("\n");

test("读：hide 只认 1，坏的丢掉；全是空的不留", () => {
  assert.deepEqual(parseMetaLine('<!-- gogoga-table: {"hide":[null,1,2,true,"1"]} -->')?.hide, [null, 1, null, null, null]);
  assert.equal(parseMetaLine('<!-- gogoga-table: {"hide":[0,null]} -->')?.hide, undefined);
  assert.equal(parseMetaLine('<!-- gogoga-table: {"hide":"B"} -->')?.hide, undefined);
});

test("藏一列：写进注释，格子和内容不动；再显示就去掉键", () => {
  const t = load();
  const h = setHidden(t, [1], true);
  assert.deepEqual(hiddenCols(h), [1]);
  assert.deepEqual(visibleCols(h), [0, 2, 3]);
  assert.ok(isHiddenCol(h, 1) && !isHiddenCol(h, 0));
  const md = out(h);
  assert.ok(md.includes('"hide":[null,1]'), md);
  assert.ok(md.startsWith("| 名称 | A | B | C |"));
  const back = load(md);
  assert.deepEqual(hiddenCols(back), [1]);
  assert.deepEqual(back.cells, t.cells);
  const shown = setHidden(back, [1], false);
  assert.equal(shown.meta.hide, undefined);
  assert.ok(!out(shown).includes("gogoga-table"));
});

test("至少留一列：全藏的不改；注释里手写成全藏当没藏", () => {
  const t = setHidden(load(), [0, 1, 2], true);
  assert.deepEqual(hiddenCols(t), [0, 1, 2]);
  assert.equal(setHidden(t, [3], true), t);
  assert.equal(setHidden(load(), [0, 1, 2, 3], true).meta.hide, undefined);
  const bad = load(`${SRC}\n<!-- gogoga-table: {"hide":[1,1,1,1]} -->`);
  assert.deepEqual(hiddenCols(bad), []);
  assert.deepEqual(visibleCols(bad), [0, 1, 2, 3]);
});

test("插、删、挪列时跟着那一列走", () => {
  const t = setHidden(load(), [2], true);
  assert.deepEqual(hiddenCols(insertCol(t, 0)), [3]);
  assert.deepEqual(hiddenCols(insertCol(t, 3)), [2]);
  assert.deepEqual(hiddenCols(deleteCol(t, 0)), [1]);
  assert.deepEqual(hiddenCols(deleteCol(t, 2)), []);
  assert.deepEqual(hiddenCols(moveCol(t, 2, 0)), [0]);
});

test("截取一片（复制）时跟着平移", () => {
  const t = setHidden(load(), [2], true);
  const s = subTable(t, { r1: 0, c1: 1, r2: 2, c2: 3 });
  assert.deepEqual(hiddenCols(s), [1]);
});

test("表格里搜索：隐藏的列不参与", async () => {
  const { filterRows } = await import("../../src/core/rowfilter");
  const t = setHidden(load(), [3], true);
  assert.deepEqual([...(filterRows(t, "x") ?? [])], [0]);
  assert.deepEqual([...(filterRows(load(), "x") ?? [])].sort(), [0, 1]);
});

test("复制看到的：去掉隐藏的列；左上角藏着的合并格内容挪到看得见的那列", async () => {
  const { withoutHiddenCols, merges } = await import("../../src/core/ops");
  const t = setHidden(load(`${SRC}\n<!-- gogoga-table: {"merge":["B2:C2"]} -->`), [1], true);
  const v = withoutHiddenCols(t);
  assert.deepEqual(v.cells[0], ["名称", "B", "C"]);
  assert.deepEqual(v.cells[1], ["一", "1\n10", "x"]);
  assert.equal(v.meta.hide, undefined);
  assert.deepEqual(merges(v), []);
  const plain = load();
  assert.equal(withoutHiddenCols(plain), plain);
});

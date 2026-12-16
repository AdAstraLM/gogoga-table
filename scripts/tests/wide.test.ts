/**
 * 「这张表想左右滑动」标记（注释里的 wide）：拖列宽把表格拉得比正文宽时写上，「列宽按比例缩放」不缩它；
 * 读注释只认 1；去掉所有列宽（自动列宽）时一起去掉
 */
import assert from "node:assert/strict";
import test from "node:test";
import { autoWidthAll, deleteCol, insertCol, setColLock, setFit, setWide, setWidth, setWidths } from "../../src/core/ops";
import { parseMetaLine, parseTable, serializeTable } from "../../src/core/table";

const SRC = ["| a | b |", "| --- | --- |", "| 1 | 2 |"];
const parse = (meta?: string) => parseTable(SRC, meta ? parseMetaLine(meta) : null)!;
const metaOf = (lines: string[]) => lines.find((l) => l.startsWith("<!-- gogoga-table")) ?? "";

test("设上、去掉：写进注释 wide:1，去掉就不写", () => {
  const t = setWide(setWidth(parse(), 0, 900), true);
  assert.equal(t.meta.wide, 1);
  assert.match(metaOf(serializeTable(t)), /"wide":1/);
  assert.doesNotMatch(metaOf(serializeTable(setWide(t, false))), /wide/);
  assert.equal(setWide(t, true), t);
});

test("读注释：只认 1，别的值丢掉", () => {
  assert.equal(parse('<!-- gogoga-table: {"w":[900],"wide":1} -->').meta.wide, 1);
  assert.equal(parse('<!-- gogoga-table: {"w":[900],"wide":true} -->').meta.wide, undefined);
  assert.equal(parse('<!-- gogoga-table: {"w":[900],"wide":2} -->').meta.wide, undefined);
});

test("自动列宽（去掉所有列宽）：标记一起去掉", () => {
  const t = autoWidthAll(setWide(setWidth(parse(), 0, 900), true));
  assert.equal(t.meta.wide, undefined);
  assert.equal(metaOf(serializeTable(t)), "");
});

// ---------- 撑满（fit:1，#10）：w 只当比例，按正文宽度铺满 ----------

test("撑满：写进注释 fit:1，打开时去掉 wide；关掉就不写", () => {
  const t = setFit(setWide(setWidth(parse(), 0, 900), true), true);
  assert.equal(t.meta.fit, 1);
  assert.equal(t.meta.wide, undefined);
  assert.match(metaOf(serializeTable(t)), /"fit":1/);
  assert.doesNotMatch(metaOf(serializeTable(setFit(t, false))), /fit/);
  assert.equal(setFit(t, true), t);
});

test("撑满：读注释只认 1，别的值丢掉", () => {
  assert.equal(parse('<!-- gogoga-table: {"w":[300,200],"fit":1} -->').meta.fit, 1);
  for (const bad of ["true", "2", '"1"', "0", "null"]) assert.equal(parse(`<!-- gogoga-table: {"w":[300,200],"fit":${bad}} -->`).meta.fit, undefined, bad);
});

test("撑满：自动列宽、锁定列宽都去掉它；解锁不加回来", () => {
  const t = setFit(setWidths(parse(), [300, 200]), true);
  assert.equal(autoWidthAll(t).meta.fit, undefined);
  assert.equal(autoWidthAll(setFit(parse(), true)).meta.fit, undefined);
  const locked = setColLock(t, true);
  assert.equal(locked.meta.fit, undefined);
  assert.equal(locked.meta.lock, 1);
  assert.equal(setColLock(locked, false).meta.fit, undefined);
});

test("撑满：插入、删除列时标记留着，列宽跟着列走", () => {
  const t = setFit(setWidths(parse(), [300, 200]), true);
  const n = insertCol(t, 1);
  assert.equal(n.meta.fit, 1);
  assert.deepEqual(n.meta.w, [300, null, 200]);
  assert.equal(deleteCol(t, 0).meta.fit, 1);
});

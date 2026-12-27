/**
 * 多行表头（注释里的 head）和冻结标题列（freeze）：读写、插删行跟着加减、排序合计不算表头、
 * 合并不跨表头分界线；冻结只跟着标题列走
 */
import assert from "node:assert/strict";
import test from "node:test";
import { cardLabels, cardLayout, cardRows } from "../../src/core/cards";
import { findTables } from "../../src/core/find";
import {
  calcColumn,
  canSetHead,
  canSortRows,
  columnNames,
  deleteRow,
  fillRange,
  headRows,
  insertRow,
  mergeCells,
  moveRow,
  setFolded,
  setFormula,
  setTableLook,
  sortRows,
  subTable,
} from "../../src/core/ops";
import { filterRows } from "../../src/core/rowfilter";
import { parseMetaLine, parseRange, parseTable, serializeBlock, type Table } from "../../src/core/table";

const SRC = `| 产品 | 第一季度 | 第一季度 |
| --- | --- | --- |
| 产品 | 1月 | 2月 |
| 乙 | 3 | 20 |
| 甲 | 1 | 10 |
<!-- gogoga-table: {"head":2,"merge":["B1:C1"]} -->`;
const load = (md = SRC): Table => {
  const lines = md.split("\n");
  const b = findTables(lines)[0];
  return parseTable(lines.slice(b.start, b.end), b.meta)!;
};
const R = (s: string) => parseRange(s)!;

test("读写：head 认 0 和 ≥ 2 的整数，别的值丢掉；写回原样带着", () => {
  const t = load();
  assert.equal(headRows(t), 2);
  assert.ok(serializeBlock(t, []).join("\n").includes('"head":2'));
  for (const h of [2, 3, 4, 5, 6, 8]) {
    assert.equal(parseMetaLine(`<!-- gogoga-table: {"head":${h}} -->`)?.head, h);
  }
  for (const bad of ['{"head":1}', '{"head":-1}', '{"head":1.5}', '{"head":"2"}', '{"head":true}']) {
    assert.equal(parseMetaLine(`<!-- gogoga-table: ${bad} -->`)?.head, undefined, bad);
  }
  assert.equal(parseMetaLine('<!-- gogoga-table: {"head":3,"freeze":1} -->')?.head, 3);
  assert.equal(parseMetaLine('<!-- gogoga-table: {"freeze":true} -->')?.freeze, undefined);
});

test("表头行数至少留一行数据", () => {
  const t = load("| A |\n| --- |\n| a |\n<!-- gogoga-table: {\"head\":3} -->");
  assert.equal(headRows(t), 1);
  assert.equal(canSetHead(load(), 3), true);
  assert.equal(canSetHead(load(), 4), false);
  const big = load(
    [
      "| A | B |",
      "| --- | --- |",
      "| h2 | b2 |",
      "| h3 | b3 |",
      "| h4 | b4 |",
      "| h5 | b5 |",
      "| h6 | b6 |",
      "| d1 | 1 |",
    ].join("\n"),
  );
  assert.equal(canSetHead(big, 4), true);
  assert.equal(canSetHead(big, 5), true);
  assert.equal(canSetHead(big, 6), true);
  assert.equal(canSetHead(big, 7), false);
  assert.equal(headRows(setTableLook(big, { head: 6 })), 6);
  assert.equal(setTableLook(big, { head: 7 }), big);
  // 写回超过数据行留余量时，headRows 仍至少留一行数据
  const short = load("| A | B |\n| --- | --- |\n| h2 | b2 |\n| d1 | 1 |\n<!-- gogoga-table: {\"head\":6} -->");
  assert.equal(headRows(short), 2);
});

test("在表头区里插行、删行：表头跟着加减；在正文里不变", () => {
  const t = load();
  assert.equal(headRows(insertRow(t, 1)), 3);
  assert.equal(headRows(insertRow(t, 2)), 2);
  assert.equal(headRows(insertRow(t, 4)), 2);
  assert.equal(headRows(deleteRow(t, 1)), 1);
  assert.equal(deleteRow(t, 1).meta.head, undefined);
  assert.equal(headRows(deleteRow(t, 3)), 2);
});

test("正文只剩一行时删不掉；多行表头里第一行能删（表头少一行，#17）", () => {
  const t = deleteRow(load(), 3);
  assert.equal(deleteRow(t, 2), t);
  assert.equal(headRows(deleteRow(t, 0)), headRows(t) - 1);
});

test("移动行只在正文里：表头的行不动，正文的行也挪不进表头", () => {
  const t = load();
  assert.equal(moveRow(t, 1, 3), t);
  const moved = moveRow(t, 3, 0);
  assert.equal(moved.cells[2][0], "甲");
  assert.equal(moved.cells[1][1], "1月");
});

test("排序、合计都不算表头的行", () => {
  const t = load();
  assert.ok(canSortRows(t), "表头里的合并不妨碍排序");
  const s = sortRows(t, 0, false);
  assert.deepEqual(s.cells.map((r) => r[0]), ["产品", "产品", "甲", "乙"]);
  // calcColumn 算的是合计行上面的数据行（最后一行是合计行）：这里只有「乙」那一行，表头的「2月」不算
  assert.equal(calcColumn(t, 2, "sum"), "20");
  assert.equal(calcColumn(t, 1, "count"), "1");
});

test("合并不跨表头和正文的分界线；设表头行数时有跨线的合并就不让设", () => {
  const t = load();
  assert.equal(mergeCells(t, R("A2:A3")), t);
  assert.notEqual(mergeCells(t, R("A1:A2")), t);
  const one = setTableLook(t, { head: 1 });
  const m = mergeCells(one, R("A2:A3"));
  assert.equal(canSetHead(m, 2), false);
  assert.equal(setTableLook(m, { head: 2 }), m);
});

test("往上填充不填进表头", () => {
  const t = load();
  const { filled } = fillRange(t, { r1: 3, c1: 1, r2: 3, c2: 1 }, "up", 5);
  assert.equal(filled.r1, 2);
});

test("冻结是标题列的选项：标题列开着才能冻结，关掉标题列冻结也去掉", () => {
  const t = load();
  assert.equal(setTableLook(t, { freeze: true }).meta.freeze, undefined);
  const on = setTableLook(setTableLook(t, { headerCol: true }), { freeze: true });
  assert.equal(on.meta.freeze, 1);
  assert.equal(setTableLook(on, { headerCol: false }).meta.freeze, undefined);
  assert.equal(setTableLook(on, { freeze: false }).meta.freeze, undefined);
});

const SRC4 = `| 地区 | 上半年 | 上半年 | 下半年 |
| --- | --- | --- | --- |
| 地区 | Q1 | Q1 | Q2 |
| 地区 | 1月 | 2月 | 7月 |
| 地区 | 单价 | 数量 | 金额 |
| 乙 | 2 | 20 | 40 |
| 甲 | 3 | 10 | 30 |
<!-- gogoga-table: {"head":4,"merge":["A1:A4","B1:C1"]} -->`;

test("4 行表头：读写、插删行、5→6 行合并跟着涨并可 round-trip 读回", () => {
  const t4 = load(SRC4);
  assert.equal(headRows(t4), 4);
  assert.ok(serializeBlock(t4, []).join("\n").includes('"head":4'));

  // 在 4 行表头内插行 -> 5 行；再插行 -> 6 行，合并 A1:A4 -> A1:A5 -> A1:A6，重新解析不退回 1
  const t5 = insertRow(t4, 2);
  assert.equal(headRows(t5), 5);
  assert.equal(t5.meta.head, 5);
  assert.ok(t5.meta.merge?.includes("A1:A5"), JSON.stringify(t5.meta.merge));
  const t6 = insertRow(t5, 1);
  assert.equal(headRows(t6), 6);
  assert.equal(t6.meta.head, 6);
  assert.ok(t6.meta.merge?.includes("A1:A6"), JSON.stringify(t6.meta.merge));
  const round = load(serializeBlock(t6, []).join("\n"));
  assert.equal(round.meta.head, 6);
  assert.equal(headRows(round), 6);
  assert.ok(round.meta.merge?.includes("A1:A6"), JSON.stringify(round.meta.merge));

  // 在表头内删行：head 跟着减
  const back5 = deleteRow(round, 1);
  assert.equal(headRows(back5), 5);
  assert.equal(back5.meta.head, 5);
  const back4 = deleteRow(back5, 2);
  assert.equal(headRows(back4), 4);
  assert.equal(back4.meta.head, 4);

  // 在正文里插删行：head 不变
  assert.equal(headRows(insertRow(t4, 5)), 4);
  assert.equal(headRows(deleteRow(t4, 5)), 4);
});

test("4 行和 5 行表头：合并不跨分界线、canSetHead 检查、排序合计填充折叠都跳过表头", () => {
  const t4 = load(SRC4);
  assert.equal(mergeCells(t4, R("B4:B5")), t4);
  assert.notEqual(mergeCells(t4, R("B3:B4")), t4);
  assert.equal(canSetHead(t4, 5), true);
  const plain5 = load(
    [
      "| A | B | C |",
      "| --- | --- | --- |",
      "| h2 | b2 | c2 |",
      "| h3 | b3 | c3 |",
      "| h4 | b4 | c4 |",
      "| h5 | b5 | c5 |",
      "| d1 | 1 | 2 |",
    ].join("\n"),
  );
  assert.equal(canSetHead(plain5, 4), true);
  assert.equal(canSetHead(plain5, 5), true);
  assert.equal(canSetHead(plain5, 6), false);
  const mCross4 = mergeCells(plain5, R("B4:B5"));
  assert.equal(canSetHead(mCross4, 4), false);
  assert.equal(canSetHead(mCross4, 5), true);
  const mIn4 = mergeCells(plain5, R("A1:A4"));
  assert.equal(canSetHead(mIn4, 4), true);
  assert.equal(canSetHead(mIn4, 5), true);

  // 排序跳过前 4 行
  assert.ok(canSortRows(t4));
  const sorted = sortRows(t4, 0, false);
  assert.deepEqual(sorted.cells.map((r) => r[0]), ["地区", "地区", "地区", "地区", "甲", "乙"]);
  // 合计（最后一行算合计行，只算第 5 行「乙」，表头 4 行不算）
  assert.equal(calcColumn(t4, 2, "sum"), "20");
  assert.equal(calcColumn(t4, 1, "count"), "1");
  // 往上填充不进表头
  const { filled } = fillRange(t4, { r1: 5, c1: 1, r2: 5, c2: 1 }, "up", 5);
  assert.equal(filled.r1, 4);
  // 折叠：有数据行能折；行数不够时 headRows 钳到留 1 行数据所以仍可折；只有 1 行时不可折
  assert.equal(setFolded(t4, true).meta.fold, 1);
  const clamped = load("| A |\n| --- |\n| h2 |\n| h3 |\n| h4 |\n<!-- gogoga-table: {\"head\":4} -->");
  assert.equal(headRows(clamped), 3);
  assert.equal(setFolded(clamped, true).meta.fold, 1);
  const oneRow = load("| A |\n| --- |\n<!-- gogoga-table: {\"head\":4} -->");
  assert.equal(headRows(oneRow), 1);
  assert.equal(setFolded(oneRow, true), oneRow);
});

test("4 行表头：筛选、卡片、公式（含 4 ↔ 0 列名切换）和 subTable 截取", () => {
  const t4 = load(SRC4);
  // 筛选始终保留 4 行表头
  const shown = filterRows(t4, "甲")!;
  assert.deepEqual([...shown].sort(), [0, 1, 2, 3, 5]);
  const none = filterRows(t4, "不存在")!;
  assert.deepEqual([...none].sort(), [0, 1, 2, 3]);

  // 卡片：列名取第 4 行（合并列向上回溯到左上角），数据行从第 5 行开始
  assert.deepEqual(cardLabels(t4), ["地区", "单价", "数量", "金额"]);
  assert.deepEqual(cardRows(t4), [4, 5]);
  assert.deepEqual(cardLayout(t4).rows, [4, 5]);

  // 公式：列名取第 4 行，切换 head:4 <-> head:0 自动换引用
  assert.deepEqual(columnNames(t4), ["地区", "单价", "数量", "金额"]);
  const fx = setFormula(t4, 3, "{单价}*{数量}");
  assert.equal(fx.cells[4][3], "40");
  assert.equal(fx.cells[5][3], "30");
  const h0 = setTableLook(fx, { head: 0 });
  assert.equal(h0.meta.fx?.[3], "{B}*{C}");
  const back4 = setTableLook(h0, { head: 4 });
  assert.equal(back4.meta.head, 4);
  assert.equal(back4.meta.fx?.[3], "{单价}*{数量}");

  // subTable：包含完整表头和正文时保留 head:4
  const full = subTable(t4, { r1: 0, c1: 0, r2: 5, c2: 2 });
  assert.equal(full.meta.head, 4);
  assert.equal(headRows(full), 4);
  // subTable：只截取前 3 行（rows 0..2），子表只有 3 行，head 收到 subRows - 1 = 2，并移除跨新边界的 A1:A3 合并
  const top3 = subTable(t4, { r1: 0, c1: 0, r2: 2, c2: 2 });
  assert.equal(top3.meta.head, 2);
  assert.equal(headRows(top3), 2);
  assert.deepEqual(top3.meta.merge, ["B1:C1"]);
});

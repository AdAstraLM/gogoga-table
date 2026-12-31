/** 编辑一格时同一张表在别处改了：只把这一格合并到最新的表上，别处的改动留着；找不准就不写 */
import assert from "node:assert/strict";
import test from "node:test";
import { mergeEdit, relocate } from "../../src/core/merge-edit";
import { parseMetaLine, parseTable, serializeTable, type Table } from "../../src/core/table";
import { TableEditor } from "../../src/editor/editor";

const P = (...lines: string[]): Table => {
  const m = parseMetaLine(lines[lines.length - 1]);
  return parseTable(m ? lines.slice(0, -1) : lines, m)!;
};
const H = ["| a | b |", "| --- | --- |"];
const base = P(...H, "| 1 | 2 |", "| 3 | 4 |", "| 5 | 6 |");

test("别处改了别的格子、加了行：两边的改动都在", () => {
  const m = mergeEdit(base, P(...H, "| 新 | 行 |", "| 1 | 2 |", "| 3 | 外部 |", "| 5 | 6 |"), { r: 1, c: 0 }, "本地")!;
  assert.deepEqual(m.pos, { r: 2, c: 0 });
  assert.deepEqual(m.table.cells.slice(1), [["新", "行"], ["本地", "2"], ["3", "外部"], ["5", "6"]]);
  assert.equal(m.both, false);
});

test("同一行的别的格子被改了：按顺序认出这一行", () => {
  const m = mergeEdit(base, P(...H, "| 1 | 2 |", "| 3 | 外部 |", "| 5 | 6 |"), { r: 2, c: 0 }, "本地")!;
  assert.deepEqual(m.table.cells[2], ["本地", "外部"]);
});

test("别处插了列、挪了列：跟着表头走", () => {
  const ins = mergeEdit(base, P("| 新 | a | b |", "| --- | --- | --- |", "|  | 1 | 2 |", "|  | 3 | 4 |", "|  | 5 | 6 |"), { r: 2, c: 1 }, "本地")!;
  assert.deepEqual(ins.table.cells[2], ["", "3", "本地"]);
  const mv = mergeEdit(base, P("| b | a |", "| --- | --- |", "| 2 | 1 |", "| 4 | 3 |", "| 6 | 5 |"), { r: 2, c: 1 }, "本地")!;
  assert.deepEqual(mv.table.cells[2], ["本地", "3"]);
});

test("这一格自己也被改了：两份都留着；清空的一方不算", () => {
  const theirs = P(...H, "| 外部 | 2 |", "| 3 | 4 |", "| 5 | 6 |");
  const m = mergeEdit(base, theirs, { r: 1, c: 0 }, "本地")!;
  assert.equal(m.table.cells[1][0], "外部\n本地");
  assert.equal(m.both, true);
  assert.equal(mergeEdit(base, theirs, { r: 1, c: 0 }, "外部")!.table, theirs, "改成一样的：不动");
  assert.equal(mergeEdit(base, theirs, { r: 1, c: 0 }, "")!.table.cells[1][0], "外部");
  // 宿主途中自动保存过的文字又送回来：是自己写的，直接换成最后的
  assert.equal(mergeEdit(base, P(...H, "| 本 | 2 |", "| 3 | 4 |", "| 5 | 6 |"), { r: 1, c: 0 }, "本地", new Map([["本", null]]))!.table.cells[1][0], "本地");
});

test("这一行、这一列在别处删掉了，或者分不清是哪一列：不写", () => {
  assert.equal(mergeEdit(base, P(...H, "| 1 | 2 |", "| 5 | 6 |"), { r: 2, c: 0 }, "本地"), null);
  assert.equal(mergeEdit(base, P("| b |", "| --- |", "| 2 |", "| 4 |", "| 6 |"), { r: 2, c: 0 }, "本地"), null);
  const blank = P("| x |  |  |", "| --- | --- | --- |", "| 1 | 2 | 3 |");
  assert.equal(relocate(blank, P("| x |  |  |  |", "| --- | --- | --- | --- |", "| 1 |  | 2 | 3 |"), { r: 1, c: 1 }), null);
});

test("这一格在别处变成了计算列、加密列：不写", () => {
  const src = P("| a | b |", "| --- | --- |", "| 1 | 2 |");
  assert.equal(mergeEdit(src, P("| a | b |", "| --- | --- |", "| 1 | 2 |", '<!-- gogoga-table: {"fx":[null,"{a}*2"]} -->'), { r: 1, c: 1 }, "9"), null);
  assert.equal(mergeEdit(src, P("| a | b |", "| --- | --- |", "| 1 | 2 |", '<!-- gogoga-table: {"ty":[null,{"t":"enc"}]} -->'), { r: 1, c: 1 }, "9"), null);
});

/** 不画界面的编辑器：只看改动怎么交给宿主 */
function fake(table: Table, sel: { r: number; c: number }, value: string, host: Record<string, unknown>) {
  const e = Object.create(TableEditor.prototype) as Record<string, unknown> & { update(t: Table): void; commit(): void; draft(): Table | null; leaveEdit(): void };
  Object.assign(e, { table, sel, anchor: null, editing: true, typed: true, pending: null, fs: null, destroyed: false, drafts: null, input: { value, selectionEnd: value.length, reset() {} }, host });
  for (const k of ["closeSuggest", "hideFormatBar", "hideMobileBar", "restoreContent", "render", "refilter"]) e[k] = () => {};
  e.cellEl = () => null;
  e.root = { ownerDocument: { defaultView: { navigator: { clipboard: { writeText: () => Promise.resolve() } } } } };
  return e;
}

test("编辑器：保存时合并，previous 是最新那张（宿主按它在文件里找）", () => {
  let got: [Table, Table] | null = null;
  const latest = P(...H, "| 1 | 外部 |", "| 新 | 行 |", "| 3 | 4 |", "| 5 | 6 |");
  const e = fake(base, { r: 1, c: 0 }, "本地", { onChange: (n: Table, p: Table) => (got = [n, p]) });
  e.update(latest);
  e.commit();
  assert.deepEqual(serializeTable(got![0]), [...H, "| 本地 | 外部 |", "| 新 | 行 |", "| 3 | 4 |", "| 5 | 6 |"]);
  assert.equal(got![1], latest);
});

test("编辑器：这一行没了，不写文件、换上最新的表、把字交还", () => {
  let wrote = false;
  const said: string[] = [];
  const latest = P(...H, "| 1 | 2 |", "| 5 | 6 |");
  const e = fake(base, { r: 2, c: 0 }, "本地的字", { onChange: () => (wrote = true), notice: (m: string) => said.push(m) });
  e.update(latest);
  e.commit();
  assert.equal(wrote, false);
  assert.equal(e.table, latest);
  assert.ok(said.length === 1 && said[0].includes("本地的字"));
});

test("编辑器：自动保存的草稿送回来以后接着改，不会当成别处改的", () => {
  let got: Table | null = null;
  const e = fake(base, { r: 1, c: 0 }, "本", { onChange: (n: Table) => (got = n) });
  e.update(e.draft()!);
  (e.input as { value: string }).value = "本地";
  e.commit();
  assert.equal(got!.cells[1][0], "本地");
  // 别处也改了这一格，又自动保存过两次：别处的只留一份，自己的是最后那版
  const f = fake(base, { r: 1, c: 0 }, "本", { onChange: (n: Table) => (got = n) });
  f.update(P(...H, "| 外部 | 2 |", "| 3 | 4 |", "| 5 | 6 |"));
  f.update(f.draft()!);
  (f.input as { value: string }).value = "本地";
  f.update(f.draft()!);
  (f.input as { value: string }).value = "本地字";
  f.commit();
  assert.equal(got!.cells[1][0], "外部\n本地字");
});

test("编辑器：没保存就要拆掉、挪作他用时交给 onAbandon；没改过不交；写不成把字交还", async () => {
  const calls: Table[] = [];
  const said: string[] = [];
  const e = fake(base, { r: 1, c: 0 }, "没保存", { onChange: () => assert.fail("不走 onChange"), onAbandon: (n: Table) => (calls.push(n), false), notice: (m: string) => said.push(m) });
  e.leaveEdit();
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(calls[0].cells[1][0], "没保存");
  assert.ok(said[0].includes("没保存"));
  assert.equal(e.editing, false);
  const same = fake(base, { r: 1, c: 0 }, "1", { onAbandon: () => assert.fail("没改过") });
  same.leaveEdit();
});

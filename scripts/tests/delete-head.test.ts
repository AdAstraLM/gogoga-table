import assert from "node:assert/strict";
import test from "node:test";
import { canDeleteRows, canSetHead, deleteRow, deleteRows, hasTotal, headRows, insertRow, rowCount, setCalc, setFolded, setTableLook } from "../../src/core/ops";
import { parseTable, serializeTable, type Table } from "../../src/core/table";
import { type MenuItem, TableEditor } from "../../src/editor/editor";

const T = (rows: string[][]): Table => {
  const line = (r: string[]) => "| " + r.join(" | ") + " |";
  return parseTable([line(rows[0]), line(rows[0].map(() => "---")), ...rows.slice(1).map(line)])!;
};

test("#17 删掉唯一的表头行：下一行变成表头，坐标跟着往上挪", () => {
  const t = T([["", ""], ["名称", "数量"], ["苹果", "3"], ["梨", "5"]]);
  t.meta.bg = { A1: "red", B3: "yellow" };
  t.meta.merge = ["A3:B4"];
  const n = deleteRow(t, 0);
  assert.notEqual(n, t);
  assert.deepEqual(n.cells, [["名称", "数量"], ["苹果", "3"], ["梨", "5"]]);
  assert.equal(headRows(n), 1);
  // 原来第 1 行（表头）的底色没了，B3 变成 B2；合并 A3:B4 变成 A2:B3
  assert.deepEqual(n.meta.bg, { B2: "yellow" });
  assert.deepEqual(n.meta.merge, ["A2:B3"]);
});

test("#17 顶上来的那一行原来和下面合并着：合并拆开（不横跨表头和正文），字留着", () => {
  const t = T([["空", ""], ["甲", "乙"], ["丙", "丁"]]);
  t.meta.merge = ["A2:A3"];
  const n = deleteRow(t, 0);
  assert.deepEqual(n.cells, [["甲", "乙"], ["丙", "丁"]]);
  assert.equal(n.meta.merge, undefined);
});

test("#45 单行表头且无合计行：剩 1 行数据时可删数据行或删表头行，只剩 1 行后不再删，并清理 fold", () => {
  const one = T([["名称", "数量"], ["苹果", "3"]]);
  // 删数据行 -> 只剩表头
  const headOnly = deleteRow(one, 1);
  assert.deepEqual(headOnly.cells, [["名称", "数量"]]);
  assert.equal(headRows(headOnly), 1);
  assert.equal(deleteRow(headOnly, 0), headOnly);
  // 删表头行 -> 数据行顶上来当表头
  const promoted = deleteRow(one, 0);
  assert.deepEqual(promoted.cells, [["苹果", "3"]]);
  assert.equal(headRows(promoted), 1);
  assert.equal(deleteRow(promoted, 0), promoted);
  // 带 fold:1 时删到 1 行会清掉无意义的 fold
  const folded = setFolded(one, true);
  assert.equal(folded.meta.fold, 1);
  assert.equal(deleteRow(folded, 1).meta.fold, undefined);
  assert.equal(deleteRow(folded, 0).meta.fold, undefined);
  // 只剩表头时切换 head:0 <-> head:1 合法，head:2 仍不允许
  const h0 = setTableLook(headOnly, { head: 0 });
  assert.equal(headRows(h0), 0);
  assert.equal(canSetHead(h0, 1), true);
  assert.equal(headRows(setTableLook(h0, { head: 1 })), 1);
  assert.equal(canSetHead(headOnly, 2), false);
  // 只剩表头再加一行 & 序列化/解析往返
  const added = insertRow(headOnly, 1);
  assert.deepEqual(added.cells, [["名称", "数量"], ["", ""]]);
  assert.deepEqual(parseTable(serializeTable(headOnly))?.cells, [["名称", "数量"]]);
});

test("#45 有合计行时仍保留至少 1 行数据（避免表头 + 合计行）；删合计行本身可去掉 calc", () => {
  const withTotal = setCalc(T([["名称", "数量"], ["苹果", "3"]]), 1, "sum");
  // 删表头行与删唯一数据行均拦截
  assert.equal(deleteRow(withTotal, 0), withTotal);
  assert.equal(deleteRow(withTotal, 1), withTotal);
  // 删合计行本身 -> 去掉 calc，之后剩 1 行数据即可继续删到只剩表头
  const noTotal = deleteRow(withTotal, 2);
  assert.equal(hasTotal(noTotal), false);
  assert.deepEqual(noTotal.cells, [["名称", "数量"], ["苹果", "3"]]);
  assert.deepEqual(deleteRow(noTotal, 1).cells, [["名称", "数量"]]);
  // 2 行数据 + 合计行：删表头行仍允许；删掉 1 行数据后，再删剩下那行数据被拦截
  const two = setCalc(T([["名称", "数量"], ["苹果", "3"], ["梨", "5"]]), 1, "sum");
  assert.deepEqual(deleteRow(two, 0).cells.map((r) => r[0]), ["苹果", "梨", "合计"]);
  const twoMinusOne = deleteRow(two, 1);
  assert.deepEqual(twoMinusOne.cells.map((r) => r[0]), ["名称", "梨", "合计"]);
  assert.equal(deleteRow(twoMinusOne, 1), twoMinusOne);
  // 边缘情况：只剩表头 + 合计行（2 行）：删表头被拦截，删合计行去掉 calc 回到只剩表头
  const headOnly = deleteRow(T([["名称", "数量"], ["苹果", "3"]]), 1);
  const headAndTotal = setCalc(headOnly, 1, "sum");
  assert.equal(deleteRow(headAndTotal, 0), headAndTotal);
  const backHead = deleteRow(headAndTotal, 1);
  assert.equal(hasTotal(backHead), false);
  assert.deepEqual(backHead.cells, [["名称", "数量"]]);
});

test("多行表头里删第一行：表头少一行；正文仍至少留一行", () => {
  const t = T([["a", "b"], ["c", "d"], ["e", "f"]]);
  t.meta.head = 2;
  // 2 行表头 + 1 行数据：不能删数据行
  assert.equal(deleteRow(t, 2), t);
  const n = deleteRow(t, 0);
  assert.deepEqual(n.cells, [["c", "d"], ["e", "f"]]);
  assert.equal(headRows(n), 1);
  // 2 行表头 + 1 行数据 + 合计行：不能删数据行，可删合计行去掉 calc
  const mt = setCalc(t, 1, "sum");
  assert.equal(deleteRow(mt, 2), mt);
  const mtNoTotal = deleteRow(mt, 3);
  assert.equal(hasTotal(mtNoTotal), false);
  assert.equal(headRows(mtNoTotal), 2);
  assert.equal(mtNoTotal.cells.length, 3);
});

test("无表头（head:0）：无合计时可删到 1 行；有合计时不留 0 行数据", () => {
  const noHead = T([["a", "1"], ["b", "2"]]);
  noHead.meta.head = 0;
  const one = deleteRow(noHead, 0);
  assert.deepEqual(one.cells, [["b", "2"]]);
  assert.equal(deleteRow(one, 0), one);
  const noHeadTotal = setCalc(one, 1, "sum");
  assert.equal(deleteRow(noHeadTotal, 0), noHeadTotal);
  const cleared = deleteRow(noHeadTotal, 1);
  assert.equal(hasTotal(cleared), false);
  assert.deepEqual(cleared.cells, [["b", "2"]]);
});

test("#45 canDeleteRows 与 deleteRows：多选删行原子执行，不半途跳过", () => {
  // 单行表头 + 3 行数据（无合计）：可删全部数据行留表头；多选含第 0 行拦住
  const s4 = T([["H", "V"], ["d1", "1"], ["d2", "2"], ["d3", "3"]]);
  assert.equal(canDeleteRows(s4, 1, 3), true);
  assert.deepEqual(deleteRows(s4, 1, 3).cells, [["H", "V"]]);
  assert.equal(canDeleteRows(s4, 0, 1), false);
  assert.equal(deleteRows(s4, 0, 1), s4);

  // 多行表头（head:2）+ 2 行数据：框选最后 2 行数据必须整次拦截，不静默删掉第 3 行
  const m4 = T([["H1", "V"], ["H2", "V"], ["d1", "1"], ["d2", "2"]]);
  m4.meta.head = 2;
  assert.equal(canDeleteRows(m4, 2, 3), false);
  assert.equal(deleteRows(m4, 2, 3), m4);
  assert.equal(canDeleteRows(m4, 1, 3), false);
  assert.equal(deleteRows(m4, 1, 3), m4);
  // 删 H2 + d1：剩 H1 + d2，head 变为 1
  assert.equal(canDeleteRows(m4, 1, 2), true);
  const mRes = deleteRows(m4, 1, 2);
  assert.deepEqual(mRes.cells, [["H1", "V"], ["d2", "2"]]);
  assert.equal(headRows(mRes), 1);

  // 单行表头 + 2 行数据 + 合计行（共 4 行）
  const st4 = setCalc(T([["H", "V"], ["d1", "1"], ["d2", "2"]]), 1, "sum");
  // 框选 d1..d2（保留合计行）：整次拦截
  assert.equal(canDeleteRows(st4, 1, 2), false);
  assert.equal(deleteRows(st4, 1, 2), st4);
  // 框选 d2..合计行：删完剩 H + d1 且去掉 calc
  assert.equal(canDeleteRows(st4, 2, 3), true);
  const stKeepOne = deleteRows(st4, 2, 3);
  assert.equal(hasTotal(stKeepOne), false);
  assert.deepEqual(stKeepOne.cells, [["H", "V"], ["d1", "1"]]);
  // 框选 d1..合计行：删完只剩 H 且去掉 calc
  assert.equal(canDeleteRows(st4, 1, 3), true);
  const stHeadOnly = deleteRows(st4, 1, 3);
  assert.equal(hasTotal(stHeadOnly), false);
  assert.deepEqual(stHeadOnly.cells, [["H", "V"]]);

  // 多行表头（head:2）+ 2 行数据 + 合计行（共 5 行）
  const mtBase = T([["H1", "V"], ["H2", "V"], ["d1", "1"], ["d2", "2"]]);
  mtBase.meta.head = 2;
  const mt5 = setCalc(mtBase, 1, "sum");
  assert.equal(canDeleteRows(mt5, 2, 3), false);
  assert.equal(deleteRows(mt5, 2, 3), mt5);
  assert.equal(canDeleteRows(mt5, 2, 4), false);
  assert.equal(deleteRows(mt5, 2, 4), mt5);
  assert.equal(canDeleteRows(mt5, 3, 4), true);
  const mtRes = deleteRows(mt5, 3, 4);
  assert.equal(hasTotal(mtRes), false);
  assert.equal(headRows(mtRes), 2);
  assert.deepEqual(mtRes.cells, [["H1", "V"], ["H2", "V"], ["d1", "1"]]);
});

test("#45 穷举校验 canDeleteRows 与 deleteRows 的一致性及不变量", () => {
  for (const h of [0, 1, 2, 3]) {
    for (const total of [false, true]) {
      for (let rows = 1; rows <= 6; rows++) {
        const minRows = Math.max(1, h + (total ? 1 : 0));
        if (rows < minRows) continue;
        const cells = Array.from({ length: rows }, (_, i) => [`r${i}`, String(i + 1)]);
        const base = T(cells);
        if (h !== 1) base.meta.head = h;
        const tb = total ? { ...base, meta: { ...base.meta, calc: [null, "sum"] as ("sum" | null)[] } } : base;
        const initValidData = rows - headRows(tb) - (hasTotal(tb) ? 1 : 0);
        for (let r1 = 0; r1 < rows; r1++) {
          for (let r2 = r1; r2 < rows; r2++) {
            const can = canDeleteRows(tb, r1, r2);
            const next = deleteRows(tb, r1, r2);
            const label = `h=${h} total=${total} rows=${rows} [${r1}..${r2}]`;
            assert.equal(can, next !== tb, label);
            if (can) {
              assert.equal(rowCount(next), rows - (r2 - r1 + 1), label);
              assert.ok(rowCount(next) >= 1, label);
              if (initValidData >= 1) {
                const nextData = rowCount(next) - headRows(next) - (hasTotal(next) ? 1 : 0);
                if (hasTotal(next)) assert.ok(nextData >= 1, `不应留下 0 行数据+合计行: ${label}`);
                if (headRows(next) > 1) assert.ok(nextData >= 1, `多行表头不应留下 0 行数据: ${label}`);
              }
            }
          }
        }
      }
    }
  }
});

interface EditorHarness {
  editor: TableEditor;
  applied: { next: Table; sel?: { r: number; c: number } }[];
  setSel: (sel: { r: number; c: number } | null, anchor?: { r: number; c: number } | null) => void;
  deleteItems: (p: { r: number; c: number }) => MenuItem[];
  rowMenu: (p: { r: number; c: number }) => MenuItem[];
  getTable: () => Table;
}

function createEditorHarness(tb: Table, sel: { r: number; c: number }, anchor: { r: number; c: number } | null = null): EditorHarness {
  const applied: { next: Table; sel?: { r: number; c: number } }[] = [];
  const raw = Object.create(TableEditor.prototype) as Record<string, unknown>;
  raw.table = tb;
  raw.host = { readonly: false, onChange: () => {} };
  raw.sel = sel;
  raw.anchor = anchor;
  raw.lineSel = false;
  raw.editing = false;
  raw.shown = null;
  raw.hidCache = null;
  raw.apply = (next: Table, nextSel?: { r: number; c: number }) => {
    applied.push({ next, sel: nextSel });
    raw.table = next;
    if (nextSel) raw.sel = nextSel;
  };
  raw.applyKeepRange = (next: Table) => {
    applied.push({ next, sel: raw.sel as { r: number; c: number } | undefined });
    raw.table = next;
  };
  const proto = TableEditor.prototype as unknown as {
    deleteItems: (this: TableEditor, p: { r: number; c: number }) => MenuItem[];
    rowMenu: (this: TableEditor, p: { r: number; c: number }) => MenuItem[];
  };
  const editor = raw as unknown as TableEditor;
  return {
    editor,
    applied,
    setSel: (s, a = null) => {
      raw.sel = s;
      raw.anchor = a;
    },
    deleteItems: (p) => proto.deleteItems.call(editor, p),
    rowMenu: (p) => proto.rowMenu.call(editor, p),
    getTable: () => raw.table as Table,
  };
}

test("#45 编辑器 runCommand / deleteItems / rowMenu：禁用状态一致、无半途删除、选区不落到 -1", () => {
  // 2 行单行表头：runCommand("delete-row") 删掉最后一行数据，选区落在 { r: 0, c: 1 }
  const h1 = createEditorHarness(T([["H", "V"], ["d1", "1"]]), { r: 1, c: 1 });
  assert.equal(h1.deleteItems({ r: 1, c: 1 })[0].disabled, false);
  assert.equal(h1.editor.runCommand("delete-row"), true);
  assert.deepEqual(h1.getTable().cells, [["H", "V"]]);
  assert.deepEqual(h1.applied.at(-1)?.sel, { r: 0, c: 1 });
  // 只剩 1 行表头：再次 delete-row 返回 false，菜单项禁用
  assert.equal(h1.deleteItems({ r: 0, c: 1 })[0].disabled, true);
  assert.equal(h1.editor.runCommand("delete-row"), false);

  // 4 行单行表头：选 1..3 行一次删光数据行，选区落在 { r: 0, c: 0 }
  const h2 = createEditorHarness(T([["H", "V"], ["d1", "1"], ["d2", "2"], ["d3", "3"]]), { r: 3, c: 0 }, { r: 1, c: 0 });
  assert.equal(h2.deleteItems({ r: 3, c: 0 })[0].disabled, false);
  assert.equal(h2.editor.runCommand("delete-row"), true);
  assert.deepEqual(h2.getTable().cells, [["H", "V"]]);
  assert.deepEqual(h2.applied.at(-1)?.sel, { r: 0, c: 0 });

  // 多行表头（head:2）框选最后 2 行数据：菜单禁用、runCommand 返回 false、不半途删掉第 3 行
  const mh = T([["H1", "V"], ["H2", "V"], ["d1", "1"], ["d2", "2"]]);
  mh.meta.head = 2;
  const h3 = createEditorHarness(mh, { r: 3, c: 0 }, { r: 2, c: 0 });
  assert.equal(h3.deleteItems({ r: 3, c: 0 })[0].disabled, true);
  assert.equal(h3.editor.runCommand("delete-row"), false);
  assert.equal(h3.getTable().cells.length, 4);
  assert.equal(h3.applied.length, 0);

  // 单行表头 + 合计行：菜单与命令均对齐 canDeleteRows
  const st = setCalc(T([["H", "V"], ["d1", "1"]]), 1, "sum");
  const h4 = createEditorHarness(st, { r: 1, c: 0 });
  assert.equal(h4.deleteItems({ r: 1, c: 0 })[0].disabled, true);
  assert.equal(h4.rowMenu({ r: 1, c: 0 }).at(-1)?.disabled, true);
  assert.equal(h4.editor.runCommand("delete-row"), false);
  assert.equal(h4.deleteItems({ r: 2, c: 0 })[0].disabled, false);
  assert.equal(h4.rowMenu({ r: 2, c: 0 }).at(-1)?.disabled, false);

  // 1 列 2 行单行表头：执行 rowMenu 删除项后选区落在 { r: 0, c: 0 }，绝不落到 -1
  const oneCol = T([["H"], ["d1"]]);
  const h5 = createEditorHarness(oneCol, { r: 1, c: 0 });
  const delItem = h5.rowMenu({ r: 1, c: 0 }).at(-1)!;
  assert.equal(delItem.disabled, false);
  delItem.run?.();
  assert.deepEqual(h5.getTable().cells, [["H"]]);
  assert.deepEqual(h5.applied.at(-1)?.sel, { r: 0, c: 0 });
});

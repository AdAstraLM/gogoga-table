import assert from "node:assert/strict";
import test from "node:test";
import { moveRow, moveRows, rowMoveCrossesMerge } from "../../src/core/ops";
import type { Table, TableMeta } from "../../src/core/table";

function table(meta: TableMeta = {}): Table {
  return {
    cells: [..."HABCDEF"].map((v) => [v, v.toLowerCase()]),
    align: [null, null],
    meta,
    style: { outerPipes: true, padded: false },
  };
}

const order = (t: Table) => t.cells.map(([v]) => v).join("");

test("整块下移、上移：块内和让位的行一起重排样式、行高、合并，原表不变", () => {
  const t = table({
    bg: { A2: "green" }, fg: { B4: "blue" }, fz: { B3: 1.15 }, al: { A5: "right" },
    rh: { "2": 50, "4": 60 }, merge: ["A2:A3", "B4:B5", "A7:B7"],
  });
  const original = structuredClone(t);
  const n = moveRows(t, 1, 2, 4);
  assert.equal(order(n), "HCDEABF");
  assert.deepEqual(n.meta, {
    bg: { A5: "green" }, fg: { B2: "blue" }, fz: { B6: 1.15 }, al: { A3: "right" },
    rh: { "5": 50, "2": 60 }, merge: ["A5:A6", "B2:B3", "A7:B7"],
  });
  assert.deepEqual(moveRows(n, 4, 5, 1), original);
  assert.deepEqual(t, original);
});

test("表头 0..3 行、合计行、无效源块和原位返回", () => {
  for (const head of [0, 1, 2, 3]) {
    const t = table({ head, calc: [null, "sum"] });
    const n = moveRows(t, 4, 5, -1);
    const prefix = "HABC".slice(0, head);
    assert.equal(order(n), prefix + "DE" + "HABC".slice(head) + "F");
    assert.deepEqual(moveRows(n, head, head + 1, 99), t);
    assert.equal(moveRows(t, head, head + 1, 0), t);
    assert.equal(moveRows(t, head - 1, head, 3), t);
    assert.equal(moveRows(t, 5, 6, 1), t);
    assert.equal(moveRows(t, 5, 4, 1), t);
    assert.equal(moveRows(t, 4, 5, 99), t);
  }
});

test("合并校验覆盖源块上下边界和移动前的插入缝，横向合并不阻塞", () => {
  const t = table({ merge: ["A2:A4", "B5:B6", "A7:B7"] });
  assert.ok(rowMoveCrossesMerge(t, 2, 3));
  assert.ok(rowMoveCrossesMerge(t, 1, 2));
  assert.ok(rowMoveCrossesMerge(t, 2, 2));
  assert.ok(rowMoveCrossesMerge(t, 1, 3, 5));
  for (const before of [1, 4, 6, 7]) assert.equal(rowMoveCrossesMerge(t, 1, 3, before), false);
  assert.equal(rowMoveCrossesMerge(t, 6, 6, 4), false);
});

test("穷举行块的最终位置，含重叠移动和单行兼容", () => {
  const t = table({ head: 0 });
  for (let a = 0; a < 7; a++) {
    for (let b = a; b < 7; b++) {
      for (let to = 0; to < 7; to++) {
        const rest = [..."HABCDEF"];
        const block = rest.splice(a, b - a + 1);
        const result = moveRows(t, a, b, to);
        assert.equal(order(result), [...rest.slice(0, to), ...block, ...rest.slice(to)].join(""));
        if (a === b) assert.deepEqual(moveRow(t, a, to), result);
      }
    }
  }
});

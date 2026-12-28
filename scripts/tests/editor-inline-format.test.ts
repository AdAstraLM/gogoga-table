import assert from "node:assert/strict";
import test from "node:test";
import { parseTable, type Table } from "../../src/core/table";
import { type CellInput, type CellInputHandlers, type Edge } from "../../src/editor/cell-input";
import { type EditorHost, type InlineFormat, TableEditor } from "../../src/editor/editor";

interface UndoEntry {
  value: string;
  start: number;
  end: number;
}

class FakeCellInput implements CellInput {
  readonly el = {} as HTMLElement;
  private text = "";
  private start = 0;
  private end = 0;
  private undoStack: UndoEntry[] = [];
  private redoStack: UndoEntry[] = [];
  private visibleOverride: { from: number; to: number } | null = null;

  get value(): string {
    return this.text;
  }
  set value(v: string) {
    if (v === this.text) return;
    this.undoStack.push({ value: this.text, start: this.start, end: this.end });
    this.redoStack = [];
    this.text = v;
    this.start = v.length;
    this.end = v.length;
  }
  reset(text: string): void {
    this.text = text;
    this.start = text.length;
    this.end = text.length;
    this.undoStack = [];
    this.redoStack = [];
    this.visibleOverride = null;
  }
  get selectionStart(): number {
    return this.start;
  }
  get selectionEnd(): number {
    return this.end;
  }
  setSelectionRange(start: number, end: number): void {
    const clampedStart = Math.max(0, Math.min(start, this.text.length));
    const clampedEnd = Math.max(clampedStart, Math.min(end, this.text.length));
    this.start = clampedStart;
    this.end = clampedEnd;
    this.visibleOverride = null;
  }
  setVisibleOverride(range: { from: number; to: number } | null): void {
    this.visibleOverride = range;
  }
  visibleSelection(): { from: number; to: number } {
    return this.visibleOverride ?? { from: this.start, to: this.end };
  }
  selectionRect(): null {
    return null;
  }
  atEdge(_dir: Edge): boolean {
    return false;
  }
  posAt(_x: number, _y: number): null {
    return null;
  }
  focus(): void {}
  hasFocus(): boolean {
    return true;
  }
  contains(_node: Node | null): boolean {
    return false;
  }
  sizingText(): string {
    return this.text;
  }
  get composing(): boolean {
    return false;
  }
  bind(_h: CellInputHandlers): void {}
  detach(): void {}
  undo(): void {
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.redoStack.push({ value: this.text, start: this.start, end: this.end });
    this.text = prev.value;
    this.start = prev.start;
    this.end = prev.end;
  }
  redo(): void {
    const next = this.redoStack.pop();
    if (!next) return;
    this.undoStack.push({ value: this.text, start: this.start, end: this.end });
    this.text = next.value;
    this.start = next.start;
    this.end = next.end;
  }
  destroy(): void {}
}

interface FakeContentEl {
  textContent: string;
  removedClasses: string[];
  classList: { remove: (cls: string) => void };
}

interface FakeCellEl {
  content: FakeContentEl;
  removedClasses: string[];
  classList: { remove: (cls: string) => void };
  querySelector: (selector: string) => FakeContentEl | null;
}

interface TestHarness {
  editor: TableEditor;
  input: FakeCellInput;
  changes: { next: Table; prev: Table }[];
  counts: { autosize: number; updateFormatBar: number };
  cellContent: (r: number, c: number) => FakeContentEl;
  selectedText: () => string;
  setEditing: (editing: boolean) => void;
  setSelection: (pos: { r: number; c: number } | null, anchor?: { r: number; c: number } | null) => void;
  setReadonly: (readonly: boolean) => void;
  setDestroyed: (destroyed: boolean) => void;
  getTable: () => Table;
  callPrivateApplyFormat: (fmt: InlineFormat) => boolean;
}

const SAMPLE_MD = "| A | B |\n| --- | --- |\n| 甲 | 这是重点内容 |\n| 乙 | 普通 |";

function createHarness(opts?: {
  markdown?: string;
  editing?: boolean;
  readonly?: boolean;
  destroyed?: boolean;
  sel?: { r: number; c: number } | null;
  anchor?: { r: number; c: number } | null;
}): TestHarness {
  const table = parseTable((opts?.markdown ?? SAMPLE_MD).split("\n"));
  assert.ok(table, "示例表格应解析成功");

  const input = new FakeCellInput();
  const changes: { next: Table; prev: Table }[] = [];
  const counts = { autosize: 0, updateFormatBar: 0 };
  const host: EditorHost = {
    readonly: opts?.readonly ?? false,
    onChange: (next, prev) => {
      changes.push({ next, prev });
    },
    renderMarkdown: () => {},
  };

  const grid: FakeCellEl[][] = table.cells.map((row) =>
    row.map(() => {
      const content: FakeContentEl = {
        textContent: "",
        removedClasses: [],
        classList: {
          remove: (cls: string) => {
            content.removedClasses.push(cls);
          },
        },
      };
      const cell: FakeCellEl = {
        content,
        removedClasses: [],
        classList: {
          remove: (cls: string) => {
            cell.removedClasses.push(cls);
          },
        },
        querySelector: (selector: string) => (selector === ".ggt-content" ? content : null),
      };
      return cell;
    }),
  );

  const proto = TableEditor.prototype as unknown as {
    autosize: (this: TableEditor) => void;
    updateFormatBar: (this: TableEditor) => void;
    applyFormat: (this: TableEditor, fmt: InlineFormat) => boolean;
  };

  const raw = Object.create(TableEditor.prototype) as Record<string, unknown>;
  raw.table = table;
  raw.host = host;
  raw.input = input;
  raw.grid = grid;
  raw.crossBands = [];
  raw.sel = opts?.sel === undefined ? { r: 1, c: 1 } : opts.sel;
  raw.anchor = opts?.anchor ?? null;
  raw.lineSel = false;
  raw.deleteArmed = false;
  raw.editing = opts?.editing ?? true;
  raw.pending = null;
  raw.typed = false;
  raw.lastCaret = null;
  raw.destroyed = opts?.destroyed ?? false;
  raw.shown = null;
  raw.hidCache = null;

  raw.autosize = function (this: TableEditor) {
    counts.autosize += 1;
    proto.autosize.call(this);
  };
  raw.updateFormatBar = function (this: TableEditor) {
    counts.updateFormatBar += 1;
  };
  raw.closeSuggest = () => {};
  raw.hideFormatBar = () => {};
  raw.hideMobileBar = () => {};
  raw.render = () => {};
  raw.markSel = () => {};
  raw.setSel = (pos: { r: number; c: number } | null) => {
    raw.sel = pos;
  };
  raw.restoreContent = () => {};

  const editor = raw as unknown as TableEditor;

  return {
    editor,
    input,
    changes,
    counts,
    cellContent: (r, c) => grid[r][c].content,
    selectedText: () => input.value.slice(input.selectionStart, input.selectionEnd),
    setEditing: (editing) => {
      raw.editing = editing;
    },
    setSelection: (pos, anchor = null) => {
      raw.sel = pos;
      raw.anchor = anchor;
    },
    setReadonly: (readonly) => {
      host.readonly = readonly;
    },
    setDestroyed: (destroyed) => {
      raw.destroyed = destroyed;
    },
    getTable: () => raw.table as Table,
    callPrivateApplyFormat: (fmt) => proto.applyFormat.call(editor, fmt),
  };
}

function selectSubstring(input: FakeCellInput, text: string, target: string): void {
  input.reset(text);
  const start = text.indexOf(target);
  assert.ok(start >= 0, `文本中未找到目标选区: ${target}`);
  input.setSelectionRange(start, start + target.length);
}

test("applyInlineFormat：文字颜色上色、同色取消、换色替换，并更新选区/autosize/formatBar", () => {
  const h = createHarness();
  selectSubstring(h.input, "这是重点内容", "重点");

  assert.equal(h.editor.applyInlineFormat({ kind: "color", color: "#e03e3e" }), true);
  assert.equal(h.input.value, '这是<span style="color:#e03e3e">重点</span>内容');
  assert.equal(h.selectedText(), "重点");
  assert.equal(h.counts.autosize, 1);
  assert.equal(h.counts.updateFormatBar, 1);
  assert.equal(h.cellContent(1, 1).textContent, '这是<span style="color:#e03e3e">重点</span>内容\u200b');

  assert.equal(h.editor.applyInlineFormat({ kind: "color", color: "#2f80ed" }), true);
  assert.equal(h.input.value, '这是<span style="color:#2f80ed">重点</span>内容');
  assert.equal(h.selectedText(), "重点");
  assert.equal(h.counts.autosize, 2);
  assert.equal(h.counts.updateFormatBar, 2);

  assert.equal(h.editor.applyInlineFormat({ kind: "color", color: "#2f80ed" }), true);
  assert.equal(h.input.value, "这是重点内容");
  assert.equal(h.selectedText(), "重点");
  assert.equal(h.counts.autosize, 3);
  assert.equal(h.counts.updateFormatBar, 3);
});

test("applyInlineFormat：bg、普通/彩色 highlight、underline、bold、italic、strike 均生效并可切换", () => {
  const cases: { fmt: InlineFormat; expected: string }[] = [
    { fmt: { kind: "bg", color: "#ffd43b" }, expected: '这是<mark style="background:#ffd43b">重点</mark>内容' },
    { fmt: { kind: "highlight" }, expected: "这是==重点==内容" },
    { fmt: { kind: "highlight", color: "red" }, expected: "这是==🔴重点==内容" },
    { fmt: { kind: "underline" }, expected: "这是<u>重点</u>内容" },
    { fmt: { kind: "bold" }, expected: "这是**重点**内容" },
    { fmt: { kind: "italic" }, expected: "这是*重点*内容" },
    { fmt: { kind: "strike" }, expected: "这是~~重点~~内容" },
  ];

  for (const { fmt, expected } of cases) {
    const h = createHarness();
    selectSubstring(h.input, "这是重点内容", "重点");

    assert.equal(h.editor.applyInlineFormat(fmt), true);
    assert.equal(h.input.value, expected);
    assert.equal(h.selectedText(), "重点");
    assert.equal(h.counts.autosize, 1);
    assert.equal(h.counts.updateFormatBar, 1);

    assert.equal(h.editor.applyInlineFormat(fmt), true);
    assert.equal(h.input.value, "这是重点内容");
    assert.equal(h.selectedText(), "重点");
    assert.equal(h.counts.autosize, 2);
    assert.equal(h.counts.updateFormatBar, 2);
  }
});

test("applyInlineFormat：nocolor、nobg、clear 与无变化的可见选区行为", () => {
  // nocolor：仅去掉文字颜色，保留背景色和粗体
  const hNoColor = createHarness();
  selectSubstring(hNoColor.input, '**<span style="color:#e03e3e"><mark style="background:#ffd43b">重点</mark></span>**', "重点");
  assert.equal(hNoColor.editor.applyInlineFormat({ kind: "nocolor" }), true);
  assert.equal(hNoColor.input.value, '**<mark style="background:#ffd43b">重点</mark>**');
  assert.equal(hNoColor.selectedText(), '<mark style="background:#ffd43b">重点</mark>');
  assert.equal(hNoColor.counts.autosize, 1);
  assert.equal(hNoColor.counts.updateFormatBar, 1);

  // nobg（mark style）：仅去掉荧光笔，保留文字颜色和粗体
  const hNoBg = createHarness();
  selectSubstring(hNoBg.input, '**<span style="color:#e03e3e"><mark style="background:#ffd43b">重点</mark></span>**', "重点");
  assert.equal(hNoBg.editor.applyInlineFormat({ kind: "nobg" }), true);
  assert.equal(hNoBg.input.value, '**<span style="color:#e03e3e">重点</span>**');
  assert.equal(hNoBg.selectedText(), "重点");
  assert.equal(hNoBg.counts.autosize, 1);
  assert.equal(hNoBg.counts.updateFormatBar, 1);

  // nobg（彩色高亮）：去掉 ==🔴...==，保留外层文字颜色
  const hNoColoredHl = createHarness();
  selectSubstring(hNoColoredHl.input, '<span style="color:#e03e3e">==🔴重点==</span>', "重点");
  assert.equal(hNoColoredHl.editor.applyInlineFormat({ kind: "nobg" }), true);
  assert.equal(hNoColoredHl.input.value, '<span style="color:#e03e3e">重点</span>');
  assert.equal(hNoColoredHl.selectedText(), "重点");

  // clear：去掉颜色、底色、粗体、下划线，保留选区外文字
  const hClear = createHarness();
  selectSubstring(hClear.input, '前<span style="color:#e03e3e"><mark style="background:#ffd43b">**<u>重点</u>**</mark></span>后', "重点");
  assert.equal(hClear.editor.applyInlineFormat({ kind: "clear" }), true);
  assert.equal(hClear.input.value, "前重点后");
  assert.equal(hClear.selectedText(), "重点");
  assert.equal(hClear.counts.autosize, 1);
  assert.equal(hClear.counts.updateFormatBar, 1);

  // 普通文字上执行 nocolor：返回 true，不改文本，不调用 autosize，仍调用 updateFormatBar
  const hNoop = createHarness();
  selectSubstring(hNoop.input, "这是重点内容", "重点");
  assert.equal(hNoop.editor.applyInlineFormat({ kind: "nocolor" }), true);
  assert.equal(hNoop.input.value, "这是重点内容");
  assert.equal(hNoop.selectedText(), "重点");
  assert.equal(hNoop.counts.autosize, 0);
  assert.equal(hNoop.counts.updateFormatBar, 1);
});

test("applyInlineFormat：空选区、仅含隐藏标签、非编辑、只读、已销毁均返回 false 且无副作用", () => {
  const scenarios: { name: string; setup: (h: TestHarness) => void }[] = [
    {
      name: "编辑中空选区",
      setup: (h) => {
        h.input.reset("这是重点内容");
        h.input.setSelectionRange(2, 2);
      },
    },
    {
      name: "原始选区非空但可见选区为空（仅选中隐藏标签）",
      setup: (h) => {
        h.input.reset('<span style="color:#e03e3e">重点</span>');
        h.input.setSelectionRange(0, 27);
        h.input.setVisibleOverride({ from: 27, to: 27 });
      },
    },
    {
      name: "非编辑态选中单元格",
      setup: (h) => {
        h.setEditing(false);
        selectSubstring(h.input, "这是重点内容", "重点");
      },
    },
    {
      name: "只读模式",
      setup: (h) => {
        h.setReadonly(true);
        selectSubstring(h.input, "这是重点内容", "重点");
      },
    },
    {
      name: "已销毁实例",
      setup: (h) => {
        h.setDestroyed(true);
        selectSubstring(h.input, "这是重点内容", "重点");
      },
    },
  ];

  for (const s of scenarios) {
    const h = createHarness();
    s.setup(h);
    const beforeValue = h.input.value;
    const beforeStart = h.input.selectionStart;
    const beforeEnd = h.input.selectionEnd;

    assert.equal(h.editor.applyInlineFormat({ kind: "color", color: "#e03e3e" }), false, s.name);
    assert.equal(h.input.value, beforeValue, s.name);
    assert.equal(h.input.selectionStart, beforeStart, s.name);
    assert.equal(h.input.selectionEnd, beforeEnd, s.name);
    assert.equal(h.counts.autosize, 0, s.name);
    assert.equal(h.counts.updateFormatBar, 0, s.name);
    assert.equal(h.changes.length, 0, s.name);
  }
});

test("applyInlineFormat：draft、撤销、flush/commit 以及与格式栏 applyFormat 路径完全一致", () => {
  const h = createHarness();
  selectSubstring(h.input, "这是重点内容", "重点");

  assert.equal(h.editor.applyInlineFormat({ kind: "color", color: "#e03e3e" }), true);
  assert.equal(h.editor.isEditing(), true);
  assert.equal(h.changes.length, 0);

  const draft = h.editor.draft();
  assert.ok(draft, "编辑中应返回草稿表");
  assert.equal(draft.cells[1][1], '这是<span style="color:#e03e3e">重点</span>内容');

  // 撤销回退到上色前
  h.input.undo();
  assert.equal(h.input.value, "这是重点内容");
  assert.equal(h.selectedText(), "重点");
  assert.equal(h.editor.isEditing(), true);

  // 重新上色并提交
  assert.equal(h.editor.applyInlineFormat({ kind: "color", color: "#e03e3e" }), true);
  h.editor.flush();
  assert.equal(h.editor.isEditing(), false);
  assert.equal(h.getTable().cells[1][1], '这是<span style="color:#e03e3e">重点</span>内容');
  assert.equal(h.changes.length, 1);
  assert.equal(h.changes[0].next.cells[1][1], '这是<span style="color:#e03e3e">重点</span>内容');
  assert.equal(h.changes[0].prev.cells[1][1], "这是重点内容");

  // 与格式栏直接调用 private applyFormat 行为完全一致
  const parityFormats: InlineFormat[] = [
    { kind: "color", color: "#e03e3e" },
    { kind: "bg", color: "#ffd43b" },
    { kind: "highlight", color: "green" },
    { kind: "underline" },
    { kind: "clear" },
  ];
  for (const fmt of parityFormats) {
    const a = createHarness();
    const b = createHarness();
    const text = fmt.kind === "clear" ? '<span style="color:#e03e3e">**重点**</span>' : "这是重点内容";
    selectSubstring(a.input, text, "重点");
    selectSubstring(b.input, text, "重点");

    assert.equal(a.editor.applyInlineFormat(fmt), b.callPrivateApplyFormat(fmt));
    assert.equal(a.input.value, b.input.value);
    assert.equal(a.input.selectionStart, b.input.selectionStart);
    assert.equal(a.input.selectionEnd, b.input.selectionEnd);
    assert.equal(a.counts.autosize, b.counts.autosize);
    assert.equal(a.counts.updateFormatBar, b.counts.updateFormatBar);
  }
});

test("formatCommand：非编辑单格/多格、link 与编辑态原行为不回退", () => {
  // 非编辑单格：bold / italic / strike / highlight 整格开关
  const singleKinds: { kind: "bold" | "italic" | "strike" | "highlight"; mark: string }[] = [
    { kind: "bold", mark: "**" },
    { kind: "italic", mark: "*" },
    { kind: "strike", mark: "~~" },
    { kind: "highlight", mark: "==" },
  ];
  for (const { kind, mark } of singleKinds) {
    const h = createHarness({ editing: false, sel: { r: 2, c: 1 } });
    assert.equal(h.editor.formatCommand(kind), true);
    assert.equal(h.getTable().cells[2][1], `${mark}普通${mark}`);
    assert.equal(h.changes.length, 1);

    assert.equal(h.editor.formatCommand(kind), true);
    assert.equal(h.getTable().cells[2][1], "普通");
    assert.equal(h.changes.length, 2);
  }

  // 非编辑多格选区：整格加粗并再次取消
  const hMulti = createHarness({ editing: false, sel: { r: 1, c: 0 }, anchor: { r: 2, c: 0 } });
  assert.equal(hMulti.editor.formatCommand("bold"), true);
  assert.equal(hMulti.getTable().cells[1][0], "**甲**");
  assert.equal(hMulti.getTable().cells[2][0], "**乙**");
  assert.equal(hMulti.editor.formatCommand("bold"), true);
  assert.equal(hMulti.getTable().cells[1][0], "甲");
  assert.equal(hMulti.getTable().cells[2][0], "乙");

  // 非编辑 link：返回 true 且不修改表格
  const hLinkIdle = createHarness({ editing: false, sel: { r: 2, c: 1 } });
  assert.equal(hLinkIdle.editor.formatCommand("link"), true);
  assert.equal(hLinkIdle.getTable().cells[2][1], "普通");
  assert.equal(hLinkIdle.changes.length, 0);

  // 编辑态 bold / italic / strike / highlight：选中包标记，空选区插成对记号且光标在中间
  const editKinds: { kind: "bold" | "italic" | "strike" | "highlight"; mark: string }[] = [
    { kind: "bold", mark: "**" },
    { kind: "italic", mark: "*" },
    { kind: "strike", mark: "~~" },
    { kind: "highlight", mark: "==" },
  ];
  for (const { kind, mark } of editKinds) {
    const hSel = createHarness({ editing: true });
    selectSubstring(hSel.input, "这是重点内容", "重点");
    assert.equal(hSel.editor.formatCommand(kind), true);
    assert.equal(hSel.input.value, `这是${mark}重点${mark}内容`);
    assert.equal(hSel.selectedText(), "重点");
    assert.equal(hSel.counts.autosize, 1);

    const hEmpty = createHarness({ editing: true });
    hEmpty.input.reset("甲乙");
    hEmpty.input.setSelectionRange(1, 1);
    assert.equal(hEmpty.editor.formatCommand(kind), true);
    assert.equal(hEmpty.input.value, `甲${mark}${mark}乙`);
    assert.equal(hEmpty.input.selectionStart, 1 + mark.length);
    assert.equal(hEmpty.input.selectionEnd, 1 + mark.length);
    assert.equal(hEmpty.counts.autosize, 1);
  }

  // 编辑态 link：选中的文字变成 [官网]()，光标在括号中间
  const hLinkEdit = createHarness({ editing: true });
  selectSubstring(hLinkEdit.input, "官网", "官网");
  assert.equal(hLinkEdit.editor.formatCommand("link"), true);
  assert.equal(hLinkEdit.input.value, "[官网]()");
  assert.equal(hLinkEdit.input.selectionStart, 5);
  assert.equal(hLinkEdit.input.selectionEnd, 5);
  assert.equal(hLinkEdit.counts.autosize, 1);

  // 只读或无选区：返回 false
  const hRo = createHarness({ editing: false, readonly: true });
  assert.equal(hRo.editor.formatCommand("bold"), false);
  const hNoSel = createHarness({ editing: false, sel: null });
  assert.equal(hNoSel.editor.formatCommand("bold"), false);
});

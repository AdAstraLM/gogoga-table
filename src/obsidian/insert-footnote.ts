/**
 * 格子里的「插入脚注」（#27 Bin-T）：Obsidian 的这条命令作用在正文编辑器自己的光标上，
 * 选中格子时光标停在表格旁边，`[^1]` 会插到表格外面。这里接管：选中了格子就插进这一格，
 * 定义 `[^1]: ` 照 Obsidian 的写法补在笔记最后，再弹出 Obsidian 自己的脚注浮窗，直接在里面写定义。
 */

import { type App, type Editor, type HoverParent, MarkdownView, Notice, type TFile } from "obsidian";
import type { EditorView } from "@codemirror/view";
import { activeTableEditor, type TableEditor } from "../editor/editor";
import { t } from "../editor/i18n";
import { nextFootnoteId } from "./footnote";
import { type InsertFootnoteCommand, patchCommandCallbacks } from "./insert-footnote-patch";
import { appendToDoc } from "./live-preview";

const COMMAND = "editor:insert-footnote";

function isInTitleOrProperties(view: MarkdownView): boolean {
  const ae = view.containerEl.ownerDocument?.activeElement;
  if (!ae) return false;
  const v = view as unknown as { inlineTitleEl?: Element | null; titleEl?: Element | null };
  if (ae === v.inlineTitleEl || ae === v.titleEl) return true;
  return Boolean(ae.closest?.(".inline-title, .view-header-title, .metadata-container"));
}

function resolveActiveContext(app: App): { editor: Editor; ctx: MarkdownView } | null {
  const ws = app.workspace as unknown as {
    activeEditor?: unknown;
    getActiveViewOfType?: (type: typeof MarkdownView) => MarkdownView | null;
  };
  const candidate = ws.activeEditor !== undefined ? ws.activeEditor : ws.getActiveViewOfType?.(MarkdownView);
  if (!(candidate instanceof MarkdownView)) return null;
  if (candidate.getMode() !== "source" || isInTitleOrProperties(candidate)) return null;
  if (!candidate.editor) return null;
  return { editor: candidate.editor, ctx: candidate };
}

function matchTableEditor(editor: Editor, ctx: unknown): { view: MarkdownView; ed: TableEditor } | null {
  if (!(ctx instanceof MarkdownView)) return null;
  if (ctx.getMode() !== "source" || isInTitleOrProperties(ctx)) return null;
  const ed = activeTableEditor();
  if (!ed || !ctx.containerEl.contains(ed.root)) return null;
  if (!(editor as unknown as { cm?: EditorView }).cm) return null;
  return { view: ctx, ed };
}

/** 包装 Obsidian「插入脚注」命令的 editorCheckCallback / checkCallback / editorCallback；返回恢复所有被替换属性的函数 */
export function patchInsertFootnote(app: App): () => void {
  const cmd = (app as unknown as { commands?: { commands?: Record<string, InsertFootnoteCommand<Editor, unknown>> } }).commands?.commands?.[COMMAND];
  return patchCommandCallbacks(cmd, {
    canHandle: (editor, ctx) => matchTableEditor(editor, ctx) !== null,
    handle: (editor, ctx) => {
      const hit = matchTableEditor(editor, ctx);
      return hit ? insertInTable(app, editor, hit.view, hit.ed) : false;
    },
    resolveContext: () => resolveActiveContext(app),
  });
}

/** 光标在表格里时，表格把编辑器命令的快捷键拦下了（keys.ts）：「插入脚注」的快捷键从这里转给命令 */
export function isInsertFootnote(command: string | undefined): boolean {
  return command === COMMAND;
}

function insertInTable(app: App, editor: Editor, view: MarkdownView, ed: TableEditor): boolean {
  const cm = (editor as unknown as { cm?: EditorView }).cm;
  if (!cm) return false;
  const id = nextFootnoteId(editor.getValue());
  const mark = `[^${id}]`;
  const cell = ed.insertText(mark);
  // 这一格放不了（计算列、加密的格子）：说一声就停。交还给 Obsidian 的话，脚注会插到表格外面的正文里
  if (!cell) {
    new Notice(t("whyFootnote"));
    return true;
  }
  // 和 Obsidian 一样：定义前面空一行，后面带一个换行
  const tail = /\n*$/.exec(cm.state.doc.toString())?.[0].length ?? 0;
  appendToDoc(cm, "\n".repeat(2 - Math.min(tail, 2)) + `${mark}: \n`);
  void showDefinition(app, view, cell, id);
  return true;
}

/** 存盘、等元数据更新（浮窗按元数据找定义），再在这一格的脚注上（还在编辑就在格子上）以编辑模式弹出 Obsidian 的脚注浮窗 */
async function showDefinition(app: App, view: MarkdownView, cell: HTMLElement, id: string): Promise<void> {
  const file = view.file;
  if (!file) return;
  try {
    await view.save();
    const mc = app.metadataCache as unknown as { computeFileMetadataAsync?: (f: TFile) => Promise<unknown> };
    await mc.computeFileMetadataAsync?.(file);
  } catch {
    return;
  }
  const sup = Array.from(cell.querySelectorAll<HTMLElement>(".ggt-fn")).find((e) => e.dataset.fnId === id);
  const target = sup ?? cell;
  if (!target.isConnected) return;
  const r = target.getBoundingClientRect();
  const win = target.ownerDocument.defaultView ?? window;
  const event = new win.MouseEvent("mouseover", { clientX: r.left, clientY: (r.top + r.bottom) / 2, bubbles: false });
  const hoverParent: HoverParent = { hoverPopover: null };
  // 和 Obsidian 的「插入脚注」一样以编辑模式打开，焦点放进去：浮窗里拿着焦点就不会因为鼠标不在上面自己收起
  app.workspace.trigger("hover-link", { event, source: "preview", hoverParent, targetEl: target, linktext: `#[^${id}]`, sourcePath: file.path, state: { mode: "source" } });
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => window.setTimeout(r, 50));
    const pop = (hoverParent.hoverPopover as { hoverEl?: HTMLElement } | null)?.hoverEl;
    const cm = pop?.querySelector<HTMLElement>(".cm-content");
    if (!cm) continue;
    // 焦点进了浮窗，格子那边的编辑就此提交（和 Obsidian 一样，光标去了浮窗里写定义）
    cm.focus();
    return;
  }
}

import { EditorView } from "@codemirror/view";
import type { Text } from "@codemirror/state";
import { MarkdownView, type Plugin } from "obsidian";
import { t } from "../editor/i18n";
import { insertTableText, openTableGrid } from "./insert";
import { canPlaceTableAt } from "./paste";

export function registerInsertTableMenu(plugin: Plugin): void {
  const { app } = plugin;
  let context: { cm: EditorView; doc: Text; offset: number | null } | undefined;

  const listen = (doc: Document) => {
    const win = doc.defaultView;
    if (!win) return;
    plugin.registerDomEvent(win, "contextmenu", (evt) => {
      context = undefined;
      const target = evt.target as HTMLElement | null;
      const editorEl = target?.closest?.<HTMLElement>(".cm-content");
      const cm = editorEl && EditorView.findFromDOM(editorEl);
      if (!cm || cm.contentDOM !== editorEl || (!evt.clientX && !evt.clientY)) return;
      // 允许坐标落在首尾的空行，空笔记也能从右键插表。
      const offset = target?.closest(".ggt, .cm-table-widget") ? null : cm.posAtCoords({ x: evt.clientX, y: evt.clientY }, false);
      const current = { cm, doc: cm.state.doc, offset };
      context = current;
      // Obsidian 可能先异步调整选区，再触发 editor-menu。没有弹出正文菜单时让这次坐标过期。
      win.setTimeout(() => {
        if (context === current) context = undefined;
      }, 1000);
    }, { capture: true });
  };

  const documents = new Set([app.workspace.containerEl.ownerDocument]);
  app.workspace.iterateAllLeaves((leaf) => documents.add(leaf.view.containerEl.ownerDocument));
  documents.forEach(listen);
  plugin.registerEvent(app.workspace.on("window-open", (_workspace, win) => listen(win.document)));

  plugin.registerEvent(app.workspace.on("editor-menu", (menu, editor, info) => {
    if (!(info instanceof MarkdownView)) return;
    const file = info.file;
    const cm = (editor as typeof editor & { cm?: EditorView }).cm;
    if (!file || !cm) return;
    const doc = cm.state.doc;
    const hit = context?.cm === cm ? context : undefined;
    if (hit) context = undefined;
    if (hit && (hit.offset === null || hit.doc !== doc)) return;
    // 同一分栏可能换笔记。选完尺寸还要核对原编辑器和文档，避免写进换开的笔记或已挪动的行。
    const canWrite = () => info.file === file && info.editor === editor && info.getMode() === "source"
      && cm.contentDOM.isConnected && cm.contentDOM.isContentEditable && !cm.state.readOnly && cm.state.doc === doc;
    if (!canWrite()) return;

    const cursor = hit?.offset == null ? editor.getCursor() : editor.offsetToPos(hit.offset);
    if (!canPlaceTableAt(editor, cursor)) return;
    menu.addItem((item) => item
      .setTitle(t("cmd_insertTable"))
      .setIcon("table")
      .onClick(() => {
        if (!canWrite()) return;
        openTableGrid(app, (lines) => {
          if (canWrite()) insertTableText(editor, lines, cursor);
        });
      }));
  }));
}

/**
 * 「插入脚注」命令回调包装的纯逻辑（无 Obsidian / DOM 运行时依赖，便于单测）。
 * 兼容 Obsidian 的三种回调形状：editorCheckCallback、checkCallback、editorCallback；
 * 用重入计数防止 checkCallback 内部转调 editorCheckCallback / editorCallback 时重复拦截或执行。
 */

export interface InsertFootnoteCommand<TEditor = unknown, TCtx = unknown> {
  editorCheckCallback?: (checking: boolean, editor: TEditor, ctx: TCtx) => boolean | void;
  checkCallback?: (checking: boolean) => boolean | void;
  editorCallback?: (editor: TEditor, ctx: TCtx) => unknown;
}

export interface InsertFootnoteHandlers<TEditor = unknown, TCtx = unknown> {
  canHandle: (editor: TEditor, ctx: TCtx) => boolean;
  handle: (editor: TEditor, ctx: TCtx) => boolean;
  resolveContext: () => { editor: TEditor; ctx: TCtx } | null;
}

/** 包装命令上存在的回调，返回把所有被替换属性原样还原的函数 */
export function patchCommandCallbacks<TEditor, TCtx>(
  cmd: InsertFootnoteCommand<TEditor, TCtx> | undefined,
  handlers: InsertFootnoteHandlers<TEditor, TCtx>,
): () => void {
  if (!cmd) return () => {};
  const origEditorCheck = typeof cmd.editorCheckCallback === "function" ? cmd.editorCheckCallback : undefined;
  const origCheck = typeof cmd.checkCallback === "function" ? cmd.checkCallback : undefined;
  const origEditor = typeof cmd.editorCallback === "function" ? cmd.editorCallback : undefined;
  if (!origEditorCheck && !origCheck && !origEditor) return () => {};

  let depth = 0;
  const delegate = <R>(fn: () => R): R => {
    depth++;
    try {
      return fn();
    } finally {
      depth--;
    }
  };

  const restores: (() => void)[] = [];

  if (origEditorCheck) {
    const wrappedEditorCheck: NonNullable<InsertFootnoteCommand<TEditor, TCtx>["editorCheckCallback"]> = (checking, editor, ctx) => {
      if (depth === 0) {
        if (checking) {
          if (handlers.canHandle(editor, ctx)) return true;
        } else if (handlers.canHandle(editor, ctx) && handlers.handle(editor, ctx)) {
          return true;
        }
      }
      return delegate(() => origEditorCheck.call(cmd, checking, editor, ctx));
    };
    cmd.editorCheckCallback = wrappedEditorCheck;
    restores.push(() => {
      if (cmd.editorCheckCallback === wrappedEditorCheck) cmd.editorCheckCallback = origEditorCheck;
    });
  }

  if (origCheck) {
    const wrappedCheck: NonNullable<InsertFootnoteCommand<TEditor, TCtx>["checkCallback"]> = (checking) => {
      if (depth === 0) {
        const resolved = handlers.resolveContext();
        if (resolved) {
          if (checking) {
            if (handlers.canHandle(resolved.editor, resolved.ctx)) return true;
          } else if (handlers.canHandle(resolved.editor, resolved.ctx) && handlers.handle(resolved.editor, resolved.ctx)) {
            return true;
          }
          return delegate(() => origCheck.call(cmd, checking));
        }
        return origCheck.call(cmd, checking);
      }
      return delegate(() => origCheck.call(cmd, checking));
    };
    cmd.checkCallback = wrappedCheck;
    restores.push(() => {
      if (cmd.checkCallback === wrappedCheck) cmd.checkCallback = origCheck;
    });
  }

  if (origEditor) {
    const wrappedEditor: NonNullable<InsertFootnoteCommand<TEditor, TCtx>["editorCallback"]> = (editor, ctx) => {
      if (depth === 0 && handlers.canHandle(editor, ctx) && handlers.handle(editor, ctx)) return;
      return delegate(() => origEditor.call(cmd, editor, ctx));
    };
    cmd.editorCallback = wrappedEditor;
    restores.push(() => {
      if (cmd.editorCallback === wrappedEditor) cmd.editorCallback = origEditor;
    });
  }

  return () => {
    for (const restore of restores) restore();
  };
}

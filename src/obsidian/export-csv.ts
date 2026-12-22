/** 导出 CSV 到当前笔记所在目录（仅用 Obsidian Vault API，桌面和手机都可用） */

import { type App, normalizePath, Notice } from "obsidian";
import { csvPathParts } from "../core/clipboard";
import { t } from "../editor/i18n";

/** 在笔记同目录创建不重名的 `.csv` 文件（重名自动递增 ` 2`、` 3`……） */
export async function saveCsvFile(app: App, sourcePath: string, csv: string): Promise<string | null> {
  try {
    const { dir, base } = csvPathParts(sourcePath, t("csvDefaultName"));
    const normDir = dir ? normalizePath(dir) : "";
    const safeDir = normDir && app.vault.getAbstractFileByPath(normDir) ? normDir : "";
    const prefix = safeDir ? `${safeDir}/` : "";
    let target = "";
    for (let i = 1; i <= 9999; i++) {
      const candidate = normalizePath(`${prefix}${i === 1 ? base : `${base} ${i}`}.csv`);
      if (!app.vault.getAbstractFileByPath(candidate) && !(await app.vault.adapter.exists(candidate))) {
        target = candidate;
        break;
      }
    }
    if (!target) {
      new Notice(t("exportCsvFailed").replace("{msg}", "too many files"));
      return null;
    }
    const saved = await app.vault.create(target, csv);
    new Notice(t("exportedCsv").replace("{path}", saved.path));
    return saved.path;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    new Notice(t("exportCsvFailed").replace("{msg}", msg));
    return null;
  }
}

// 构建时由 scripts/gen-whatsnew.mjs 从 CHANGELOG 生成，别直接改
export const WHATS_NEW: { version: string; date: string; zh: string; en: string }[] = [
 {
  "version": "0.69.1",
  "date": "2026-12-31",
  "zh": "### 修复\n- 表格在笔记最开头时，`⌘A` / `Ctrl+A` 又能选到表格下面的全部正文了（0.69.0 只选到光标那里），`⌘↑` 也会到表格下面第一行，不再没有反应。\n- 选中的格子里已经有几处加粗（比如 `**A** 和 **B**`）时按 `⌘B`，现在是整格加粗、再按取消，不会越按星号越多；斜体、删除线、高亮也一样。\n- 编辑格子时同一张表在别处改了（同步、别的软件），保存时只把这一格合并到最新的表上，不再把别处的改动盖掉。这一格自己也被改了就两份都留在格子里并提示；这一行或这一列已经没了就不写，输入的字复制到剪贴板。\n- 格子里的字还没保存、表格就不在页面上了（按 `⌘E` 切到阅读视图、切到源码模式、打开别的笔记、关掉标签页、滚出很远），字不再丢失，会写回原来那篇笔记。\n- 两侧不写竖线的表格，清空一行的第一格、在两头加空列、删到只剩一列以后不再断开：需要竖线的那几行补上，其他行保持原样。\n- 没有表头的表格，插入、删除、移动、复制列以后公式仍引用原来那几列；引用的列被删掉时去掉公式，算好的数留着。\n- 删掉表头行不再清空计算列：公式跟着换成新的列名；新列名没法引用（空的、重名）时去掉公式，算好的数留着。\n- 在计算列、加密的格子上用「插入脚注」，现在会提示原因，不再把脚注插到表格外面的正文里。",
  "en": "### Fixed\n- When a table sits at the very top of a note, `⌘A` / `Ctrl+A` selects all the text below it again (0.69.0 only selected up to the cursor), and `⌘↑` moves to the first line below the table instead of doing nothing.\n- Pressing `⌘B` (or italic, strikethrough, highlight) on a selected cell that already has a few bold parts, such as `**A** and **B**`, now makes the whole cell bold and the next press removes it, instead of piling up more asterisks each time.\n- If the same table changes elsewhere (sync, another app) while you are editing a cell, saving the cell now merges just that cell into the latest table instead of overwriting the other changes. If that very cell changed too, both versions are kept in it with a notice; if its row or column is gone, nothing is overwritten and your text is copied to the clipboard.\n- Text still being typed in a cell is no longer lost when the table is taken away before it is saved: switching to reading view (`⌘E`) or source mode, opening another note, closing the tab, or scrolling far away writes it back to the note it belongs to.\n- Tables written without outer pipes no longer fall apart when the first cell of a row is cleared, an empty column is added at either end, or only one column is left: the rows that need outer pipes get them, other rows stay as they were.\n- In tables without a header, formulas keep pointing at the same columns after inserting, deleting, moving, or duplicating columns. If a referenced column is deleted, the formula is removed and the calculated numbers stay.\n- Deleting a header row no longer empties formula columns: formulas follow the new column names, or are removed with their numbers kept when the new names can't be referenced.\n- Running \"Insert footnote\" on a formula or encrypted cell now shows why it can't be done, instead of inserting the footnote into the text outside the table."
 },
 {
  "version": "0.69.0",
  "date": "2026-12-30",
  "zh": "### 改进\n- 设置「编辑格子时选中文字显示格式栏」改为默认开启：新配置下双击进入格子编辑并选中部分文字时会自动浮出格式栏，方便单独给局部文字改颜色、加荧光笔、高亮或加粗等；已在设置中保存为关闭的旧配置保持不变，仍可随时在插件设置里手动开关。\n- 单行表头且无合计行的表格现在可以删到只剩表头（#45）：删掉最后一行数据只保留表头和分隔行，或者剩 1 行数据时删表头行让数据行顶上来当表头。整张表始终至少留 1 行；多行表头和有合计行的表格仍至少保留 1 行数据（直接删合计行仍可去掉合计），多选删行改为整体校验、不再半途跳过，复制粘贴只剩表头的模板表格也会保留设置注释，删到只剩表头时自动清掉多余的折叠标记。\n- 编辑格子时选中文字再粘贴无别名的双链（如 `[[笔记]]`），现在会自动把选中文字设为双链别名（`[[笔记|文字]]`，文字与目标相同时保留 `[[笔记]]`），和粘贴网址的体验保持一致。\n\n### 修复\n- 修复实时预览模式下光标位于表格正下方按 `↑`（或正上方按 `↓`）时可能卡住或被弹回表格下方的问题（#44）：现在会直接跨过整块表格（含紧邻的隐藏注释行及连续多张表格），同时保留列位置和引用块 / callout 前缀，不影响折行段落内移动、折叠区域或弹出的建议菜单。",
  "en": "### Improved\n- **Format bar when selecting text in a cell** is now enabled by default for new setups: selecting part of the text while editing a cell automatically shows the floating format bar for coloring, highlighting, or formatting just the selected text. Existing saved settings that have it turned off are preserved and can be toggled in plugin settings at any time.\n- Single-header tables without a total row can now be deleted down to a header-only table (#45): delete the last data row to keep just the header, or delete the header row to promote the remaining data row as the header. The table always keeps at least one row; multi-row headers and tables with a total row keep requiring at least one data row (deleting the total row itself still removes totals), multi-row deletion now validates atomically without silently skipping rows, copying and pasting a header-only table preserves its metadata comment, and deleting down to one row clears any leftover fold flag.\n- Selecting text while editing a cell and pasting a wikilink without an alias (such as `[[Note]]`) now wraps the selected text as its alias (`[[Note|text]]`, or `[[Note]]` when it matches the target), matching how pasting a URL works.\n\n### Fixed\n- Fixed an issue in Live Preview where pressing `↑` on the line right below a table (or `↓` right above a table) could get stuck or bounce back below the table (#44). The cursor now moves cleanly across the table block (and any adjacent hidden comment line or consecutive tables) while preserving column offset and blockquote/callout prefixes, without interfering with wrapped lines, folded sections, or open suggestion menus."
 },
 {
  "version": "0.68.0",
  "date": "2026-12-28",
  "zh": "### 改进\n- 表注字号现在跟随对应表格的基础字号（主题表格字号 × 整表文字大小或全局默认文字大小）按 87.5% 等比缩放，在实时预览、阅读视图和导出 PDF 中始终小于表格基础文字，且不受单个单元格字号影响；修改整表或全局文字大小时，多行表注（如「注:」「Note:」）的悬挂缩进也会按新字号自动重新对齐。",
  "en": "### Improved\n- Table note font size now scales with the table's base text size (table theme size × whole-table text size or global default text size) at 87.5%, keeping notes strictly smaller than table text across Live Preview, Reading view, and PDF export without being affected by per-cell text sizes. Multi-line hanging indents (for notes starting with `注:` / `Note:`) also re-measure cleanly when the text size changes."
 },
 {
  "version": "0.67.2",
  "date": "2026-12-28",
  "zh": "### 修复\n- 修复表格单元格与卡片视图中点击缺少 `href` 的第三方插件内部链接（例如 Tasks 插件的任务来源链接）时，点击事件被误拦截并拉回当前笔记导致无法跳转的问题；正常双链和页内锚点仍照常打开。",
  "en": "### Fixed\n- Fixed an issue where clicking plugin-rendered internal links without an `href` (such as Tasks backlinks) inside table cells or card view was intercepted and redirected back to the current note instead of navigating; regular wikilinks and in-note anchors continue to open as expected."
 },
 {
  "version": "0.67.1",
  "date": "2026-12-28",
  "zh": "### 修复\n- 修复在 Obsidian 1.16 及以上版本中全屏查看表格时，顶部标题栏与关闭按钮可能被官方界面遮挡的问题：手机端打开全屏表格时自动隐藏原生顶部和底部栏、收起输入法与编辑工具栏并禁止误触侧栏滑动，全屏顶栏与卡片也会自动避开状态栏、刘海安全区与窗口悬浮控件。",
  "en": "### Fixed\n- Fixed an issue where fullscreen tables could be covered by Obsidian 1.16+ UI: mobile native top and bottom bars now hide automatically, active editors blur to dismiss the soft keyboard and toolbar, sidebar edge-swipe gestures are suppressed, and the fullscreen header and close button stay clear of status bars, screen cutouts, and window overlay controls."
 },
 {
  "version": "0.67.0",
  "date": "2026-12-28",
  "zh": "### 改进\n- 支持 4 行及更多表头：整表菜单的「表头行数」现提供 `0`～`5`（超过 5 行时额外显示当前行数），注释支持 `0` 或 ≥ 2 的任意整数（至少留一行数据）。在 5 行表头内继续插行时，表头行数和合并区域能正常保存并回读，不再退回 1 行。",
  "en": "### Improved\n- Support 4 or more header rows: the **Header rows** row in the table menu now offers `0`–`5` (and shows the current count when a table has more than 5), and comments accept any integer `head >= 2` (or `0` for no header) while leaving at least one data row. Inserting rows inside a 5-row header now preserves the header count and merges cleanly instead of reverting to 1 on reload."
 },
 {
  "version": "0.66.0",
  "date": "2026-12-27",
  "zh": "### 新增\n- 支持选中连续多行后整体上下拖动调整顺序（#41）：选中多行数据行后，按住任意选中行的行手柄即可整体拖动（桌面端与触屏均可用），单元格样式、行高与块内合并单元格随行移动，放下后保留多行选区，且支持单次撤销与重做。\n\n### 修复\n- 修正多行表头和合计行的拖动边界，表头和合计行不再被误拖或越界拖入；当表格处于搜索筛选状态，或移动会拆开跨界合并单元格时，会阻止移动并提示原因，拖过其他纵向合并单元格时会自动吸附到合并区域外沿。",
  "en": "### Added\n- Move multiple selected rows together (#41): after selecting consecutive data rows, drag the row handle of any selected row up or down to reorder the whole block at once (works with mouse and touch). Cell styles, row heights, and merged cells inside the selection move with their rows, the multi-row selection stays intact after dropping, and the whole move can be undone or redone in one step.\n\n### Fixed\n- Fixed row-drag boundaries for tables with multi-row headers or a total row so header and total rows cannot be dragged or crossed, and protected active row search and vertical merges that cross the selection boundary with a notice (dropping over other vertical merges snaps cleanly to their outer edge)."
 },
 {
  "version": "0.65.0",
  "date": "2026-12-27",
  "zh": "### 新增\n- 设置页新增「显示右上角『全屏查看』按钮」开关（默认开启，#42）：关掉后不再在表格右上角显示「全屏查看」按钮（桌面端和手机端均生效），仍可从表格左上角菜单顶部的「全屏查看」打开。只改显示，不往笔记写入任何内容。\n\n### 修复\n- 修复公式列和汇总行单元格无法保留外层行内格式（如 `Ctrl/⌘B` 加粗，#43）的问题。\n- 兼容新版 Obsidian（1.16+），修复表格内执行「插入脚注」未被接管导致脚注插到表格外正文的问题。",
  "en": "### Added\n- Added a **Show top-right full-screen button** setting (on by default, #42): turn it off to hide the top-right full-screen button on tables (on both desktop and mobile) while keeping **View full screen** in the top-left table menu. Display only — nothing is written to your notes.\n\n### Fixed\n- Formula columns and total row cells now preserve outer inline formatting (such as bold via `Ctrl/⌘B`, #43).\n- Adapted to newer Obsidian versions (1.16+) so running **Insert footnote** inside a table inserts the footnote in the cell instead of outside the table in the note body."
 },
 {
  "version": "0.64.3",
  "date": "2026-12-24",
  "zh": "### 修复\n- 修复文档只有一张超屏表格且位于首行时，打开或重新打开笔记视口会直接跳到表格中后部而非停在顶部标题位置的问题；长表和宽表打开时均停留在标题与表格顶部，不再出现竖向误跳或横向误右滚。",
  "en": "### Fixed\n- Fixed an issue where opening or reopening a note that starts on the first line with a single table taller than the viewport jumped straight to the lower part of the table instead of staying at the note title. Both tall and wide tables now open cleanly at the top without unwanted vertical or horizontal scrolling."
 },
 {
  "version": "0.64.2",
  "date": "2026-12-24",
  "zh": "### 修复\n- 修复手机端开启【界面】→【悬浮导航】（以及固定顶栏自动隐藏后恢复显示）时，宽表与窄表的表头吸顶与顶部导航按钮重叠的问题，兼容实时预览与阅读视图。\n- 修复在 Obsidian 1.16 及以上版本中看大图时，按钮可能被官方界面遮挡的问题：手机端开启原生界面时自动隐藏顶部和底部原生栏，Windows/Linux 下关闭和旋转按钮会自动避开标题栏与窗口控制按钮，并修正标题栏偏移下的缩放定位。",
  "en": "### Fixed\n- Fixed an issue where sticky table headers overlapped the top navigation buttons on mobile when floating navigation (or auto-hide fixed navigation) was enabled, for both wide and narrow tables in Live Preview and Reading view.\n- Fixed an issue where image viewer buttons could be covered by Obsidian 1.16+ UI: native top and bottom bars now hide automatically on mobile when native interface is enabled, close and rotate buttons clear the titlebar and window controls on Windows and Linux, and zoom/double-click positioning stays aligned when offset below the titlebar."
 }
];

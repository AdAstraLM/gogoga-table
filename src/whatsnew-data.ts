// 构建时由 scripts/gen-whatsnew.mjs 从 CHANGELOG 生成，别直接改
export const WHATS_NEW: { version: string; date: string; zh: string; en: string }[] = [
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
 },
 {
  "version": "0.64.1",
  "date": "2026-12-23",
  "zh": "### 修复\n- 修复手机端宽表格上下滚动时表头吸顶可能失效或被状态栏遮挡的问题；横向冻结列、实时预览与阅读视图均保持正常。",
  "en": "### Fixed\n- Fixed an issue where sticky table headers on wide tables could fail to stick or sit behind the status bar when scrolling vertically on mobile, while keeping frozen columns working in both Live Preview and Reading view."
 },
 {
  "version": "0.64.0",
  "date": "2026-12-23",
  "zh": "### 新增\n- 支持导出表格为 CSV 文件：在整表菜单点「导出为 CSV」，或从命令面板执行「导出当前表格为 CSV」，会在笔记同目录保存带 UTF-8 BOM 的 `.csv` 文件（重名自动递增，桌面端和手机端都可用）。保留全部行列以及合并、公式和合计的显示值，加密格子统一导出为 `••••••`，不会泄露明文。\n- 设置页新增「表头吸顶」（默认开启）和「默认冻结第一列」（默认关闭）两个纯显示开关，不往笔记写入任何标记；单张表显式设置过冻结列时，以该表为准。\n\n### 改进\n- 在手机和平板上，长按单元格里的链接可打开单元格菜单（顶部提供「编辑单元格」），也可以按住继续拖动框选多个格子，不再误触跳转或弹出系统链接菜单；轻点链接仍照常打开。\n\n### 修复\n- 修复触屏上轻点列手柄或行手柄打开菜单时，同一次点击可能误触发菜单命令的问题，并让菜单避开手柄位置弹出。\n- 修复手动调过行高的表格（包括多图表格和第 1 列）拖动列宽边线时无法正常缩窄的问题；图片仍随行高和列宽等比缩小，未调列宽时继续保持自动列宽，且与阅读视图一致。",
  "en": "### Added\n- Export tables to CSV: choose **Export as CSV** from the table menu or run **Export table as CSV** from the command palette to save a UTF-8 BOM `.csv` file next to the note (numbered automatically if the name already exists; works on desktop and mobile). All rows and columns are exported with displayed values for merged, formula and total cells, while encrypted cells are exported as `••••••` without exposing plaintext.\n- Added **Sticky table header** (on by default) and **Freeze first column by default** (off by default) display settings. Nothing is written to your notes, and per-table freeze settings take priority.\n\n### Improved\n- On phones and tablets, long-pressing a link in a cell now opens the cell menu (with **Edit cell** at the top) and lets you drag to select multiple cells, without opening the link or the system link menu. A short tap still opens the link as before.\n\n### Fixed\n- Tapping a column or row handle on touch screens no longer triggers a command in the newly opened menu during the same tap, and the menu opens clear of the handle.\n- Fixed an issue where dragging column borders could not narrow columns in tables with manually resized rows (including tables with multiple images and the first column). Images still scale down proportionally, automatic widths stay intact until resized, and Live Preview matches Reading view."
 },
 {
  "version": "0.63.0",
  "date": "2026-12-22",
  "zh": "### 改进\n- 手动调小行高时，单元格里的图片会等比缩小，完整显示。原有列宽、图片链接和嵌入宽度设置保持不变。\n- 单元格现在能按 `<font color>` 和 `<font style>` 显示文字颜色。颜色格式只读，保留原始 Markdown，也不会再把颜色值误认成 `#标签`。\n\n### 修复\n- 修复了运行中更新或重载插件后，笔记被外部程序清空时可能不弹出恢复提示的问题。",
  "en": "### Improved\n- When you make a row shorter, images in its cells scale down proportionally to show the whole image. The column width, image links and embed width settings stay unchanged.\n- Cells now display text colors from `<font color>` and `<font style>` as read-only formatting. The original Markdown stays intact, and color codes no longer appear as tags.\n\n### Fixed\n- After a plugin update or reload while the app was running, the recovery prompt could fail to appear if another app emptied a note."
 },
 {
  "version": "0.62.0",
  "date": "2026-12-21",
  "zh": "### 新增\n- 在实时预览或源码模式下，右键点正文并选「插入表格」，就能在网格上选择行数和列数。\n- 在整表菜单打开「显示列」，可以集中勾选要显示的列，也可以恢复全部。隐藏列竖线默认显示，可以在插件设置里关闭，之后仍能从清单恢复列。\n\n### 改进\n- 列菜单把五种合计方式排成一行图标，支持悬停提示和键盘选择。已经设置合计的列会多一个「不合计」图标。\n- 「表格默认撑满正文宽度」设置说明了怎样拖动列间分隔线来调整宽度比例，以及怎样用外侧手柄调整整表宽度并退出撑满。",
  "en": "### Added\n- In Live Preview or Source mode, right-click in a note and choose **Insert table**. Pick the number of rows and columns from the grid.\n- Open **Visible columns** from the table menu to choose which columns to show or restore all columns. The hidden column markers are shown by default. You can turn them off in the plugin settings and restore columns from the checklist.\n\n### Improved\n- The column menu puts all five totals in one row, with tooltips and keyboard controls. An icon to clear the total appears when the column has one.\n- The default table width setting explains how to adjust column proportions with the dividers and how to exit fill mode with the outer width handle."
 }
];

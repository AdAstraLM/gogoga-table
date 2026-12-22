// 构建时由 scripts/gen-whatsnew.mjs 从 CHANGELOG 生成，别直接改
export const WHATS_NEW: { version: string; date: string; zh: string; en: string }[] = [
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
 },
 {
  "version": "0.61.1",
  "date": "2026-12-19",
  "zh": "### 修复\n- 修复 Android 旧版 WebView（包括 WebView 87）里表格只显示表头、表身被遮住的问题（#39）。",
  "en": "### Fixed\n- Table body rows stay visible on older Android WebViews, including WebView 87 (#39)."
 },
 {
  "version": "0.61.0",
  "date": "2026-12-17",
  "zh": "### 新增\n- 看大图时能临时旋转（gogoga-image#16）：右上角关闭按钮左边多了旋转按钮，点一下顺时针转 90°，转过以后照样能缩放、拖动。只是看的时候转，不改图片文件；切到别的图或关掉就恢复。\n\n### 改进\n- 状态列：编辑时用鼠标点下拉里的选项，直接保存并退出编辑，还选着这一格，和日期列点日历一样。键盘选的步骤不变（Enter 选中，再按 Enter 完成）；多选列点完还能接着挑。\n- 鼠标移到下拉选项上有高亮。\n- 手机和平板上看大图（gogoga-image#16）：左右切换的箭头移到底部、「3 / 7」的两边，不再压在图片上；图片会让开底部这一条。正在打字时打开大图，会先收起键盘和编辑工具条，免得盖住箭头。\n- 看大图时，在按钮上按下、挪到按钮外面再松手，不会再把大图关掉。\n\n### 修复\n- 开着「编辑格子时直接显示格式」时，状态列选中一项后（微信群反馈）下拉列表马上又弹出来、停在第一项，再按 Enter 就换成了第一项。现在选完列表就关掉，存的是选中的那一项。\n- 状态列：格子里已经有值时，进编辑后直接按 Enter 或 Tab，会换成下拉里的第一项；把一个选项的名字打完整再按 Enter 也一样。现在下拉默认高亮格子里现在的值，不挑别的就保持原样。",
  "en": "### Added\n- Rotate an image while viewing it large (gogoga-image#16): a new button to the left of the close button turns it 90° clockwise per click, and you can still zoom and drag it afterwards. This only affects the current view: the image file isn't changed, and the rotation resets when you switch images or close the viewer.\n\n### Improved\n- Status columns: clicking an option in the dropdown now saves it and finishes editing right away, with the cell still selected, just like clicking a day in a date column. Choosing with the keyboard works as before (Enter picks, Enter again finishes), and multi-select columns still stay open so you can keep picking.\n- Options in the dropdown are highlighted as you move the mouse over them.\n- Viewing images large on phones and tablets (gogoga-image#16): the previous / next arrows are now at the bottom, on either side of \"3 / 7\", so they no longer sit on top of the image, and the image stays clear of that strip. If you were typing when you opened the image, the keyboard and editing toolbar are put away first so they don't cover the arrows.\n- Pressing a button in the image viewer and releasing outside it no longer closes the viewer.\n\n### Fixed\n- With \"Show formatting while editing a cell\" on, choosing an option in a status column (group chat feedback) made the dropdown pop up again with the first option highlighted, so pressing Enter replaced your choice with the first option. The dropdown now stays closed and your choice is saved.\n- Status columns: pressing Enter or Tab right after starting to edit a cell that already had a value replaced it with the first option in the dropdown, and so did typing an option's full name and pressing Enter. The dropdown now starts on the cell's current value, so it stays as it is unless you pick another one."
 },
 {
  "version": "0.60.0",
  "date": "2026-12-17",
  "zh": "### 改进\n- 表注以「注:」「注：」或「Note:」开头、写了好几行时，第二行起悬挂缩进（B 站反馈）：第二行起（连同第一行太长折下来的部分）和第一行「注:」后面的字对齐，不再顶到「注」字底下。实时预览、阅读视图都是这样，表格居中时也一样。只有一行的表注、不是这样开头的表注和以前一样。",
  "en": "### Improved\n- Table notes that start with \"注:\", \"注：\" or \"Note:\" and run over several lines now hang-indent (Bilibili feedback): the second line onward, and any wrapped part of the first line, starts under the text after \"Note:\" instead of under \"Note:\" itself. Works in live preview and reading view, with centered tables too. One-line notes, and notes that don't start this way, look the same as before."
 },
 {
  "version": "0.59.1",
  "date": "2026-12-17",
  "zh": "### 改进\n- 大表格切到阅读视图更快：1000 行 × 20 列的表画出来以后，不再让页面多排四遍版，稳定下来大约快 0.3 秒。滚动、改窗口大小时也少排几遍。\n\n### 修复\n- 笔记改名、移到别的文件夹以后，里面的表格还在用旧名字（微信群反馈）：全屏查看顶上的标题还是旧的（比如「未命名」），格子里的脚注不再显示成上标、点了不跳，阅读视图里能编辑时改格子存不进笔记。现在表格跟着笔记现在的名字走。",
  "en": "### Improved\n- Big tables open faster in reading view: a 1000 × 20 table no longer makes the page re-lay itself out four extra times right after it's drawn, so it settles about 0.3 seconds sooner. Scrolling and window resizes also skip some of that work.\n\n### Fixed\n- After renaming or moving a note, its tables kept using the old name (group chat feedback): the full-screen view showed the old title (such as \"Untitled\"), footnotes in cells stopped showing as superscripts and didn't jump when clicked, and in an editable reading view, edits to cells weren't saved to the note. Tables now follow the note's current name."
 },
 {
  "version": "0.59.0",
  "date": "2026-12-16",
  "zh": "### 新增\n- 隐藏列（微信群反馈）：列菜单里「隐藏这一列」，选着几列时右键「隐藏这几列」。隐藏的列在表格里不显示，左右两列挨在一起，表头那条边线上留一个小标记，点一下就显示回来；有隐藏列时表格菜单里还有「显示全部列」。只是不显示，格子里的内容都还在笔记里，公式、合计照常算；方向键、Tab、选区、粘贴、填充都会跳过隐藏的列。旧版本、没装插件时照样显示全部列。\n- 卡片视图里单击图片就能看大图（#38）：封面和字段里的图都行，左右切换按卡片顺序，只读、触屏也能用。\n\n### 改进\n- 只读的表格（阅读视图默认就是）单击格子里的图片就打开看大图，能左右切换这张表里的图，不再走 Obsidian 自带的看图。图片包在链接里时照旧打开链接；能编辑的表格还是单击选中格子、双击看大图。看大图时左右切换只包括看得见的格子里的图。\n\n### 变更\n- 补充 0.58.0 的说明：升级前就点过「撑满」的表格，还不会跟着页面宽度变。在表格菜单的列宽里再点一次「撑满」，之后就会跟着页面放大缩小。",
  "en": "### Added\n- Hide columns (group chat feedback): **Hide this column** in the column menu, or right-click a selection that spans several columns and choose **Hide these columns**. Hidden columns aren't drawn and the columns on either side sit together; a small mark on that header border shows them again with one click, and the table menu gets **Show all columns** while any are hidden. Only the display changes: the cells stay in the note, and formulas and totals still count them. Arrow keys, Tab, selections, paste and fill skip hidden columns. Older versions, and Obsidian without the plugin, show every column.\n- Click an image in card view to open it large (#38): cover and field images both work, left/right steps through them in card order, and it works read-only and on touch.\n\n### Improved\n- In a read-only table (reading view is read-only by default), a single click on an image in a cell opens it large, and you can step through the table's images; Obsidian's own image zoom no longer opens instead. Images inside links still follow the link; editable tables keep click to select and double-click to view. Stepping through images only includes images in cells you can see.\n\n### Changed\n- A note on 0.58.0: tables you set to **Fit** before updating don't follow the page width yet. Choose **Fit** once more (under Widths in the table menu) and they'll grow and shrink with the page from then on."
 },
 {
  "version": "0.58.0",
  "date": "2026-12-16",
  "zh": "### 改进\n- 点过「撑满」（表格菜单里的列宽）的表格会一直跟着页面宽度铺满（微信群反馈）：换大屏、开关侧栏时各列一起放大缩小，不再停在原来的像素宽度、缩在左边。表格注释里会记一个 `\"fit\":1`；像素列宽照样存着，旧版本、别的设备打开还和以前一样。没点过撑满的表格不受影响。\n- 撑满的表格拖列宽时表格还是铺满：只在这条线两边的两列之间挪。拖最右边那条线是改整张表的宽度，会取消撑满。双击列边让这一列按内容定宽，别的列分剩下的；「设置列宽…」也保持总宽不变。\n- 列宽选「自动」「平均」或者锁定列宽，会取消撑满。设置里开着「表格默认撑满页面宽度」时，拖还没设过列宽的表格，也会保持撑满。",
  "en": "### Improved\n- Tables set to **Fit** (under Widths in the table menu) now keep filling the page when it gets wider or narrower (group chat feedback): on a bigger screen, or when you open or close the sidebars, the columns grow or shrink together instead of staying at their old pixel widths. The table remembers this in its comment (`\"fit\":1`); the pixel widths are still saved, so older versions and other devices show it as before. Tables you haven't set to Fit are unchanged.\n- Dragging a column border in a Fit table keeps the table filling the page: only the two columns next to the border change. Dragging the rightmost border sets the table's own width and turns Fit off. Double-clicking a border fits that column to its content and the other columns share the rest; **Set column width…** keeps the total width the same too.\n- Choosing **Auto** or **Even** widths, or locking column widths, turns Fit off. With **Tables fill the page width** on in settings, dragging a column in a table that has no widths yet also keeps it filling the page."
 },
 {
  "version": "0.57.0",
  "date": "2026-12-16",
  "zh": "### 修复\n- 表格在笔记第一行时上面加不了字（B 站反馈）：在表头按 ↑ 会在表格上面补一行，光标放进去，接着打字就行。\n\n### 改进\n- 删表格更顺手（B 站反馈）：在表格下一行的行首按 Backspace（或上一行行尾按 Delete），整张表先被选中、标成红框，再按一次就删掉，⌘Z 能撤回。以前这样按会把那一行接进表格，把表格改坏。全选格子按 Backspace 先清空，格子都空了再按一次也会删表。",
  "en": "### Fixed\n- You couldn't add text above a table on the first line of a note: pressing ↑ in the header row now adds a line above the table and puts the cursor there.\n\n### Improved\n- Deleting a table is easier: press Backspace at the start of the line below a table (or Delete at the end of the line above) to select the whole table, shown with a red frame; press it again to delete the table (⌘Z undoes). This used to join that line into the table and break it. With all cells selected, Backspace first clears them; pressing it again on an empty table deletes it."
 }
];

/** 格式栏默认开关与常用颜色（纯逻辑模块，无 obsidian 依赖，便于单测直接验证） */
export const DEFAULT_FORMAT_BAR = true;
/** 格式栏的颜色：和 gogoga Mind Map 的默认「常用文字颜色 / 荧光笔颜色」一样 */
export const FORMAT_TEXT_COLORS = ["#e03e3e", "#2f80ed", "#27ae60"];
export const FORMAT_HIGHLIGHT_COLORS = ["#ffd43b99", "#69db7c99", "#ff8fab99"];

/** 决定编辑格子选中文字时是否返回格式栏颜色：设置开启或在脑图备注实时编辑框内始终返回 */
export function resolveFormatColors(formatBar: boolean, inMindMapNoteLive: boolean): { text: string[]; highlight: string[] } | null {
  return formatBar || inMindMapNoteLive ? { text: FORMAT_TEXT_COLORS, highlight: FORMAT_HIGHLIGHT_COLORS } : null;
}

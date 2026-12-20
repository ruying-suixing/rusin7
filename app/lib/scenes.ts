import type { TranslationKey } from "~/lib/i18n";

export interface SceneDefinition {
  /** 页面内锚点，同时也是 URL hash（不含 #） */
  id: string;
  labelKey: TranslationKey;
}

/** 首页各整屏场景，按页面中的先后顺序排列。 */
export const pageScenes = [
  { id: "home", labelKey: "navHome" },
  { id: "project", labelKey: "projectsTitle" },
  { id: "website", labelKey: "websitesTitle" },
  { id: "contact", labelKey: "contactTitle" },
] as const satisfies readonly SceneDefinition[];

/**
 * 与 app.css 中 `.deck-mode` 的规则以及 root.tsx 的预注入脚本保持一致。
 * 只在桌面、精确指针、窗口足够高且未开启“减少动态效果”时启用整屏翻页。
 */
export const deckMediaQuery =
  "(min-width: 1024px) and (min-height: 700px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

/** 彩蛋开始时通知翻页控制器立即退回普通文档流。 */
export const DECK_SUSPEND_EVENT = "ikaleio:deck-suspend";

import { siteConfig } from "~/config";

export type Language = "zh" | "en";

export const defaultLanguage: Language = "zh";

export const languageCookie = "lang";

export const htmlLang: Record<Language, string> = { zh: "zh-CN", en: "en" };

export function parseLanguageCookie(cookieHeader: string | null): Language {
  const value = cookieHeader
    ?.split(";")
    .map((part) => part.trim().split("="))
    .find(([name]) => name === languageCookie)?.[1];
  return value === "zh" || value === "en" ? value : defaultLanguage;
}

export const translations = {
  zh: {
    heroName: siteConfig.name.zh,
    heroTitle: "学生 / 独立开发者",
    heroBio: "来自中国的初中生，OIer，喜欢开发网站。",
    heroStack: "TypeScript / React / Bun / Docker / Python",
    backgroundContour: "等高线",
    backgroundDots: "点阵",
    backgroundSwitchToDots: "切换为点阵背景",
    backgroundSwitchToContour: "切换为等高线背景",
    themeLight: "浅色",
    themeDark: "深色",
    themeSwitchToLight: "切换为浅色主题",
    themeSwitchToDark: "切换为深色主题",
    languageSwitchToEnglish: "切换为英文",
    languageSwitchToChinese: "切换为中文",
    navHome: "首页",
    sceneNavLabel: "页面导航",
    scrollHint: "向下滚动翻页",
    projectsTitle: "项目",
    projectsSubtitle: "近期开源项目",
    websitesTitle: "网站",
    websitesSubtitle: "常用的站点与作品",
    websiteRecommended: "推荐",
    contactTitle: "联系我",
    contactSubtitle: "欢迎通过以下方式找到我",
    contactGithub: "GitHub",
    contactLuogu: "洛谷",
    contactTelegram: "Telegram",
    contactEmail: "邮箱",
    madeWith: "用 ❤ 构建",
  },
  en: {
    heroName: siteConfig.name.en,
    heroTitle: "Student / Indie Developer",
    heroBio:
      "A middle school student from China, an OIer who loves web development.",
    heroStack: "TypeScript / React / Bun / Docker / Python",
    backgroundContour: "Contours",
    backgroundDots: "Dots",
    backgroundSwitchToDots: "Switch to dot background",
    backgroundSwitchToContour: "Switch to contour background",
    themeLight: "Light",
    themeDark: "Dark",
    themeSwitchToLight: "Switch to light theme",
    themeSwitchToDark: "Switch to dark theme",
    languageSwitchToEnglish: "Switch to English",
    languageSwitchToChinese: "Switch to Chinese",
    navHome: "Home",
    sceneNavLabel: "Page sections",
    scrollHint: "Scroll to turn the page",
    projectsTitle: "Projects",
    projectsSubtitle: "Recent open-source work",
    websitesTitle: "Websites",
    websitesSubtitle: "Sites and work I use often",
    websiteRecommended: "Featured",
    contactTitle: "Contact",
    contactSubtitle: "Feel free to reach out",
    contactGithub: "GitHub",
    contactLuogu: "洛谷",
    contactTelegram: "Telegram",
    contactEmail: "Email",
    madeWith: "Built with ❤",
  },
} as const;

export type TranslationKey = keyof (typeof translations)["zh"];

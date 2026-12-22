const githubUsername = "ruying-suixing";
const telegramHandle = "";
const luoguUID = "1620655";

/** 顶部账号标识是否已填写；空字符串或纯空白都视为未配置。 */
export const isAccountConfigured = (value: string) => value.trim().length > 0;

/** 需要跟随界面语言切换的文案 */
export interface LocalizedText {
  zh: string;
  en: string;
}

export interface WebsiteItem {
  /** emoji / 文字，或以 http(s)://、/、data: 开头的图片地址 */
  icon: string;
  /** 站名；字符串对所有语言通用，LocalizedText 会随界面语言切换 */
  name: string | LocalizedText;
  /** 简介；字符串对所有语言通用，LocalizedText 会随界面语言切换 */
  description: string | LocalizedText;
  /** 点击卡片时打开的网址 */
  url: string;
  /** true 时突出显示并放大 */
  recommended?: boolean;
}

// 手动配置的网站列表。
const websites: WebsiteItem[] = [
  {
    icon: "https://blog.rusin7.com/favicon.ico",
    name: { zh: "如形の博客", en: "Rusin's Blog" },
    description: {
      zh: "我的博客，主题改自 axi。",
      en: "My blog, with a theme adapted from axi.",
    },
    url: "https://blog.rusin7.com",
    recommended: true,
  },
  {
    icon: "https://note.rusin7.com/favicon.ico",
    name: { zh: "如形の笔记", en: "Rusin's Notes" },
    description: {
      zh: "真正随心记笔记的网站，开源，由团队开发。",
      en: "A truly free-form note-taking site, open source and built by a team.",
    },
    url: "https://note.rusin7.com",
    recommended: true,
  },
  {
    icon: "https://statu.rusin7.com/favicon.ico",
    name: { zh: "检测 - 如形の小站", en: "Status" },
    description: {
      zh: "前端展示部分站点运行情况，这个主页也在这里检测。",
      en: "Status of some of my sites, including this one.",
    },
    url: "https://statu.rusin7.com",
  },
  {
    icon: "https://board.rusin7.com/favicon.ico",
    name: { zh: "绘画 - 如形の小站", en: "Drawing Board" },
    description: {
      zh: "用于打草稿。",
      en: "A quick drawing board for rough sketches.",
    },
    url: "https://board.rusin7.com/",
  },
  {
    icon: "https://cover.rusin7.com/favicon.svg",
    name: { zh: "封面 - 如形の小站", en: "Cover Maker" },
    description: {
      zh: "为你的文章制作精美封面。",
      en: "Polished cover images for your articles.",
    },
    url: "https://cover.rusin7.com/",
  }
];

// Single source of truth for site identity and external links.
// Keep public/manifest.webmanifest in sync when changing the name or theme.
export const siteConfig = {
  name: {
    zh: "如形",
    en: "Rusin",
  },
  // 浏览器标签页标题，按语言各配一份；留空则回退到 name。
  title: {
    zh: "如形の小站",
    en: "Rusin's home",
  },
  nav: {
    // 左上角导航栏文字，按语言各配一份；可以和 name 不同。
    label: {
      zh: "如形の主页",
      en: "Rusin's Home",
    },
  },
  email: "haoxuanzhang2014@outlook.com",
  avatar: "/images/avatar.jpg",
  github: {
    username: githubUsername,
    url: `https://github.com/${githubUsername}`,
  },
  telegram: {
    handle: telegramHandle,
    url: `https://t.me/${telegramHandle}`,
  },
  luogu: {
    uid: luoguUID,
    url: `https://www.luogu.com.cn/user/${luoguUID}`,
  },
  projects: {
    limit: 6,
    cacheTtlMs: 60 * 60 * 1000,
  },
  websites,
} as const;

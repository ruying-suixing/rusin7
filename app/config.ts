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
  /** 站名 */
  name: string;
  /** 简介 */
  description: string;
  /** 点击卡片时打开的网址 */
  url: string;
  /** true 时突出显示并放大 */
  recommended?: boolean;
}

// 手动配置的网站列表。下面是示例数据，请替换成自己的网站。
const websites: WebsiteItem[] = [
  {
    icon: "https://blog.rusin7.com/favicon.ico",
    name: "如形の博客",
    description: "我的博客，主题改自 axi。",
    url: "https://blog.rusin7.com",
    recommended: true,
  },
  {
    icon: "https://note.rusin7.com/favicon.ico",
    name: "如形の笔记",
    description: "真正随心记笔记的网站，开源，由团队开发。",
    url: "https://note.rusin7.com",
    recommended: true,
  },
  {
    icon: "https://statu.rusin7.com/favicon.ico",
    name: "检测 - 如形の小站",
    description: "前端展示部分站点运行情况，这个主页也在这里检测。",
    url: "https://statu.rusin7.com",
  },
  {
    icon: "https://board.rusin7.com/favicon.ico",
    name: "绘画 - 如形の小站",
    description: "用于打草稿。",
    url: "https://board.rusin7.com/",
  },
  {
    icon: "https://cover.rusin7.com/favicon.svg",
    name: "封面 - 如形の小站",
    description: "为你的文章制作精美封面。",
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

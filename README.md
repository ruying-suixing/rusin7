# rusin7 · 如形の小站

如形（Rusin）的个人主页：React Router 7（构建时预渲染，全静态）+ Tailwind CSS + framer-motion + WebGL2 背景，部署在 Vercel。

- 首页：Hero、GitHub 置顶项目、手动配置的网站、联系方式
- 中英双语，静态 HTML 默认中文，客户端恢复 cookie 偏好
- 明暗主题，首屏无闪烁
- 桌面端整屏翻页（类 liushen.fun 场景过渡），锚点 `#home` / `#project` / `#website` / `#contact` 与顶部导航、右下角进度联动；移动端与 reduced-motion 回退原生滚动
- WebGL2 点阵 / 等高线背景（默认点阵，移植自 lgzip-clone 首页），右上角可切换，支持 reduced-motion 与移动端降帧
- 联系区底部的肥皂泡掉落效果：到达页面底部时错峰落下、触底回弹并停在底边，离开时挤压缩放，适配明暗主题与移动端

## 快速开始

需要 Node.js 20+ 和 [Bun](https://bun.sh/)。依赖安装、开发、构建都以 Bun 为准（仓库自带 `bun.lockb`）。

```bash
bun install
cp .env.example .env   # Windows PowerShell: Copy-Item .env.example .env
```

编辑 `.env`，填入 GitHub token：

```dotenv
GITHUB_TOKEN=ghp_xxxxxxxxxxxxxxxxxxxx
```

然后启动：

```bash
bun run dev            # http://localhost:3000
```

`bun run dev` 和 `bun run build` 都会读取项目根目录的 `.env`（Bun 会自动加载；`dev-server.js` 也实现了加载逻辑）。已经存在的 shell 环境变量优先级更高，不会被 `.env` 覆盖。

### 获取 GITHUB_TOKEN

用于在构建时读取 GitHub 主页的置顶仓库，只需要读公开数据：

1. GitHub → Settings → Developer settings → Personal access tokens → **Tokens (classic)**
2. Generate new token，**不勾选任何 scope**，过期时间可选 No expiration
3. 把 token 填进 `.env` 的 `GITHUB_TOKEN`

如果本机安装了 GitHub CLI，也可以直接取用：

```bash
gh auth token
```

## 环境变量

| 变量 | 必需 | 说明 |
| --- | --- | --- |
| `GITHUB_TOKEN` | 建议 | 构建时读取 GitHub 置顶仓库；缺失或失效时静态页面不显示「项目」区，其余页面正常 |
| `PORT` | 否 | 本地开发端口，默认 `3000` |

- 本地：写在 `.env`。`.env` 已被 `.gitignore` 忽略，不会提交到仓库。
- Vercel：在项目 Settings → Environment Variables 中添加 `GITHUB_TOKEN`，构建阶段即可读取。
- 一次性临时覆盖：

```bash
# bash / zsh
GITHUB_TOKEN=ghp_xxx bun run dev
```

```powershell
# Windows PowerShell
$env:GITHUB_TOKEN = "ghp_xxx"; bun run dev
```

## 常用命令

```bash
bun run dev        # 本地开发（Express + Vite middleware，SSR）
bun run typecheck  # react-router typegen + tsc
bun run build      # 预渲染首页并生成全静态 .vercel/output
```

> `bun run build` 通过 `scripts/build.js` 调用 React Router CLI，并优先使用 Bun 运行。原因：Node 24 在 Windows 上预渲染结束后退出时偶发 libuv 断言崩溃（`Assertion failed: !(handle->flags & UV_HANDLE_CLOSING)`），换用 Bun 运行可稳定通过。因此构建机需要安装 Bun。

`.github/workflows/ci.yml` 在 `push` / `pull_request` 时安装 Bun，并依次执行 `bun install --frozen-lockfile`、`bun run typecheck` 和 `bun run build`。CI 不配置 `GITHUB_TOKEN`，构建会跳过「项目」区，其他内容不受影响。

## 站点配置

### 身份与链接：`app/config.ts`

站点名称、邮箱、头像、GitHub、Telegram、洛谷和项目展示参数都集中在这里，组件和 GitHub 请求都从该文件读取：

```ts
const githubUsername = "ruying-suixing";
const telegramHandle = "";
const luoguUID = "1620655";

export const siteConfig = {
  name: {
    zh: "如形",
    en: "Rusin",
  },
  // 浏览器标签页标题，按语言各配一份；留空则回退到 name
  title: {
    zh: "如形の小站",
    en: "Rusin's home",
  },
  nav: {
    // 左上角导航栏文字，按语言各配一份；可以和 name 不同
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
  websites, // 手动配置的网站列表，见下方「网站展示」
} as const;
```

修改时注意：

| 配置 | 影响 | 还需要同步 |
| --- | --- | --- |
| `name.zh` / `name.en` | Hero 名称、头像 alt、页面描述、`title` 的回退值 | `public/manifest.webmanifest` 的 `name` / `short_name` |
| `title.zh` / `title.en` | 对应语言的浏览器标签页标题 | — |
| `nav.label.zh` / `nav.label.en` | 左上角导航栏文字（随语言切换） | — |
| `email` | 联系区邮箱链接 | — |
| `avatar` | Hero 头像 | 替换 `public/images/avatar.jpg` |
| `githubUsername` / `github.username` | 顶部社交栏与联系区的 GitHub 链接 + 置顶仓库查询 | — |
| `telegramHandle` / `telegram.handle` | 顶部社交栏与联系区的 Telegram 链接 | — |
| `luoguUID` / `luogu.uid` | 顶部社交栏与联系区的洛谷链接 | — |
| `projects.limit` | 最多展示几个置顶仓库 | — |
| `projects.cacheTtlMs` | 服务端内存缓存时长 | — |
| `websites` | 「网站」区卡片（含推荐高亮） | — |

`githubUsername`、`telegramHandle`、`luoguUID` 任一为空字符串（或仅含空白）时，顶部社交栏与底部联系区都会同步隐藏对应入口；全部为空时顶部社交栏整行收起。邮箱入口不受此设置影响。

### 文案：`app/lib/i18n.ts`

身份、简介、技术栈、各区块标题都在 `translations` 中，中英两份都要改。默认语言由 `defaultLanguage` 控制。

### 主题与字体

| 想改什么 | 位置 |
| --- | --- |
| 主色、背景、边框、圆角 | `app/app.css` 的 `:root` / `.dark` 变量，`tailwind.config.ts` 的映射 |
| 地址栏颜色 | `app/hooks/use-theme.tsx` 的 `themeColors` + `public/manifest.webmanifest` |
| 字体 | `tailwind.config.ts` 的 `fontFamily` + `app/root.tsx` 的 Google Fonts 链接 |
| 背景配色/性能（等高线、点阵） | `app/lib/shader.ts`、`app/components/shader-background.tsx` |

`themeColors` 必须和 `app.css` 里的 `--background` 保持一致，否则首屏主题色会和页面底色不一致。

右上角的背景按钮在点阵（默认）与等高线场之间切换，选择保存在浏览器 `localStorage` 的 `background-mode` 中；两个背景共用一套 WebGL 上下文和主题取色。

### 整屏翻页与锚点

- 桌面端（宽度 ≥ 1024px、高度 ≥ 700px、精确指针、未开启“减少动态效果”）在首帧前给 `<html>` 加上 `deck-mode`，四屏固定在满屏舞台内，按「上移揭开 → 顺流滑动 → 交叠切换」轮换过渡。
- 滚轮每次翻一屏；支持 `↑` / `↓`、`PageUp` / `PageDown`、`Space` / `Shift+Space`、`Home` / `End`，以及顶部导航和 `#home`、`#project`、`#website`、`#contact` 锚点。翻页结束后会短暂忽略触控板惯性，避免一次手势连翻多屏。
- 滚轮/键盘/手动 hash 变化通过 `history.replaceState` 同步地址栏 hash，点击导航锚点会新增历史记录，支持浏览器前进/后退；直接访问 `/#project` 或手动修改 hash 会定位到对应屏。内容高于视口时，滚轮先在屏内滚动，到边缘后再翻屏。
- 移动端、窗口高度不足或 reduced-motion 时退回普通文档流原生滚动，由 `app/components/scene-deck.tsx` 接管锚点平滑滚动与当前屏同步。页面滚动统一由该组件管理，因此 `root.tsx` 不挂载 React Router 的 `ScrollRestoration`。
- 新增/调整区块时同步更新 `app/lib/scenes.ts` 的 `pageScenes`，并保持各 `<section>` 的 `id`、`data-scene` 顺序一致；项目或网站列表为空时，`_index.tsx` 会自动过滤对应场景。

### 项目展示

「项目」区自动展示 GitHub 主页上**置顶（pinned）**的仓库。换展示内容只需去 GitHub 主页调整置顶，不用改代码。项目列表在**构建时**抓取并写入静态 HTML，所以调整置顶后需要重新运行 `bun run build` 或重新部署。`siteConfig.projects.cacheTtlMs` 只影响本地开发服务器内的缓存。

### 网站展示

「网站」区位于「项目」区下方，数据来自 `app/config.ts` 的 `siteConfig.websites`，完全手动配置。每项字段：

| 字段 | 说明 |
| --- | --- |
| `icon` | emoji / 文字，或以 `http(s)://`、`/`、`data:` 开头的图片地址 |
| `name` | 站名；`string` 对所有语言通用，`{ zh, en }` 随界面语言切换 |
| `description` | 简介，格式同 `name` |
| `url` | 卡片点击后打开的网址 |
| `recommended` | 可选；为 `true` 时卡片突出显示、放大，并在平板/桌面端跨两列 |

`name` 和 `description` 都支持字符串或 `{ zh, en }` 双语对象；现有站点均提供中英两套文案。网站区在 `sm` 为 2 列、`lg` 为 6 列轨道：推荐卡各跨 3 列、两张并排占满一行，普通卡各跨 2 列、三张并排占满一行；最后一行数量不足时自动居中。favicon 加载失败时会回退为站名首字（无文字时显示通用图标）。

数组留空即隐藏该区块；增删和调整顺序直接改数组，重新构建后生效。

### 底部泡泡效果

`app/components/footer-bubbles.tsx` 在进入「联系」场景且到达页面底部后，向固定底部层投放一批虹彩肥皂泡：它们错峰从上方落下、轻微摆动、触底回弹并停在底边，离开联系场景（或向上滚离底部）时挤压缩放成薄膜后清理。桌面整屏翻页与移动端原生滚动共用同一套逻辑，`prefers-reduced-motion: reduce` 下不渲染动画。泡泡层只做装饰（`aria-hidden`、`pointer-events: none`），不拦截链接点击或翻页滚轮；外观与高度集中在 `app/app.css` 的 `.bubble-fall-layer` / `.bubble-drop` 中。

### SEO

页面标题在 `app/routes/_index.tsx` 的 `meta` 中读取 `siteConfig.title[language]`，留空时回退到 `siteConfig.name[language]`；描述由 `siteConfig.name[language]` + 当前语言的 `heroTitle` 拼成。同时输出 Open Graph（`og:title`、`og:description`、`og:type`、`og:url`、`og:image`）、`twitter:card` 与 `canonical` 链接；站点地址固定为 `https://www.rusin7.com/`，`og:image` 使用该域名下的头像绝对地址。切换语言时，导航栏 label 与标签页标题都会同步更新。站点图标、manifest、字体预连接在 `app/root.tsx` 的 `links` 中。

## 项目结构

```
app/
  config.ts             站点身份与链接（唯一配置入口）
  root.tsx              HTML 骨架、主题/整屏模式预注入、语言 Provider
  routes/_index.tsx     首页 loader + 页面组装 + 场景舞台
  routes.ts             flatRoutes 路由表
  components/           hero / projects / websites / contact / nav / luogu-icon / shader / scene-deck / footer-bubbles
  hooks/                use-theme（localStorage）、use-language（cookie）
  lib/                  i18n 文案、scenes 场景与媒体查询、github.server.ts、shader GLSL
server/app.ts           仅本地开发使用的 Express SSR handler
dev-server.js           本地开发服务器（自动加载 .env）
scripts/build.js        构建包装（兼容 Bun + Windows 的预渲染）
react-router.config.ts  预渲染配置（prerender: ["/"]）
vercel/
  prepare.js            生成全静态 .vercel/output（不包含 functions）
  output/config.json    Build Output API 静态路由
.github/workflows/ci.yml  类型检查与构建 CI
```

新增页面：在 `app/routes/` 下创建文件即可，`flatRoutes()` 会自动注册。

## 部署到 Vercel

仓库使用 Vercel 的 [Build Output API](https://vercel.com/docs/build-output-api)，生产产物是**纯静态文件**，不部署 serverless function。没有 `vercel.json`，部署参数在 Vercel 项目面板中配置：

- Install Command：`bun install`
- Build Command：`bun run build`
- Environment Variables：`GITHUB_TOKEN`（构建阶段使用）
- Output Directory：不需要设置（使用 Build Output API）

`bun run build` 会先执行 React Router 构建并预渲染 `/`，然后由 `vercel/prepare.js` 把 `build/client` 复制到 `.vercel/output/static`。`build/server` 只用于构建期预渲染，不会部署。

## 常见问题

**「项目」区不显示**

- 构建时没有 `GITHUB_TOKEN`，或 token 无效/过期
- GitHub 主页没有置顶仓库
- 查看 `bun run build` 输出中的 `GITHUB_TOKEN is not set` 或 `GitHub API error`，修复后重新构建

**改了 GitHub 置顶但页面没更新**

项目列表在构建时抓取，重新运行 `bun run build` 或重新部署即可。生产环境没有运行时请求。

**语言没有按 cookie 恢复**

静态 HTML 默认使用中文；客户端 hydration 后会读取 `lang` cookie 并切换，因此英文用户可能看到短暂的中文闪烁。

**`.env` 没有生效**

使用 `bun run dev` 或 `bun run build`，Bun 会自动加载 `.env`；如果改用 npm/pnpm，需要自行设置 `GITHUB_TOKEN` 环境变量。

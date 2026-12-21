import type { Route } from "./+types/_index";
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import { useLoaderData } from "react-router";
import { siteConfig } from "~/config";
import { fetchPinnedRepos } from "~/lib/github.server";
import { translations } from "~/lib/i18n";
import { pageScenes } from "~/lib/scenes";
import { NavHeader } from "~/components/nav-header";
import { HeroSection } from "~/components/hero-section";
import { ProjectsSection } from "~/components/projects-section";
import { WebsitesSection } from "~/components/websites-section";
import { ContactSection } from "~/components/contact-section";
import { SceneMeter, SceneProvider } from "~/components/scene-deck";
import { ShaderBackground } from "~/components/shader-background";
import { FooterBubbles } from "~/components/footer-bubbles";
import type { BackgroundMode } from "~/lib/shader";

const BACKGROUND_STORAGE_KEY = "background-mode";

export function meta({ matches }: Route.MetaArgs) {
  const { language } = matches[0].data;
  const siteName = siteConfig.name[language];
  return [
    { title: siteConfig.title[language] || siteName },
    {
      name: "description",
      content: `${siteName} - ${translations[language].heroTitle}`,
    },
  ];
}

export async function loader() {
  const repos = await fetchPinnedRepos();
  return { repos };
}

export default function Index() {
  const { repos } = useLoaderData<typeof loader>();
  const [backgroundMode, setBackgroundMode] =
    useState<BackgroundMode>("dots");

  // 只把实际渲染出来的区块交给翻页导航，避免项目/网站为空时序号错位。
  const visibleScenes = useMemo(
    () =>
      pageScenes.filter((scene) => {
        if (scene.id === "project") return repos.length > 0;
        if (scene.id === "website") return siteConfig.websites.length > 0;
        return true;
      }),
    [repos.length]
  );

  // 首次访问默认点阵；只有用户主动切换过才恢复保存的背景。
  useEffect(() => {
    try {
      const stored = localStorage.getItem(BACKGROUND_STORAGE_KEY);
      if (stored === "isoline" || stored === "dots") {
        setBackgroundMode(stored);
      }
    } catch {
      // localStorage 不可用时保留默认点阵背景
    }
  }, []);

  const toggleBackgroundMode = useCallback(() => {
    setBackgroundMode((current) => {
      const next: BackgroundMode =
        current === "isoline" ? "dots" : "isoline";
      try {
        localStorage.setItem(BACKGROUND_STORAGE_KEY, next);
      } catch {
        // 无法持久化时仍允许本次会话切换
      }
      return next;
    });
  }, []);

  return (
    <SceneProvider scenes={visibleScenes}>
      <ShaderBackground mode={backgroundMode} />
      <FooterBubbles />
      <NavHeader
        backgroundMode={backgroundMode}
        onToggleBackground={toggleBackgroundMode}
      />
      <main className="relative z-10">
        <div
          className="scene-stage"
          data-scene-stage
          style={{ "--scene-count": visibleScenes.length } as CSSProperties}
        >
          <div className="scene-pin">
            <HeroSection />
            <ProjectsSection repos={repos} />
            <WebsitesSection />
            <ContactSection />
          </div>
        </div>
      </main>
      <SceneMeter />
    </SceneProvider>
  );
}

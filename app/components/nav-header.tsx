import { motion, useScroll, useTransform } from "framer-motion";
import { siteConfig } from "~/config";
import { useTheme } from "~/hooks/use-theme";
import { useLanguage } from "~/hooks/use-language";
import { useSceneNav } from "~/components/scene-deck";
import type { BackgroundMode } from "~/lib/shader";
import { Sun, Moon, Languages, LayoutGrid, Waves } from "lucide-react";

interface NavHeaderProps {
  backgroundMode: BackgroundMode;
  onToggleBackground: () => void;
}

export function NavHeader({
  backgroundMode,
  onToggleBackground,
}: NavHeaderProps) {
  const { isDark, toggleTheme } = useTheme();
  const { language, toggleLanguage, t } = useLanguage();
  const { scenes, activeIndex } = useSceneNav();
  const { scrollY } = useScroll();

  // 三个按钮都展示“点击后会切换到的状态”，而不是当前状态。
  const nextBackground =
    backgroundMode === "isoline" ? "dots" : "isoline";
  const backgroundTargetLabel = t(
    nextBackground === "dots" ? "backgroundDots" : "backgroundContour"
  );
  const backgroundTargetAction = t(
    nextBackground === "dots"
      ? "backgroundSwitchToDots"
      : "backgroundSwitchToContour"
  );
  const themeTargetLabel = t(isDark ? "themeLight" : "themeDark");
  const themeTargetAction = t(
    isDark ? "themeSwitchToLight" : "themeSwitchToDark"
  );
  const languageTargetAction = t(
    language === "zh" ? "languageSwitchToEnglish" : "languageSwitchToChinese"
  );

  const headerOpacity = useTransform(scrollY, [0, 100], [0, 0.8]);
  const headerBlur = useTransform(scrollY, [0, 100], [0, 12]);

  const backgroundColor = useTransform(
    headerOpacity,
    (v) => `hsl(var(--background) / ${v})`
  );
  const backdropFilter = useTransform(headerBlur, (v) => `blur(${v}px)`);

  return (
    <motion.header
      className="fixed left-0 right-0 top-0 z-50 flex items-center justify-between px-6 py-4"
      style={{ backgroundColor, backdropFilter }}
    >
      {/* Logo/Name */}
      <motion.span
        className="text-sm font-medium text-foreground"
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 30, delay: 0.5 }}
      >
        {siteConfig.nav.label[language]}
      </motion.span>

      {/* Section anchors */}
      <div className="pointer-events-none absolute inset-x-0 top-1/2 hidden -translate-y-1/2 justify-center lg:flex">
        <motion.nav
          aria-label={t("sceneNavLabel")}
          className="pointer-events-auto flex items-center gap-0.5"
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            type: "spring",
            stiffness: 300,
            damping: 30,
            delay: 0.55,
          }}
        >
          {scenes.map((scene, index) => {
            const isActive = index === activeIndex;
            return (
              <a
                key={scene.id}
                href={`#${scene.id}`}
                aria-current={isActive ? "location" : undefined}
                className={`relative whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${
                  isActive
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t(scene.labelKey)}
                {isActive && (
                  <motion.span
                    layoutId="nav-active-underline"
                    className="absolute inset-x-3 -bottom-0.5 h-[2px] rounded-full bg-primary"
                    transition={{
                      type: "spring",
                      stiffness: 380,
                      damping: 34,
                    }}
                  />
                )}
              </a>
            );
          })}
        </motion.nav>
      </div>

      {/* Controls */}
      <motion.div
        className="flex items-center gap-2"
        initial={{ opacity: 0, x: 10 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 30, delay: 0.6 }}
      >
        {/* Background toggle */}
        <motion.button
          type="button"
          onClick={onToggleBackground}
          className="glass-chip glass-card-hover flex h-8 items-center gap-1.5 px-2.5 text-xs font-medium"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          transition={{ type: "spring", stiffness: 400, damping: 25 }}
          aria-label={backgroundTargetAction}
          title={backgroundTargetAction}
        >
          <motion.span
            key={backgroundMode}
            className="flex"
            initial={{ rotate: -90, opacity: 0 }}
            animate={{ rotate: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
          >
            {nextBackground === "dots" ? (
              <LayoutGrid className="h-3.5 w-3.5" />
            ) : (
              <Waves className="h-3.5 w-3.5" />
            )}
          </motion.span>
          <span className="hidden sm:inline">{backgroundTargetLabel}</span>
        </motion.button>

        {/* Language toggle */}
        <motion.button
          type="button"
          onClick={toggleLanguage}
          className="glass-chip glass-card-hover flex h-8 items-center gap-1.5 px-3 text-xs font-medium"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          transition={{ type: "spring", stiffness: 400, damping: 25 }}
          aria-label={languageTargetAction}
          title={languageTargetAction}
        >
          <Languages className="h-3.5 w-3.5" />
          <span>{language === "zh" ? "EN" : "中"}</span>
        </motion.button>

        {/* Theme toggle */}
        <motion.button
          type="button"
          onClick={toggleTheme}
          className="glass-chip glass-card-hover flex h-8 items-center gap-1.5 px-2.5 text-xs font-medium"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          transition={{ type: "spring", stiffness: 400, damping: 25 }}
          aria-label={themeTargetAction}
          title={themeTargetAction}
        >
          <motion.span
            key={isDark ? "sun" : "moon"}
            className="flex"
            initial={{ rotate: -90, opacity: 0 }}
            animate={{ rotate: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
          >
            {isDark ? (
              <Sun className="h-3.5 w-3.5" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
          </motion.span>
          <span className="hidden sm:inline">{themeTargetLabel}</span>
        </motion.button>
      </motion.div>
    </motion.header>
  );
}

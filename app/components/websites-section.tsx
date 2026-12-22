import { useCallback, useState } from "react";
import { motion } from "framer-motion";
import { ExternalLink, Globe, Sparkles } from "lucide-react";
import {
  siteConfig,
  type LocalizedText,
  type WebsiteItem,
} from "~/config";
import { useLanguage } from "~/hooks/use-language";
import type { Language } from "~/lib/i18n";
import { useShaderSpotlight } from "~/components/shader-background";

function resolveText(value: string | LocalizedText, language: Language) {
  return typeof value === "string" ? value : value[language];
}

function isImageIcon(icon: string) {
  return /^(https?:\/\/|\/|data:)/i.test(icon);
}

function WebsiteIcon({
  icon,
  name,
  highlighted,
}: {
  icon: string;
  name: string;
  highlighted: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const fallback = Array.from(name.trim())[0] ?? "";
  const size = highlighted
    ? "h-12 w-12 text-2xl"
    : "h-10 w-10 text-xl";
  const tone = highlighted
    ? "border-primary/40 bg-primary/10"
    : "glass-chip";

  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-md ${size} ${tone}`}
    >
      {isImageIcon(icon) && !failed ? (
        <img
          src={icon}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full object-contain p-1.5"
          onError={() => setFailed(true)}
        />
      ) : fallback ? (
        <span className="font-sans font-semibold text-primary">
          {fallback.toUpperCase()}
        </span>
      ) : (
        <Globe className="h-1/2 w-1/2 text-muted-foreground" />
      )}
    </span>
  );
}

/**
 * 普通卡在 2 列（sm）与 6 列轨道（lg，每张跨 2 列，等效 3 列）中的排布：
 * 完整行保持等宽，最后一行数量不足时整体居中，避免行尾空洞。
 */
function getRegularSpanClassName(index: number, count: number) {
  const classes: string[] = [];
  if (count % 2 === 1 && index === count - 1) {
    classes.push("sm:col-span-2");
  }

  const remainder = count % 3;
  const lastRowStart = count - remainder;
  if (remainder === 0 || index < lastRowStart) {
    classes.push("lg:col-span-2");
  } else if (remainder === 1) {
    classes.push("lg:col-span-2", "lg:col-start-3");
  } else {
    classes.push(
      "lg:col-span-2",
      index === lastRowStart ? "lg:col-start-2" : "lg:col-start-4"
    );
  }

  return classes.join(" ");
}

function WebsiteCard({
  site,
  index,
  spanClassName,
}: {
  site: WebsiteItem;
  index: number;
  spanClassName: string;
}) {
  const { t, language } = useLanguage();
  const { setSpotlight, clearSpotlight } = useShaderSpotlight();
  const highlighted = site.recommended === true;
  const name = resolveText(site.name, language);
  const description = resolveText(site.description, language);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      const x = e.clientX / window.innerWidth;
      const y = 1 - e.clientY / window.innerHeight;
      setSpotlight(x, y);
    },
    [setSpotlight]
  );

  const handleMouseLeave = useCallback(() => {
    clearSpotlight();
  }, [clearSpotlight]);

  return (
    <motion.a
      data-smash-target
      href={site.url}
      target="_blank"
      rel="noopener noreferrer"
      className={`glass-card group relative flex h-full flex-col gap-3 overflow-hidden p-5 ${spanClassName} ${
        highlighted
          ? "border-primary/70 bg-gradient-to-br from-primary/12 via-card/45 to-card/25 shadow-xl shadow-primary/20 ring-1 ring-primary/30 hover:border-primary sm:p-6"
          : "glass-card-hover"
      }`}
      initial={{ opacity: 0, y: 30, filter: "blur(4px)" }}
      whileInView={{
        opacity: 1,
        y: 0,
        filter: "blur(0px)",
        scale: highlighted ? 1.03 : 1,
      }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{
        type: "spring",
        stiffness: 100,
        damping: 20,
        delay: index * 0.08,
      }}
      whileHover={{ y: -6, scale: highlighted ? 1.05 : 1.02 }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      {/* Icon + name */}
      <div className="flex items-start gap-3">
        <WebsiteIcon
          key={site.icon}
          icon={site.icon}
          name={name}
          highlighted={highlighted}
        />
        <div className="min-w-0 flex-1 pt-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3
              className={`font-sans font-semibold text-foreground ${
                highlighted ? "text-lg sm:text-xl" : "text-base"
              }`}
            >
              {name}
            </h3>
            {highlighted && (
              <span className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                <Sparkles className="h-3 w-3" />
                {t("websiteRecommended")}
              </span>
            )}
          </div>
        </div>
        <ExternalLink className="h-4 w-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
      </div>

      {/* Description */}
      <p
        className={`line-clamp-2 leading-relaxed text-foreground/85 ${
          highlighted ? "text-sm sm:text-base" : "text-sm"
        }`}
      >
        {description}
      </p>
    </motion.a>
  );
}

export function WebsitesSection() {
  const { t } = useLanguage();
  const websites = siteConfig.websites;

  if (websites.length === 0) return null;

  const regularCount = websites.filter(
    (site) => site.recommended !== true
  ).length;
  let regularIndex = 0;

  return (
    <section
      id="website"
      data-scene
      className="scene mx-auto w-full max-w-4xl px-6 py-24"
    >
      <div className="scene-viewport mx-auto w-full max-w-4xl [--scene-content-max:56rem]">
        <motion.div
          data-smash-target
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ type: "spring", stiffness: 100, damping: 20 }}
          className="mb-10 text-center"
        >
          <h2 className="font-display text-3xl font-bold tracking-tight md:text-4xl">
            {t("websitesTitle")}
          </h2>
          <p className="mt-2 text-muted-foreground">{t("websitesSubtitle")}</p>
        </motion.div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          {websites.map((site, i) => {
            const spanClassName =
              site.recommended === true
                ? "sm:col-span-2 lg:col-span-3"
                : getRegularSpanClassName(regularIndex++, regularCount);
            return (
              <WebsiteCard
                key={`${site.url}-${i}`}
                site={site}
                index={i}
                spanClassName={spanClassName}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}

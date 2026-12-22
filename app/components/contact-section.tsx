import { motion } from "framer-motion";
import { isAccountConfigured, siteConfig } from "~/config";
import { useLanguage } from "~/hooks/use-language";
import { SectionReveal, RevealItem } from "~/components/section-reveal";
import { LuoguIcon } from "~/components/luogu-icon";
import { Github, Send, Mail } from "lucide-react";

export function ContactSection() {
  const { t } = useLanguage();

  const links = [
    ...(isAccountConfigured(siteConfig.github.username)
      ? [
          {
            icon: Github,
            label: t("contactGithub"),
            href: siteConfig.github.url,
          },
        ]
      : []),
    ...(isAccountConfigured(siteConfig.luogu.uid)
      ? [
          {
            icon: LuoguIcon,
            label: t("contactLuogu"),
            href: siteConfig.luogu.url,
          },
        ]
      : []),
    ...(isAccountConfigured(siteConfig.telegram.handle)
      ? [
          {
            icon: Send,
            label: t("contactTelegram"),
            href: siteConfig.telegram.url,
          },
        ]
      : []),
    {
      icon: Mail,
      label: t("contactEmail"),
      href: `mailto:${siteConfig.email}`,
    },
  ];

  return (
    <section
      id="contact"
      data-scene
      className="scene mx-auto w-full max-w-2xl px-6 py-24"
    >
      <div className="scene-viewport mx-auto w-full max-w-2xl [--scene-content-max:42rem]">
        <SectionReveal className="flex flex-col items-center gap-8 text-center">
          <RevealItem>
            <h2
              data-smash-target
              className="font-display text-3xl font-bold tracking-tight md:text-4xl"
            >
              {t("contactTitle")}
            </h2>
          </RevealItem>
          <RevealItem>
            <p data-smash-target className="text-muted-foreground">
              {t("contactSubtitle")}
            </p>
          </RevealItem>

          <RevealItem className="flex flex-wrap justify-center gap-4">
            {links.map((link) => {
              const isWebLink = link.href.startsWith("https://");
              return (
                <motion.a
                  data-smash-target
                  key={link.label}
                  href={link.href}
                  target={isWebLink ? "_blank" : undefined}
                  rel={isWebLink ? "noopener noreferrer" : undefined}
                  className="glass-chip glass-card-hover flex items-center gap-2 px-5 py-2.5 text-sm font-medium hover:text-primary"
                  whileHover={{ y: -2, scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  transition={{ type: "spring", stiffness: 400, damping: 25 }}
                >
                  <link.icon className="h-4 w-4" />
                  {link.label}
                </motion.a>
              );
            })}
          </RevealItem>
        </SectionReveal>

        {/* Footer */}
        <motion.footer
          data-smash-target
          className="mt-24 pb-8 text-center text-xs text-muted-foreground"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.3 }}
        >
          <p>{t("madeWith")}</p>
        </motion.footer>
      </div>
    </section>
  );
}

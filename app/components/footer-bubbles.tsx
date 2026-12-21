import { useEffect, useRef } from "react";
import { useSceneNav } from "~/components/scene-deck";

const GRAVITY = 1320;
const MAX_FRAME_DT = 0.032;
const RESIZE_DEBOUNCE = 180;
const MAX_X_JITTER = 0.38;

interface FallingBubble {
  el: HTMLSpanElement;
  size: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** performance.now() 时间戳，允许同一批泡泡错峰落下。 */
  bornAt: number;
  seed: number;
  started: boolean;
  resting: boolean;
  impactAt: number;
}

const randomBetween = (min: number, max: number) =>
  min + Math.random() * (max - min);

function shuffledSlots(count: number) {
  const slots = Array.from({ length: count }, (_, index) => index);
  for (let index = slots.length - 1; index > 0; index--) {
    const swap = Math.floor(Math.random() * (index + 1));
    [slots[index], slots[swap]] = [slots[swap], slots[index]];
  }
  return slots;
}

/**
 * 底部装饰泡泡：进入「联系」场景时从底部幕布上方落下、回弹并停在底边；
 * 离开时挤压缩放成薄膜。完全由本地 rAF 驱动，不承载任何交互或信息。
 */
export function FooterBubbles() {
  const { scenes, activeIndex } = useSceneNav();
  const isContactActive = scenes[activeIndex]?.id === "contact";
  const layerRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef(isContactActive);
  const controllerRef = useRef<{ setActive: (active: boolean) => void } | null>(
    null
  );

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );
    let bubbles: FallingBubble[] = [];
    let rafId = 0;
    let lastFrame = 0;
    let clearTimer = 0;
    let resizeTimer = 0;
    let waveWidth = 0;
    let waveHeight = 0;
    let waveRight = 0;
    let wantsContactActive = activeRef.current;
    let isActive = false;

    // 移动端使用普通文档流：等联系区底部真正进入视口（滚到底部）再落下泡泡，
    // 避免固定层在很矮的横屏视口里提前盖住联系按钮。桌面整屏舞台中联系区
    // 始终占满视口，此时该判断自然为真。
    const contactBottomVisible = () => {
      const contact = document.getElementById("contact");
      if (!contact) return false;
      const rect = contact.getBoundingClientRect();
      return (
        rect.top < window.innerHeight &&
        rect.bottom > 0 &&
        rect.bottom <= window.innerHeight + 2
      );
    };

    const hasUnfinishedBubbles = () =>
      bubbles.some((bubble) => !bubble.resting);

    const stopLoop = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      lastFrame = 0;
    };

    const clearBubbles = () => {
      stopLoop();
      window.clearTimeout(clearTimer);
      clearTimer = 0;
      for (const bubble of bubbles) {
        for (const animation of bubble.el.getAnimations()) {
          animation.cancel();
        }
      }
      bubbles = [];
      layer.replaceChildren();
      layer.dataset.active = "false";
      layer.dataset.phase = "idle";
      waveWidth = 0;
      waveHeight = 0;
      waveRight = 0;
    };

    const tick = (now: number) => {
      rafId = 0;
      if (!isActive || document.hidden || bubbles.length === 0) return;

      if (!lastFrame) lastFrame = now;
      const dt = Math.min(
        MAX_FRAME_DT,
        Math.max(0, (now - lastFrame) / 1000)
      );
      lastFrame = now;

      let allResting = true;

      for (const bubble of bubbles) {
        if (now < bubble.bornAt) {
          allResting = false;
          continue;
        }

        if (!bubble.started) {
          bubble.started = true;
          bubble.el.style.opacity = "1";
          bubble.el.dataset.phase = "falling";
        }

        if (!bubble.resting) {
          bubble.vy += GRAVITY * dt;
          bubble.x += bubble.vx * dt;
          bubble.y += bubble.vy * dt;

          if (bubble.x < 5) {
            bubble.x = 5;
            bubble.vx = Math.abs(bubble.vx) * 0.45;
          } else if (bubble.x + bubble.size > waveRight - 5) {
            bubble.x = waveRight - bubble.size - 5;
            bubble.vx = -Math.abs(bubble.vx) * 0.45;
          }

          const floor = waveHeight - bubble.size;
          if (bubble.y >= floor) {
            bubble.y = floor;
            bubble.impactAt = now;
            bubble.el.dataset.phase = "landed";

            if (bubble.vy > 180) {
              bubble.vy = -bubble.vy * 0.22;
              bubble.vx *= 0.58;
            } else {
              bubble.resting = true;
              bubble.vy = 0;
              bubble.vx = 0;
            }
          }
        }

        // 下落时轻微摆动，触底瞬间压扁再回弹。
        let scaleX = 1;
        let scaleY = 1;
        if (!bubble.resting) {
          const wobble = Math.sin(now * 0.0042 + bubble.seed);
          scaleX += wobble * 0.018;
          scaleY -= wobble * 0.013;
        }
        const sinceImpact = now - bubble.impactAt;
        if (sinceImpact >= 0 && sinceImpact < 180) {
          const squash = Math.sin((Math.PI * sinceImpact) / 180);
          scaleX += squash * 0.25;
          scaleY -= squash * 0.22;
        }

        bubble.el.style.transform = `translate3d(${bubble.x.toFixed(2)}px, ${bubble.y.toFixed(2)}px, 0) scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)})`;
        if (!bubble.resting) allResting = false;
      }

      if (allResting) {
        layer.dataset.phase = "settled";
        lastFrame = 0;
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId || !isActive || bubbles.length === 0) return;
      lastFrame = 0;
      rafId = requestAnimationFrame(tick);
    };

    const launch = () => {
      clearBubbles();

      const width = layer.clientWidth;
      const height = layer.clientHeight;
      if (width < 1 || height < 1) return;

      waveWidth = width;
      waveHeight = height;
      layer.dataset.active = "true";
      layer.dataset.phase = "falling";

      const compact = width <= 640;
      const short = height < 300;
      const count = compact
        ? 7 + Math.floor(Math.random() * 3)
        : short
          ? 8 + Math.floor(Math.random() * 3)
          : 10 + Math.floor(Math.random() * 4);
      const margin = compact ? 10 : Math.max(22, width * 0.025);
      // 桌面端右下角有场景进度文字，底边泡泡给这一小块 UI 留出干净的落脚区。
      const rightLimit = width - (width >= 1024 ? 190 : 0);
      waveRight = rightLimit;
      const heightCap = Math.max(34, Math.min(152, height * 0.34));
      const minSize = Math.min(
        compact ? 38 : 50,
        Math.max(24, height * 0.13),
        heightCap - 10
      );
      const maxSize = Math.max(
        minSize + 8,
        Math.min(compact ? 96 : 152, heightCap)
      );
      const slots = shuffledSlots(count);
      const baseStart = performance.now();
      const hues = compact
        ? [204, 224, 242, 262, 284]
        : [200, 214, 228, 242, 254, 268, 282, 294];

      for (let index = 0; index < count; index++) {
        const size = Math.round(randomBetween(minSize, maxSize));
        const slotWidth = Math.max(1, (rightLimit - margin) / count);
        const slot = slots[index];
        const centeredX =
          margin +
          slotWidth *
            (slot + randomBetween(0.5 - MAX_X_JITTER, 0.5 + MAX_X_JITTER));
        const x = Math.min(
          Math.max(centeredX - size / 2, margin),
          Math.max(margin, rightLimit - size)
        );
        const y = -size - randomBetween(4, size * 0.65);

        const el = document.createElement("span");
        el.className = "bubble-drop";
        el.setAttribute("aria-hidden", "true");
        el.dataset.phase = "waiting";
        el.style.width = `${size}px`;
        el.style.height = `${size}px`;
        el.style.opacity = "0";
        el.style.zIndex = String(Math.round(320 - size + randomBetween(-18, 18)));
        el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
        el.style.setProperty(
          "--bubble-hue",
          String(hues[Math.floor(Math.random() * hues.length)])
        );
        el.style.setProperty("--bubble-from", `${Math.round(Math.random() * 360)}deg`);
        el.style.setProperty(
          "--bubble-sheen-delay",
          `${(-Math.random() * 5.5).toFixed(2)}s`
        );

        const sheen = document.createElement("span");
        sheen.className = "bubble-sheen";
        el.append(sheen);
        layer.append(el);

        bubbles.push({
          el,
          size,
          x,
          y,
          vx: randomBetween(-32, 32),
          vy: randomBetween(30, 95),
          bornAt:
            baseStart +
            (index === 0 ? 35 : 80 + index * 44 + randomBetween(0, 210)),
          seed: randomBetween(0, Math.PI * 2),
          started: false,
          resting: false,
          impactAt: 0,
        });
      }

      startLoop();
    };

    const dismiss = () => {
      stopLoop();
      window.clearTimeout(clearTimer);
      clearTimer = 0;

      if (bubbles.length === 0) {
        clearBubbles();
        return;
      }

      layer.dataset.phase = "popping";
      let longest = 0;

      bubbles.forEach((bubble, index) => {
        if (!bubble.started) return;

        const base = `translate3d(${bubble.x.toFixed(2)}px, ${bubble.y.toFixed(2)}px, 0)`;
        const delay = Math.min(index * 14, 170);
        longest = Math.max(longest, delay + 230);

        try {
          bubble.el.animate(
            [
              {
                transform: bubble.el.style.transform || base,
                opacity: bubble.el.style.opacity || "1",
                offset: 0,
              },
              {
                transform: `${base} scale(1.3, 0.22)`,
                opacity: 0.78,
                offset: 0.52,
              },
              {
                transform: `${base} scale(1.5, 0.06)`,
                opacity: 0,
                offset: 1,
              },
            ],
            {
              duration: 230,
              delay,
              easing: "cubic-bezier(0.2, 0.85, 0.25, 1)",
              fill: "forwards",
            }
          );
        } catch {
          // 不支持 Web Animations 的环境直接清空装饰层。
        }
      });

      clearTimer = window.setTimeout(
        clearBubbles,
        Math.max(300, longest + 40)
      );
    };

    const sync = () => {
      const next =
        wantsContactActive &&
        !reducedMotion.matches &&
        contactBottomVisible();
      if (next === isActive) return;
      isActive = next;
      if (next) launch();
      else dismiss();
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else if (isActive && hasUnfinishedBubbles()) {
        startLoop();
      }
    };

    const onReducedMotionChange = () => sync();

    const onScroll = () => {
      if (wantsContactActive) sync();
    };

    const onResize = () => {
      if (wantsContactActive) sync();
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        if (!isActive || layer.dataset.phase === "popping") return;
        const width = layer.clientWidth;
        const height = layer.clientHeight;
        if (
          Math.abs(width - waveWidth) > 1 ||
          Math.abs(height - waveHeight) > 1
        ) {
          launch();
        }
      }, RESIZE_DEBOUNCE);
    };

    controllerRef.current = {
      setActive(next) {
        wantsContactActive = next;
        sync();
      },
    };

    reducedMotion.addEventListener("change", onReducedMotionChange);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    sync();

    return () => {
      controllerRef.current = null;
      window.clearTimeout(resizeTimer);
      reducedMotion.removeEventListener("change", onReducedMotionChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      clearBubbles();
    };
    // 装饰层只挂载一次；场景切换通过 controllerRef 推送，避免重建 rAF 循环。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    activeRef.current = isContactActive;
    controllerRef.current?.setActive(isContactActive);
  }, [isContactActive]);

  return (
    <div
      ref={layerRef}
      className="bubble-fall-layer"
      data-active="false"
      data-phase="idle"
      aria-hidden="true"
    />
  );
}

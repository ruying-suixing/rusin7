import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLanguage } from "~/hooks/use-language";
import {
  DECK_SUSPEND_EVENT,
  deckMediaQuery,
  type SceneDefinition,
} from "~/lib/scenes";

interface SceneNavValue {
  scenes: readonly SceneDefinition[];
  activeIndex: number;
}

const SceneNavContext = createContext<SceneNavValue | null>(null);

export function useSceneNav() {
  const context = useContext(SceneNavContext);
  if (!context) {
    throw new Error("useSceneNav must be used within a SceneProvider");
  }
  return context;
}

type TransitionType = "lift" | "flow" | "switch";

// 与参考站一致：不同屏之间轮换“上移揭开 / 顺流滑动 / 交叠切换”。
const TRANSITIONS: readonly TransitionType[] = ["lift", "flow", "switch"];

const PAGE_DURATION = 880;
const WHEEL_THRESHOLD = 24;
const WHEEL_COOLDOWN = 150;

interface SceneFrame {
  /** 纵向位移，单位 vh */
  y: number;
  opacity: number;
  scale: number;
}

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

function smoothstep(min: number, max: number, value: number) {
  if (min === max) return value < min ? 0 : 1;
  const x = clamp01((value - min) / (max - min));
  return x * x * (3 - 2 * x);
}

function getSceneFrame(
  index: number,
  progress: number,
  count: number
): SceneFrame {
  // 还没轮到的后续场景、已经完全离开的前置场景直接隐藏。
  if (index > 0 && progress <= index - 1) {
    return { y: 105, opacity: 0, scale: 0.985 };
  }
  if (index < count - 1 && progress >= index + 1) {
    return { y: -100, opacity: 0, scale: 0.985 };
  }

  let y = 105;
  let opacity = 0;
  let scale = 0.985;

  if (index === 0) {
    y = 0;
    opacity = 1;
    scale = 1;
  } else {
    const type = TRANSITIONS[(index - 1) % TRANSITIONS.length];
    const q = clamp01(progress - (index - 1));

    if (type === "lift") {
      y = 0;
      opacity = smoothstep(0.34, 0.68, q);
      scale = 1;
    } else if (type === "flow") {
      const r = smoothstep(0, 1, q);
      y = 100 * (1 - r);
      opacity = 1;
      scale = 1;
    } else {
      const r = clamp01((q - 0.34) / 0.6);
      const eased = 1 - Math.pow(1 - r, 3);
      y = 6 * (1 - eased);
      opacity = clamp01(r / 0.1);
      scale = 0.995 + 0.005 * eased;
    }
  }

  if (index < count - 1) {
    const type = TRANSITIONS[index % TRANSITIONS.length];
    const q = clamp01(progress - index);

    if (type === "lift") {
      const r = clamp01(q / 0.62);
      const lift = r * (0.55 + 0.45 * r);
      y = -100 * lift;
      opacity *= 1 - smoothstep(0.55, 1, q);
    } else if (type === "flow") {
      y = -100 * smoothstep(0, 1, q);
    } else {
      const r = smoothstep(0, 1, q);
      opacity *= 1 - smoothstep(0.5, 0.78, q);
      y += -6 * r;
      scale *= 1 - 0.015 * r;
    }
  }

  return { y, opacity, scale };
}

function applySceneFrame(
  element: HTMLElement,
  frame: SceneFrame,
  zIndex: number,
  inert: boolean
) {
  element.style.zIndex = String(zIndex);
  element.style.setProperty("--scene-y", `${frame.y.toFixed(3)}vh`);
  element.style.setProperty("--scene-opacity", frame.opacity.toFixed(3));
  element.style.setProperty("--scene-scale", frame.scale.toFixed(4));
  element.style.visibility = frame.opacity < 0.004 ? "hidden" : "visible";
  element.inert = inert;
}

function resetSceneElement(element: HTMLElement) {
  element.style.removeProperty("z-index");
  element.style.removeProperty("--scene-y");
  element.style.removeProperty("--scene-opacity");
  element.style.removeProperty("--scene-scale");
  element.style.removeProperty("visibility");
  element.inert = false;
  const viewport = element.querySelector<HTMLElement>(".scene-viewport");
  if (viewport) viewport.scrollTop = 0;
}

function resetSceneViewports(elements: HTMLElement[]) {
  for (const element of elements) {
    const viewport = element.querySelector<HTMLElement>(".scene-viewport");
    if (viewport) viewport.scrollTop = 0;
  }
}

export function SceneProvider({
  scenes,
  children,
}: {
  scenes: readonly SceneDefinition[];
  children: ReactNode;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [deckActive, setDeckActive] = useState(false);
  const activeIndexRef = useRef(0);
  const teardownRef = useRef<(() => void) | null>(null);

  const setActive = useCallback((index: number) => {
    if (index === activeIndexRef.current) return;
    activeIndexRef.current = index;
    setActiveIndex(index);
  }, []);

  // 根据视口能力切换整屏模式；彩蛋需要临时退回普通文档流。
  useEffect(() => {
    const media = window.matchMedia(deckMediaQuery);

    const apply = () => {
      const suspended = document.documentElement.classList.contains(
        "easter-egg-active"
      );
      const next = media.matches && !suspended;
      document.documentElement.classList.toggle("deck-mode", next);
      setDeckActive(next);
    };

    const suspend = () => {
      teardownRef.current?.();
      document.documentElement.classList.remove("deck-mode");
      setDeckActive(false);
    };

    apply();
    media.addEventListener("change", apply);
    window.addEventListener(DECK_SUSPEND_EVENT, suspend);

    return () => {
      media.removeEventListener("change", apply);
      window.removeEventListener(DECK_SUSPEND_EVENT, suspend);
    };
  }, []);

  // 桌面端：粘性舞台 + 滚轮/键盘/锚点整屏翻页。
  useEffect(() => {
    if (!deckActive) return;

    const stage = document.querySelector<HTMLElement>("[data-scene-stage]");
    const pin = stage?.querySelector<HTMLElement>(".scene-pin");
    if (!stage || !pin) return;

    const elements = Array.from(
      stage.querySelectorAll<HTMLElement>("[data-scene]")
    ).filter((element) => element.id);
    const count = elements.length;
    if (count < 2) return;

    let destroyed = false;
    let animating = false;
    let rafId = 0;
    let scrollRaf = 0;
    let wheelAccum = 0;
    let wheelDirection = 0;
    let wheelQuietUntil = 0;
    let hashSyncEnabled = false;
    let userInteracted = false;

    const getMetrics = () => {
      const pinHeight = pin.offsetHeight || window.innerHeight || 1;
      const stageTop = stage.getBoundingClientRect().top + window.scrollY;
      const total = Math.max(stage.offsetHeight - pinHeight, 0);
      return { stageTop, total, pinHeight };
    };

    const targetFor = (index: number) => {
      const { stageTop, total } = getMetrics();
      return count > 1 ? stageTop + (total * index) / (count - 1) : stageTop;
    };

    const progressFromScroll = () => {
      const { stageTop, total } = getMetrics();
      if (total <= 0) return 0;
      return clamp01((window.scrollY - stageTop) / total) * (count - 1);
    };

    const indexFromHash = (hash: string) => {
      const raw = hash.startsWith("#") ? hash.slice(1) : hash;
      if (!raw) return 0;
      let id = raw;
      try {
        id = decodeURIComponent(raw);
      } catch {
        // 保留原始字符串继续比较
      }
      return elements.findIndex((element) => element.id === id);
    };

    const hashForIndex = (index: number) => `#${elements[index]?.id ?? ""}`;

    let lastAppliedHash = window.location.hash;

    const replaceHash = (index: number) => {
      const hash = hashForIndex(index);
      if (window.location.hash === hash) return;
      window.history.replaceState(
        window.history.state,
        "",
        `${window.location.pathname}${window.location.search}${hash}`
      );
      lastAppliedHash = hash;
    };

    const pushHash = (index: number) => {
      const hash = hashForIndex(index);
      if (window.location.hash === hash) return;
      window.history.pushState(
        window.history.state,
        "",
        `${window.location.pathname}${window.location.search}${hash}`
      );
      lastAppliedHash = hash;
    };

    const viewportOf = (index: number) =>
      elements[index]?.querySelector<HTMLElement>(".scene-viewport") ?? null;

    const canScrollViewport = (
      viewport: HTMLElement | null,
      direction: number
    ) => {
      if (!viewport) return false;
      if (viewport.scrollHeight <= viewport.clientHeight + 1) return false;
      return direction > 0
        ? viewport.scrollTop + viewport.clientHeight <
            viewport.scrollHeight - 1
        : viewport.scrollTop > 1;
    };

    const renderProgress = (
      rawProgress: number,
      {
        updateActive = true,
        updateHash = false,
      }: { updateActive?: boolean; updateHash?: boolean } = {}
    ) => {
      const progress = Math.min(count - 1, Math.max(0, rawProgress));
      const nearest = Math.round(progress);

      for (let index = 0; index < count; index++) {
        applySceneFrame(
          elements[index],
          getSceneFrame(index, progress, count),
          index + 1,
          index !== nearest
        );
      }

      if (updateActive) {
        setActive(nearest);
        if (updateHash) replaceHash(nearest);
      }
    };

    const goTo = (
      rawIndex: number,
      {
        duration,
        syncHash = true,
        immediate = false,
        pushHistory = false,
      }: {
        duration?: number;
        syncHash?: boolean;
        immediate?: boolean;
        pushHistory?: boolean;
      } = {}
    ) => {
      const index = Math.min(count - 1, Math.max(0, rawIndex));
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      animating = false;
      userInteracted = true;
      hashSyncEnabled = true;

      const { stageTop, total } = getMetrics();
      const targetY =
        count > 1 ? stageTop + (total * index) / (count - 1) : stageTop;
      const startY = window.scrollY;
      const distance = targetY - startY;
      const from = Math.min(
        count - 1,
        Math.max(0, Math.round(progressFromScroll()))
      );
      const pageDuration =
        duration ??
        Math.min(
          PAGE_DURATION + Math.max(0, Math.abs(index - from) - 1) * 150,
          PAGE_DURATION + 360
        );

      setActive(index);
      if (syncHash) {
        if (pushHistory) pushHash(index);
        else replaceHash(index);
      }
      resetSceneViewports(elements);

      if (immediate || Math.abs(distance) < 1) {
        window.scrollTo({ top: targetY, behavior: "auto" });
        renderProgress(index, { updateActive: false });
        wheelQuietUntil = performance.now() + WHEEL_COOLDOWN;
        return;
      }

      animating = true;
      const startTime = performance.now();

      const tick = (now: number) => {
        if (destroyed) return;
        const t = Math.min(1, (now - startTime) / pageDuration);
        const eased =
          t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        const y = startY + distance * eased;
        const progress =
          total > 0 ? clamp01((y - stageTop) / total) * (count - 1) : index;

        window.scrollTo({ top: y, behavior: "auto" });
        renderProgress(progress, { updateActive: false });

        if (t < 1) {
          rafId = requestAnimationFrame(tick);
          return;
        }

        rafId = 0;
        animating = false;
        window.scrollTo({ top: targetY, behavior: "auto" });
        renderProgress(index, { updateActive: false });
        wheelQuietUntil = performance.now() + WHEEL_COOLDOWN;
      };

      rafId = requestAnimationFrame(tick);
    };

    const handleScroll = () => {
      if (destroyed || animating || scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        if (destroyed || animating) return;
        renderProgress(progressFromScroll(), {
          updateActive: true,
          updateHash: hashSyncEnabled,
        });
      });
    };

    const onWheel = (event: WheelEvent) => {
      if (destroyed || event.ctrlKey) return;
      const now = performance.now();

      if (animating) {
        event.preventDefault();
        wheelQuietUntil = now + WHEEL_COOLDOWN;
        return;
      }
      // 翻页结束后短暂吞掉触控板惯性滚动，避免一次手势连翻多屏。
      if (now < wheelQuietUntil) {
        event.preventDefault();
        wheelQuietUntil = now + WHEEL_COOLDOWN;
        return;
      }

      const unit =
        event.deltaMode === 1
          ? 16
          : event.deltaMode === 2
            ? window.innerHeight
            : 1;
      const deltaY = event.deltaY * unit;
      const deltaX = event.deltaX * unit;
      if (Math.abs(deltaY) < 0.5 || Math.abs(deltaY) < Math.abs(deltaX)) {
        return;
      }

      const direction = deltaY > 0 ? 1 : -1;
      const from = Math.min(
        count - 1,
        Math.max(0, Math.round(progressFromScroll()))
      );

      // 内容高于视口时先滚内容，滚到边缘后再翻屏。
      if (canScrollViewport(viewportOf(from), direction)) return;

      event.preventDefault();
      if (direction !== wheelDirection) {
        wheelDirection = direction;
        wheelAccum = 0;
      }
      wheelAccum += Math.abs(deltaY);
      if (wheelAccum < WHEEL_THRESHOLD) return;

      wheelAccum = 0;
      wheelDirection = 0;
      const next = Math.min(count - 1, Math.max(0, from + direction));
      if (next === from) return;
      goTo(next, { syncHash: true });
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (
        destroyed ||
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      ) {
        return;
      }

      const target = event.target instanceof HTMLElement ? event.target : null;
      if (
        target &&
        (target.isContentEditable ||
          /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
      ) {
        return;
      }
      // 空格在按钮/开关上保留原生激活行为。
      if (event.key === " " && target?.closest("button, [role='button'], summary")) {
        return;
      }

      let direction = 0;
      let jump: number | null = null;

      if (
        event.key === "ArrowDown" ||
        event.key === "PageDown" ||
        (event.key === " " && !event.shiftKey)
      ) {
        direction = 1;
      } else if (
        event.key === "ArrowUp" ||
        event.key === "PageUp" ||
        (event.key === " " && event.shiftKey)
      ) {
        direction = -1;
      } else if (event.key === "Home") {
        jump = 0;
      } else if (event.key === "End") {
        jump = count - 1;
      } else {
        return;
      }

      if (animating) {
        event.preventDefault();
        return;
      }

      const from = Math.min(
        count - 1,
        Math.max(0, Math.round(progressFromScroll()))
      );

      if (direction !== 0) {
        const viewport = viewportOf(from);
        if (canScrollViewport(viewport, direction) && viewport) {
          event.preventDefault();
          viewport.scrollBy({
            top: direction * viewport.clientHeight * 0.7,
            behavior: "smooth",
          });
          return;
        }
        jump = Math.min(count - 1, Math.max(0, from + direction));
      }

      event.preventDefault();
      if (jump === null) return;
      if (jump === from && Math.abs(progressFromScroll() - from) < 0.001) {
        return;
      }
      goTo(jump, { syncHash: true });
    };

    const onClick = (event: MouseEvent) => {
      if (
        destroyed ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target instanceof Element ? event.target : null;
      const anchor = target?.closest<HTMLAnchorElement>("a[href]");
      if (!anchor || anchor.target || anchor.hasAttribute("download")) return;

      const href = anchor.getAttribute("href");
      if (!href || !href.startsWith("#")) return;

      const index = indexFromHash(href);
      if (index < 0) return;

      event.preventDefault();
      goTo(index, { syncHash: true, pushHistory: true });
    };

    const onHashChange = () => {
      if (destroyed) return;
      const hash = window.location.hash;
      if (hash === lastAppliedHash) return;

      const index = indexFromHash(hash);
      lastAppliedHash = hash;
      if (index < 0) return;
      goTo(index, { syncHash: false });
    };

    const onResize = () => {
      if (destroyed) return;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      animating = false;
      const index = activeIndexRef.current;
      window.scrollTo({ top: targetFor(index), behavior: "auto" });
      renderProgress(index, { updateActive: false });
    };

    const teardown = () => {
      if (destroyed) return;
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
      rafId = 0;
      scrollRaf = 0;
      animating = false;
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("hashchange", onHashChange);
      document.removeEventListener("click", onClick);
      elements.forEach(resetSceneElement);
      if (teardownRef.current === teardown) teardownRef.current = null;
    };

    teardownRef.current = teardown;

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", onResize);
    window.addEventListener("hashchange", onHashChange);
    document.addEventListener("click", onClick);

    // 初始定位：优先使用 URL hash，否则沿用浏览器恢复的滚动位置。
    const alignFromLocation = () => {
      if (destroyed) return;
      const hash = window.location.hash;
      const fromHash = hash.length > 1 ? indexFromHash(hash) : -1;
      if (fromHash >= 0) {
        window.scrollTo({ top: targetFor(fromHash), behavior: "auto" });
        renderProgress(fromHash, { updateActive: true, updateHash: false });
      } else {
        renderProgress(progressFromScroll(), {
          updateActive: true,
          updateHash: false,
        });
      }
      lastAppliedHash = hash;
    };

    alignFromLocation();

    // 首次布局/字体加载后若 URL 带 hash，再校正一次，避免滚动恢复覆盖。
    const initialRaf = requestAnimationFrame(() => {
      if (destroyed || userInteracted) return;
      if (window.location.hash.length > 1) alignFromLocation();
      hashSyncEnabled = true;
    });
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!destroyed && !userInteracted && window.location.hash.length > 1) {
          alignFromLocation();
        }
      });
    }

    return () => {
      cancelAnimationFrame(initialRaf);
      teardown();
    };
  }, [deckActive, setActive]);

  // 移动端 / 减少动态效果：保留原生滚动，只同步当前屏与 hash。
  useEffect(() => {
    if (deckActive) return;

    const sceneElements = scenes
      .map((scene) => document.getElementById(scene.id))
      .filter((element): element is HTMLElement => element !== null);
    if (sceneElements.length === 0) return;

    let frame = 0;
    let idleTimer: ReturnType<typeof setTimeout> | null = null;
    let initialRaf = 0;
    let hashSyncEnabled = false;
    let destroyed = false;

    const indexFromHash = (hash: string) => {
      const raw = hash.startsWith("#") ? hash.slice(1) : hash;
      if (!raw) return 0;
      let id = raw;
      try {
        id = decodeURIComponent(raw);
      } catch {
        // 保留原始字符串继续比较
      }
      return sceneElements.findIndex((element) => element.id === id);
    };

    const scrollToScene = (index: number, behavior: ScrollBehavior) => {
      const element = sceneElements[index];
      if (!element) return;
      const offset = parseFloat(getComputedStyle(element).scrollMarginTop) || 0;
      const top = Math.max(
        0,
        element.getBoundingClientRect().top + window.scrollY - offset
      );
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      window.scrollTo({
        top,
        behavior: behavior === "smooth" && reduced ? "auto" : behavior,
      });
    };

    const getFlowIndex = () => {
      const marker = window.innerHeight * 0.45;
      let index = 0;
      sceneElements.forEach((element, i) => {
        if (element.getBoundingClientRect().top <= marker) index = i;
      });
      const atBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 2;
      return atBottom ? sceneElements.length - 1 : index;
    };

    const replaceFlowHash = (index: number) => {
      const id = sceneElements[index]?.id;
      if (!id) return;
      const hash = `#${id}`;
      if (window.location.hash === hash) return;
      window.history.replaceState(
        window.history.state,
        "",
        `${window.location.pathname}${window.location.search}${hash}`
      );
    };

    const syncActive = (allowHash: boolean) => {
      const index = getFlowIndex();
      if (index !== activeIndexRef.current) {
        activeIndexRef.current = index;
        setActiveIndex(index);
      }
      if (idleTimer) clearTimeout(idleTimer);
      if (!allowHash || !hashSyncEnabled) return;
      // 等滚动停下来再写 hash，避免点击锚点平滑滚动时被中间区块覆盖。
      idleTimer = setTimeout(() => {
        if (destroyed || !hashSyncEnabled) return;
        replaceFlowHash(getFlowIndex());
      }, 140);
    };

    const alignFromLocation = (behavior: ScrollBehavior) => {
      if (destroyed) return;
      const hash = window.location.hash;
      if (hash.length <= 1) return;
      const index = indexFromHash(hash);
      if (index >= 0) scrollToScene(index, behavior);
    };

    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        syncActive(true);
      });
    };

    const onResize = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = 0;
        syncActive(false);
      });
    };

    // 浏览器对连续 hash 跳转的原生滚动并不可靠，这里统一接管。
    const onHashChange = () => {
      if (destroyed) return;
      const index = indexFromHash(window.location.hash);
      if (index < 0) return;
      hashSyncEnabled = true;
      scrollToScene(index, "smooth");
    };

    const onClick = (event: MouseEvent) => {
      if (
        destroyed ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target instanceof Element ? event.target : null;
      const anchor = target?.closest<HTMLAnchorElement>("a[href]");
      if (!anchor || anchor.target || anchor.hasAttribute("download")) return;

      const href = anchor.getAttribute("href");
      if (!href || !href.startsWith("#")) return;
      const index = indexFromHash(href);
      if (index < 0) return;

      event.preventDefault();
      hashSyncEnabled = true;
      const hash = `#${sceneElements[index].id}`;
      if (window.location.hash !== hash) {
        window.history.pushState(
          window.history.state,
          "",
          `${window.location.pathname}${window.location.search}${hash}`
        );
      }
      scrollToScene(index, "smooth");
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    window.addEventListener("hashchange", onHashChange);
    document.addEventListener("click", onClick);

    alignFromLocation("instant" as ScrollBehavior);
    syncActive(false);

    initialRaf = requestAnimationFrame(() => {
      if (destroyed) return;
      alignFromLocation("instant" as ScrollBehavior);
      syncActive(false);
      requestAnimationFrame(() => {
        if (!destroyed) hashSyncEnabled = true;
      });
    });

    return () => {
      destroyed = true;
      cancelAnimationFrame(initialRaf);
      if (frame) cancelAnimationFrame(frame);
      if (idleTimer) clearTimeout(idleTimer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("hashchange", onHashChange);
      document.removeEventListener("click", onClick);
    };
  }, [deckActive, scenes]);

  const value = useMemo(
    () => ({ scenes, activeIndex }),
    [scenes, activeIndex]
  );

  return (
    <SceneNavContext.Provider value={value}>{children}</SceneNavContext.Provider>
  );
}

export function SceneMeter() {
  const { scenes, activeIndex } = useSceneNav();
  const { t } = useLanguage();

  if (scenes.length < 2) return null;

  const index = Math.min(Math.max(activeIndex, 0), scenes.length - 1);
  const current = scenes[index];

  return (
    <div
      aria-hidden="true"
      className="scene-meter pointer-events-none fixed bottom-6 right-6 z-40 hidden select-none items-center gap-3 text-[11px] tracking-[0.18em] text-muted-foreground lg:flex"
    >
      <span className="flex items-baseline gap-1 font-mono tabular-nums">
        <span className="font-semibold text-primary">
          {String(index + 1).padStart(2, "0")}
        </span>
        <span className="text-muted-foreground/60">/</span>
        <span>{String(scenes.length).padStart(2, "0")}</span>
      </span>
      <span className="relative h-px w-12 overflow-hidden rounded-full bg-border">
        <span
          className="absolute inset-y-0 left-0 bg-primary transition-[width] duration-500 ease-out"
          style={{ width: `${((index + 1) / scenes.length) * 100}%` }}
        />
      </span>
      <span className="text-foreground/80">{current ? t(current.labelKey) : ""}</span>
    </div>
  );
}

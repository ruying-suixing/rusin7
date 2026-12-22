import { useEffect, useRef } from "react";
import {
  dotsFragmentShader,
  isolineFragmentShader,
  vertexShader,
  type BackgroundMode,
} from "~/lib/shader";

// Module-level ref for the spotlight setter (only one shader background exists)
let spotlightSetter: ((x: number, y: number) => void) | null = null;

export function useShaderSpotlight() {
  return {
    setSpotlight: (x: number, y: number) => spotlightSetter?.(x, y),
    clearSpotlight: () => spotlightSetter?.(-1, -1),
  };
}

/** 空闲强度与英雄区留白参数，对应参考站首页的默认状态。 */
const FIELD_INTENSITY = 0.2;
const FIELD_FOCUS: [number, number] = [0.5, 0.44];
const FIELD_CALM = 0.72;
const MAX_DPR = 1.5;

function createShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error("Shader error:", gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(
  gl: WebGL2RenderingContext,
  fragmentSource: string
): WebGLProgram | null {
  const vertex = createShader(gl, gl.VERTEX_SHADER, vertexShader);
  const fragment = createShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  if (!vertex || !fragment) {
    if (vertex) gl.deleteShader(vertex);
    if (fragment) gl.deleteShader(fragment);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    return null;
  }
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error("Program link error:", gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

interface ShaderResources {
  contourProgram: WebGLProgram;
  dotsProgram: WebGLProgram;
  buffer: WebGLBuffer;
  contourUniforms: {
    resolution: WebGLUniformLocation | null;
    mouse: WebGLUniformLocation | null;
    spotlight: WebGLUniformLocation | null;
    time: WebGLUniformLocation | null;
    dpr: WebGLUniformLocation | null;
    intensity: WebGLUniformLocation | null;
    focus: WebGLUniformLocation | null;
    calm: WebGLUniformLocation | null;
    ink: WebGLUniformLocation | null;
    brand: WebGLUniformLocation | null;
  };
  dotUniforms: {
    resolution: WebGLUniformLocation | null;
    mouse: WebGLUniformLocation | null;
    spotlight: WebGLUniformLocation | null;
    time: WebGLUniformLocation | null;
    darkMode: WebGLUniformLocation | null;
    scroll: WebGLUniformLocation | null;
    ink: WebGLUniformLocation | null;
    brand: WebGLUniformLocation | null;
    background: WebGLUniformLocation | null;
  };
}

/** 创建（或恢复上下文后重建）着色器、顶点缓冲与 uniform 位置。 */
function createResources(gl: WebGL2RenderingContext): ShaderResources | null {
  const contourProgram = createProgram(gl, isolineFragmentShader);
  const dotsProgram = createProgram(gl, dotsFragmentShader);
  if (!contourProgram || !dotsProgram) {
    if (contourProgram) gl.deleteProgram(contourProgram);
    if (dotsProgram) gl.deleteProgram(dotsProgram);
    return null;
  }

  // Full-screen triangle, one vertex shader call covers the viewport
  const buffer = gl.createBuffer();
  if (!buffer) {
    gl.deleteProgram(contourProgram);
    gl.deleteProgram(dotsProgram);
    return null;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW
  );

  function bindPosition(program: WebGLProgram) {
    gl.useProgram(program);
    const posAttr = gl.getAttribLocation(program, "a_position");
    if (posAttr < 0) return;
    gl.enableVertexAttribArray(posAttr);
    gl.vertexAttribPointer(posAttr, 2, gl.FLOAT, false, 0, 0);
  }
  bindPosition(contourProgram);
  bindPosition(dotsProgram);

  gl.disable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 0);

  // Uniforms: contour field
  const contourUniforms = {
    resolution: gl.getUniformLocation(contourProgram, "u_resolution"),
    mouse: gl.getUniformLocation(contourProgram, "u_mouse"),
    spotlight: gl.getUniformLocation(contourProgram, "u_spotlight"),
    time: gl.getUniformLocation(contourProgram, "u_time"),
    dpr: gl.getUniformLocation(contourProgram, "u_dpr"),
    intensity: gl.getUniformLocation(contourProgram, "u_intensity"),
    focus: gl.getUniformLocation(contourProgram, "u_focus"),
    calm: gl.getUniformLocation(contourProgram, "u_calm"),
    ink: gl.getUniformLocation(contourProgram, "u_ink"),
    brand: gl.getUniformLocation(contourProgram, "u_brand"),
  };
  gl.useProgram(contourProgram);
  gl.uniform1f(contourUniforms.intensity, FIELD_INTENSITY);
  gl.uniform2f(contourUniforms.focus, FIELD_FOCUS[0], FIELD_FOCUS[1]);
  gl.uniform1f(contourUniforms.calm, FIELD_CALM);

  // Uniforms: dot field
  const dotUniforms = {
    resolution: gl.getUniformLocation(dotsProgram, "u_resolution"),
    mouse: gl.getUniformLocation(dotsProgram, "u_mouse"),
    spotlight: gl.getUniformLocation(dotsProgram, "u_spotlight"),
    time: gl.getUniformLocation(dotsProgram, "u_time"),
    darkMode: gl.getUniformLocation(dotsProgram, "u_darkMode"),
    scroll: gl.getUniformLocation(dotsProgram, "u_scroll"),
    ink: gl.getUniformLocation(dotsProgram, "u_ink"),
    brand: gl.getUniformLocation(dotsProgram, "u_brand"),
    background: gl.getUniformLocation(dotsProgram, "u_background"),
  };

  return { contourProgram, dotsProgram, buffer, contourUniforms, dotUniforms };
}

/** app.css 里的主题变量是 HSL 三个分量（如 `240 6% 10%`），补上 hsl() 才能交给画布解析。 */
function resolveCssColor(value: string) {
  const raw = value.trim();
  if (!raw) return "#000";
  return /^[-\d.]+(?:\s+[-\d.]+%?){2}(?:\s*\/\s*[^\s]+)?$/.test(raw)
    ? `hsl(${raw})`
    : raw;
}

/** 读取 CSS 颜色变量对应的 RGB 三元组。 */
function readColor(
  ctx: CanvasRenderingContext2D,
  cssColor: string
): [number, number, number] {
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = "#000";
  ctx.fillStyle = cssColor;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return [r / 255, g / 255, b / 255];
}

export function ShaderBackground({ mode }: { mode: BackgroundMode }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const redrawRef = useRef<(() => void) | null>(null);

  // 背景切换只触发一次立即重绘，WebGL 上下文和资源保持复用。
  useEffect(() => {
    redrawRef.current?.();
  }, [mode]);

  useEffect(() => {
    const canvasElement = canvasRef.current;
    if (!canvasElement) return;

    const context = canvasElement.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      powerPreference: "low-power",
      preserveDrawingBuffer: false,
      stencil: false,
    });
    if (!context) return;
    // Keep non-null aliases so the nested frame callbacks stay type-safe.
    const canvas = canvasElement;
    const gl = context;

    let contextLost = gl.isContextLost();
    let resources: ShaderResources | null = contextLost
      ? null
      : createResources(gl);

    // State
    const coarseQuery = window.matchMedia("(pointer: coarse)");
    const reduceMotionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );
    let reduceMotion = reduceMotionQuery.matches;
    let frameId = 0;
    let lastFrameAt = 0;
    let lastDrawAt = performance.now();
    let elapsed = 0;
    let isVisible = true;
    let scrollVal = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    let fontScale =
      parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1;

    let targetX = 0.5;
    let targetY = 0.5;
    let currentX = 0.5;
    let currentY = 0.5;
    let spotX = -1;
    let spotY = -1;

    // Register spotlight setter
    spotlightSetter = (x: number, y: number) => {
      spotX = x;
      spotY = y;
    };

    // Colors stay theme-driven so both backgrounds work in light and dark mode
    const colorProbe = document
      .createElement("canvas")
      .getContext("2d", { willReadFrequently: true });
    function syncColors() {
      if (!colorProbe || contextLost || !resources) return;
      const {
        contourProgram,
        dotsProgram,
        contourUniforms: cu,
        dotUniforms: du,
      } = resources;
      const styles = getComputedStyle(document.documentElement);
      const ink = readColor(
        colorProbe,
        resolveCssColor(styles.getPropertyValue("--foreground"))
      );
      const brand = readColor(
        colorProbe,
        resolveCssColor(styles.getPropertyValue("--primary"))
      );
      const background = readColor(
        colorProbe,
        resolveCssColor(styles.getPropertyValue("--background"))
      );

      gl.useProgram(contourProgram);
      gl.uniform3fv(cu.ink, ink);
      gl.uniform3fv(cu.brand, brand);

      gl.useProgram(dotsProgram);
      gl.uniform3fv(du.ink, ink);
      gl.uniform3fv(du.brand, brand);
      gl.uniform3fv(du.background, background);
      gl.uniform1f(
        du.darkMode,
        document.documentElement.classList.contains("dark") ? 1.0 : 0.0
      );
    }

    function resize() {
      const width = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const height = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      return { width, height };
    }

    function draw(now: number) {
      if (contextLost || !resources) return;
      const {
        contourProgram,
        dotsProgram,
        contourUniforms: cu,
        dotUniforms: du,
      } = resources;

      const dt = Math.min(0.1, Math.max(0, (now - lastDrawAt) / 1000));
      lastDrawAt = now;
      if (!reduceMotion) elapsed += dt;

      // Smooth pointer and card-hover spotlight
      const ease = 1 - Math.exp(-dt * 8);
      currentX += (targetX - currentX) * ease;
      currentY += (targetY - currentY) * ease;

      const { width, height } = resize();
      if (modeRef.current === "dots") {
        gl.useProgram(dotsProgram);
        gl.uniform2f(du.resolution, width, height);
        gl.uniform2f(du.mouse, currentX, currentY);
        gl.uniform2f(du.spotlight, spotX, spotY);
        gl.uniform1f(du.time, elapsed);
        gl.uniform1f(du.scroll, scrollVal);
      } else {
        gl.useProgram(contourProgram);
        gl.uniform2f(cu.resolution, width, height);
        gl.uniform1f(cu.dpr, dpr * fontScale);
        gl.uniform2f(cu.mouse, currentX, currentY);
        gl.uniform2f(cu.spotlight, spotX, spotY);
        gl.uniform1f(cu.time, elapsed);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!canvas.hasAttribute("data-ready")) {
        canvas.setAttribute("data-ready", "");
      }
    }

    redrawRef.current = () => draw(performance.now());

    function schedule() {
      if (
        frameId ||
        reduceMotion ||
        !isVisible ||
        document.hidden ||
        contextLost ||
        !resources
      ) {
        return;
      }
      frameId = requestAnimationFrame(tick);
    }

    function tick(now: number) {
      frameId = 0;
      if (contextLost || !resources) return;
      const fps = coarseQuery.matches ? 24 : 40;
      if (now - lastFrameAt >= 1000 / fps) {
        draw(now);
        lastFrameAt = now;
      }
      schedule();
    }

    function onResize() {
      dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      fontScale =
        parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 ||
        1;
      draw(performance.now());
    }

    function onPointerMove(e: PointerEvent) {
      const rect = canvas.getBoundingClientRect();
      targetX = (e.clientX - rect.left) / rect.width;
      targetY = 1 - (e.clientY - rect.top) / rect.height;
    }

    function onPointerLeave() {
      targetX = 0.5;
      targetY = 0.5;
    }

    function onScroll() {
      const maxScroll =
        document.documentElement.scrollHeight - window.innerHeight;
      scrollVal = maxScroll > 0 ? window.scrollY / maxScroll : 0;
    }

    function onVisibilityChange() {
      if (document.hidden) {
        if (frameId) cancelAnimationFrame(frameId);
        frameId = 0;
        return;
      }
      if (reduceMotion) draw(performance.now());
      schedule();
    }

    function onMotionChange(e: MediaQueryListEvent) {
      reduceMotion = e.matches;
      if (reduceMotion) {
        if (frameId) cancelAnimationFrame(frameId);
        frameId = 0;
        draw(performance.now());
      } else {
        schedule();
      }
    }

    function onContextLost(event: Event) {
      event.preventDefault();
      contextLost = true;
      resources = null;
      if (frameId) cancelAnimationFrame(frameId);
      frameId = 0;
      canvas.removeAttribute("data-ready");
    }

    function onContextRestored() {
      if (gl.isContextLost()) return;
      contextLost = false;
      resources = createResources(gl);
      if (!resources) {
        canvas.removeAttribute("data-ready");
        return;
      }
      syncColors();
      resize();
      lastDrawAt = performance.now();
      lastFrameAt = lastDrawAt;
      draw(lastDrawAt);
      schedule();
    }

    // Observers
    const resizeObserver = new ResizeObserver(onResize);
    const intersectionObserver = new IntersectionObserver(([entry]) => {
      isVisible = entry?.isIntersecting ?? true;
      if (!isVisible) {
        if (frameId) cancelAnimationFrame(frameId);
        frameId = 0;
      } else if (reduceMotion) {
        draw(performance.now());
      }
      schedule();
    });
    const themeObserver = new MutationObserver(() => {
      syncColors();
      draw(performance.now());
    });

    resizeObserver.observe(canvas);
    intersectionObserver.observe(canvas);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    reduceMotionQuery.addEventListener("change", onMotionChange);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("scroll", onScroll, { passive: true });
    canvas.addEventListener("webglcontextlost", onContextLost);
    canvas.addEventListener("webglcontextrestored", onContextRestored);

    syncColors();
    onScroll();
    resize();
    lastDrawAt = performance.now();
    lastFrameAt = lastDrawAt;
    draw(lastDrawAt);
    schedule();

    return () => {
      if (frameId) cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      themeObserver.disconnect();
      reduceMotionQuery.removeEventListener("change", onMotionChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("scroll", onScroll);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      redrawRef.current = null;
      spotlightSetter = null;
      if (resources && !contextLost) {
        gl.deleteBuffer(resources.buffer);
        gl.deleteProgram(resources.contourProgram);
        gl.deleteProgram(resources.dotsProgram);
      }
      resources = null;
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="shader-background pointer-events-none fixed inset-0 z-0 h-full w-full"
      data-mode={mode}
      aria-hidden="true"
    />
  );
}

export type BackgroundMode = "isoline" | "dots";

export const vertexShader = `#version 300 es
in vec2 a_position;

void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

// 等高线场：用 fwidth 求等值线的屏幕空间距离，再做抗锯齿描线。
// 移植自 lgzip-clone 首页的 IsolineField，保留像素级线条、指针推开与主题取色。
export const isolineFragmentShader = `#version 300 es
precision highp float;

uniform vec2 u_resolution;
uniform vec2 u_mouse;
uniform vec2 u_spotlight;
uniform float u_time;
uniform float u_dpr;
uniform float u_intensity;
uniform vec2 u_focus;
uniform float u_calm;
uniform vec3 u_ink;
uniform vec3 u_brand;

out vec4 outputColor;

float field(vec2 p, float t) {
  vec2 q = p + 0.30 * vec2(sin(1.15 * p.y + 0.120 * t), sin(0.85 * p.x - 0.100 * t));
  float f = 0.58 * q.y + 0.20 * q.x;
  f += 0.36 * sin(0.92 * q.x + 0.50 * q.y + 0.080 * t);
  f += 0.24 * sin(0.66 * q.x - 1.35 * q.y - 0.065 * t + 1.7);
  f += 0.10 * sin(1.90 * q.x + 1.10 * q.y + 0.100 * t + 0.6);
  return f;
}

void main() {
  float px = u_dpr;
  vec2 uv = gl_FragCoord.xy / u_resolution;
  vec2 size = u_resolution / px / 180.0;
  vec2 p = (uv - 0.5) * size;

  // 项目/网站卡片悬停时，在指针周围轻微加密、提亮线条
  vec2 toSpot = p - (u_spotlight - 0.5) * size;
  float spot = u_spotlight.x > -0.5 ? exp(-dot(toSpot, toSpot) * 3.0) : 0.0;
  float intensity = clamp(u_intensity + spot * 0.16, 0.0, 1.0);

  // 靠近英雄区文字时，线条向中心聚拢并留白
  vec2 toFocus = p - (u_focus - 0.5) * size;
  float gather = smoothstep(0.2, 0.7, intensity);
  p += toFocus * vec2(0.10, 0.55) * gather * exp(-dot(toFocus * vec2(0.32, 0.85), toFocus * vec2(0.32, 0.85)));

  vec2 toPointer = p - (u_mouse - 0.5) * size;
  p -= toPointer * 0.16 * exp(-dot(toPointer, toPointer) * 2.2);

  float levels = 5.8 + 7.0 * intensity;
  float v = field(p, u_time) * levels;

  float slope = max(fwidth(v), 1e-5);
  float distancePx = abs(fract(v + 0.5) - 0.5) / slope;
  float line = 1.0 - smoothstep(0.5 * px - 0.5, 0.5 * px + 0.75, distancePx);
  // 一阶距离在曲面平坦处会失效，让这些位置溶解掉
  line *= smoothstep(0.003, 0.012, slope * px);

  float tinted = 1.0 - step(0.5, mod(floor(v + 0.5) + 2.0, 9.0));
  float lightInk = dot(u_ink, vec3(0.299, 0.587, 0.114));
  // 暗色主题的墨色接近白色：单独提高线条透明度，避免等高线隐入背景
  float darkField = smoothstep(0.5, 0.95, lightInk);
  float inkAlpha = mix(0.085, 0.19, darkField);
  float accentAlpha = mix(0.34, 0.58, darkField);
  float alpha = line * mix(inkAlpha, accentAlpha, tinted);
  alpha *= 1.0 + spot * 0.45;

  vec2 fromText = ((uv - u_focus) * size - vec2(-0.5, 0.45)) / vec2(1.9, 0.85);
  alpha *= 1.0 - u_calm * exp(-dot(fromText, fromText));

  vec3 color = mix(u_ink, u_brand, tinted);
  outputColor = vec4(color * alpha, alpha);
}
`;

// 点阵场：simplex 噪声生成起伏，再用 4x4 Bayer 抖动压成点阵。
export const dotsFragmentShader = `#version 300 es
precision highp float;

uniform vec2 u_resolution;
uniform vec2 u_mouse;
uniform vec2 u_spotlight;
uniform float u_time;
uniform float u_darkMode;
uniform float u_scroll;
uniform vec3 u_ink;
uniform vec3 u_brand;
uniform vec3 u_background;

out vec4 outputColor;

vec2 mod289(vec2 value) {
  return value - floor(value * (1.0 / 289.0)) * 289.0;
}

vec3 mod289(vec3 value) {
  return value - floor(value * (1.0 / 289.0)) * 289.0;
}

vec3 permute(vec3 value) {
  return mod289(((value * 34.0) + 10.0) * value);
}

float simplexNoise(vec2 point) {
  const vec4 c = vec4(
    0.211324865405187,
    0.366025403784439,
    -0.577350269189626,
    0.024390243902439
  );

  vec2 lattice = floor(point + dot(point, c.yy));
  vec2 origin = point - lattice + dot(lattice, c.xx);
  vec2 corner = origin.x > origin.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 offsets = origin.xyxy + c.xxzz;
  offsets.xy -= corner;

  lattice = mod289(lattice);
  vec3 perm = permute(
    permute(lattice.y + vec3(0.0, corner.y, 1.0))
      + lattice.x
      + vec3(0.0, corner.x, 1.0)
  );

  vec3 weight = max(
    0.5 - vec3(
      dot(origin, origin),
      dot(offsets.xy, offsets.xy),
      dot(offsets.zw, offsets.zw)
    ),
    0.0
  );
  weight *= weight;
  weight *= weight;

  vec3 gx = 2.0 * fract(perm * c.www) - 1.0;
  vec3 gy = abs(gx) - 0.5;
  vec3 gz = floor(gx + 0.5);
  vec3 g = gx - gz;
  weight *= 1.79284291400159
    - 0.85373472095314 * (g * g + gy * gy);

  vec3 contrib;
  contrib.x = g.x * origin.x + gy.x * origin.y;
  contrib.yz = g.yz * offsets.xz + gy.yz * offsets.yw;
  return 130.0 * dot(weight, contrib);
}

float ditherFbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.52;
  mat2 rotation = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    value += amplitude * clamp(simplexNoise(p) * 0.5 + 0.5, 0.0, 1.0);
    p = rotation * p * 2.03 + 11.7;
    amplitude *= 0.48;
  }
  return value;
}

float bayer4(vec2 p) {
  int x = int(mod(p.x, 4.0));
  int y = int(mod(p.y, 4.0));
  int i = y * 4 + x;
  float values[16];
  values[0] = 0.0;  values[1] = 8.0;  values[2] = 2.0;  values[3] = 10.0;
  values[4] = 12.0; values[5] = 4.0;  values[6] = 14.0; values[7] = 6.0;
  values[8] = 3.0;  values[9] = 11.0; values[10] = 1.0; values[11] = 9.0;
  values[12] = 15.0; values[13] = 7.0; values[14] = 13.0; values[15] = 5.0;
  return values[i] / 16.0;
}

void main() {
  const float pixelSize = 2.0;
  vec2 ditherCoord = floor(gl_FragCoord.xy / pixelSize);
  vec2 pixelCoord = (ditherCoord + 0.5) * pixelSize;
  vec2 uv = pixelCoord / u_resolution;
  vec2 p = uv - 0.5;
  p.x *= u_resolution.x / max(u_resolution.y, 1.0);

  vec3 background = u_background;
  vec3 foreground = u_ink;

  // Cursor interaction
  vec2 cursor = u_mouse - 0.5;
  cursor.x *= u_resolution.x / max(u_resolution.y, 1.0);
  float cursorField = exp(-4.2 * length(p - cursor));

  // Spotlight interaction (from project card hover)
  vec2 spot = u_spotlight - 0.5;
  spot.x *= u_resolution.x / max(u_resolution.y, 1.0);
  float spotField = u_spotlight.x > -0.5 ? exp(-5.0 * length(p - spot)) : 0.0;

  // Noise field with scroll and time animation
  vec2 q = p * 1.22;
  float scrollOff = u_scroll * 0.3;
  float field = ditherFbm(q * 2.1 + vec2(u_time * 0.045 + scrollOff, -u_time * 0.025));
  field += 0.24 * sin((q.x - q.y) * 3.6 - u_time * 0.16);
  field += cursorField * 0.18;
  field += spotField * 0.14;

  // Bayer dithering
  float threshold = bayer4(ditherCoord);
  float dots = step(threshold, clamp(field * 0.9 - 0.12, 0.0, 1.0));

  // Mix foreground dots onto background
  float dotStrength = mix(0.22, 0.34, u_darkMode);
  vec3 color = mix(background, foreground, dots * dotStrength);

  // Accent tint near cursor and spotlight
  float accentMix = (cursorField + spotField) * dots * 0.25;
  color = mix(color, u_brand, accentMix);

  // Vignette
  float vignette = smoothstep(1.12, 0.30, length(p * vec2(0.70, 1.0)));
  color = mix(background, color, 0.74 + vignette * 0.26);

  outputColor = vec4(color, 1.0);
}
`;

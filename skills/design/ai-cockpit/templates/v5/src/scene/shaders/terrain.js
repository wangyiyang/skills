// 地形：等高线、坐标格网、缓慢流动的金色脉络，再叠加扫描波、告警波纹和选中光圈。
import { fragment, HAZE, vertex } from './common.js'

// 与配置里技能数的上限一致
export const MAX_ALERTS = 36

const LINES = `
// 离最近一条等高线的距离，按屏幕像素换算，远近都是同样细的线
float contour(float height, float gap, float width) {
  float coord = height / gap;
  float pixel = max(fwidth(coord), 0.0008);
  return 1.0 - smoothstep(0.0, pixel * width, abs(fract(coord - 0.5) - 0.5));
}
float grid(vec2 ground) {
  vec2 coord = ground / 3.2;
  vec2 pixel = max(fwidth(coord), vec2(0.002));
  vec2 away = abs(fract(coord - 0.5) - 0.5) / (pixel * 1.25);
  return 1.0 - clamp(min(away.x, away.y), 0.0, 1.0);
}`

const VEINS = `
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float veins(vec2 p) {
  float mixed = noise(p) * 0.65 + noise(p * 2.08 + vec2(4.2, -1.7)) * 0.35;
  return pow(clamp(1.0 - abs(mixed * 2.0 - 1.0), 0.0, 1.0), 10.5);
}`

const EVENTS = `
uniform vec3 uScanOrigin, uScanColor;
uniform float uScanRadius, uScanStrength;
uniform vec3 uAlerts[${MAX_ALERTS}];
uniform int uAlertCount;
uniform vec3 uFocus;
uniform float uFocused;

float scanWave(vec2 ground) {
  float d = length(ground - uScanOrigin.xz);
  float front = smoothstep(uScanRadius - 3.2, uScanRadius - 0.2, d) * (1.0 - smoothstep(uScanRadius - 0.2, uScanRadius + 0.3, d));
  return (front * 0.45 + exp(-sq((d - uScanRadius) * 2.5)) * 0.95) * uScanStrength;
}
// 告警技能脚下向外扩散的红圈，各处错开节拍
float alertRings(vec2 ground, float time) {
  float glow = 0.0;
  for (int i = 0; i < uAlertCount; i++) {
    float d = length(ground - uAlerts[i].xz);
    if (d > 6.0) continue;
    float ring = exp(-sq(mod(d - time * 2.1 + float(i) * 2.2, 4.6) - 0.3) * 18.0) * (1.0 - smoothstep(0.35, 5.0, d));
    glow += ring * 0.85 + exp(-d * 1.1) * 0.42;
  }
  return glow;
}
// x 是选中位置的光圈，y 是圈内微光
vec2 focusRing(vec2 ground, float time) {
  float d = length(ground - uFocus.xz);
  return vec2(exp(-sq(d - (1.42 + 0.10 * sin(time * 2.8))) * 38.0), exp(-d * 0.85) * 0.26) * uFocused;
}`

export const terrain = {
  vertex: vertex(`
layout(location=0) in vec3 aPosition;
layout(location=1) in vec3 aNormal;
uniform mat4 uVP;
out vec3 vWorld, vNormal;
void main() {
  vWorld = aPosition;
  vNormal = aNormal;
  gl_Position = uVP * vec4(aPosition, 1.0);
}`),
  fragment: fragment(`
in vec3 vWorld, vNormal;
uniform vec3 uEye;
uniform float uTime, uLight;
${HAZE}${LINES}${VEINS}${EVENTS}
void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uEye - vWorld);
  float key = max(dot(N, normalize(vec3(-0.42, 0.80, 0.44))), 0.0);
  float fill = max(dot(N, normalize(vec3(0.65, 0.38, -0.52))), 0.0);
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.4);
  float h = vWorld.y;
  float valley = smoothstep(-0.6, 2.4, h) * 0.42 + 0.58;
  float far = length(uEye - vWorld);

  float fine = contour(h, 0.36, 1.15);
  float major = contour(h, 1.44, 1.55);
  float net = grid(vWorld.xz) * (1.0 - smoothstep(14.0, 46.0, far));
  float vein = veins(vWorld.xz * 0.14 + vec2(uTime * 0.018, -uTime * 0.012))
    * (0.72 + 0.28 * sin(uTime * 1.25 + vWorld.x * 0.22 - vWorld.z * 0.18)) * smoothstep(0.5, 3.0, h + 0.2);
  float wave = scanWave(vWorld.xz);
  float alert = alertRings(vWorld.xz, uTime);
  vec2 focus = focusRing(vWorld.xz, uTime);

  vec3 dark = mix(vec3(0.022, 0.032, 0.050), vec3(0.058, 0.078, 0.112), key) * valley;
  dark += vec3(0.030, 0.044, 0.068) * fill * 0.45 + vec3(0.055, 0.088, 0.125) * rim * 0.55;
  dark += vec3(0.38, 0.66, 0.82) * (fine * 0.11 + major * 0.34) + vec3(0.32, 0.50, 0.66) * net * 0.09;
  dark += vec3(0.85, 0.71, 0.42) * vein * 0.72;
  dark += uScanColor * wave * (0.30 + major * 0.75 + fine * 0.35 + net * 0.45);
  dark += vec3(0.90, 0.28, 0.34) * alert * (0.65 + major * 0.65);
  dark += vec3(0.88, 0.73, 0.43) * (focus.x * 1.05 + focus.y);

  vec3 light = mix(vec3(0.865, 0.872, 0.865), vec3(0.966, 0.967, 0.960), key * 0.72 + 0.28) * mix(0.94, 1.0, valley);
  light = mix(light, vec3(0.905, 0.910, 0.904), (1.0 - smoothstep(0.2, 2.6, h)) * 0.28);
  light = mix(light, vec3(0.50, 0.54, 0.58), fine * 0.22);
  light = mix(light, vec3(0.22, 0.38, 0.50), major * 0.48);
  light = mix(light, vec3(0.52, 0.56, 0.60), net * 0.09);
  light = mix(light, vec3(0.68, 0.54, 0.28), clamp(vein * 0.28, 0.0, 0.24));
  light = mix(light, vec3(0.18, 0.44, 0.60), clamp(wave * 0.24, 0.0, 0.28));
  light = mix(light, vec3(0.78, 0.16, 0.22), clamp(alert * 0.56, 0.0, 0.64));
  light = mix(light, vec3(0.64, 0.44, 0.12), clamp(focus.x * 0.76 + focus.y * 0.36, 0.0, 0.70));

  outColor = vec4(mix(mix(dark, light, uLight), haze(uLight), smoothstep(30.0, 74.0, far)), 1.0);
}`)
}

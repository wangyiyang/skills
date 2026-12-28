// 主题字：深色拉丝金属正面、香槟金倒角，反射一间虚拟影棚的柔光箱；棱线另画一遍发光细线。
import { fragment, vertex } from './common.js'

// 字逐个从上方落位，落定后轻微起伏，整体缓慢左右转
const POSE = `
uniform mat4 uVP;
uniform float uTime, uTitleHeight, uTitleScale, uTitleYaw, uReveal, uStagger;
vec3 turn(vec3 p) {
  float c = cos(uTitleYaw), s = sin(uTitleYaw);
  return vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
}
vec3 place(vec3 p, float letter) {
  float left = 1.0 - clamp((uReveal - letter * uStagger) / 0.68, 0.0, 1.0);
  float lift = left * left * left * 3.8 + sin(uTime * 1.05 + letter * 0.85) * 0.06;
  return turn(p * uTitleScale) + vec3(0.0, uTitleHeight + lift, 0.0);
}`

const STUDIO = `
// 影棚环境：头顶主柔光箱、右上暖金侧光、左侧冷色轮廓光
vec3 studio(vec3 R, float light) {
  float sky = clamp(R.y * 0.5 + 0.5, 0.0, 1.0);
  float top = smoothstep(0.55, 0.92, R.y) * (1.0 - smoothstep(0.15, 0.75, abs(R.x)));
  float warm = pow(max(dot(R, normalize(vec3(0.68, 0.42, 0.58))), 0.0), 16.0);
  float cool = pow(max(dot(R, normalize(vec3(-0.74, 0.32, 0.52))), 0.0), 14.0);
  vec3 dark = mix(vec3(0.03, 0.04, 0.06), vec3(0.11, 0.15, 0.21), sky)
    + vec3(0.95, 0.96, 0.98) * top * 0.58 + vec3(0.96, 0.82, 0.54) * warm * 0.72
    + vec3(0.58, 0.82, 0.95) * cool * 0.45 + vec3(0.28, 0.34, 0.42) * exp(-sq(R.y * 5.2)) * 0.35;
  vec3 bright = mix(vec3(0.72, 0.74, 0.76), vec3(0.98, 0.98, 0.96), sky)
    + vec3(1.00, 0.99, 0.96) * top * 0.45 + vec3(0.95, 0.80, 0.52) * warm * 0.52 + vec3(0.65, 0.82, 0.92) * cool * 0.35;
  return mix(dark, bright, light);
}`

export const letters = {
  vertex: vertex(`
layout(location=0) in vec3 aPosition;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aFace; // x 第几个字，y 面的种类：0 正面、1 倒角、2 侧面、3 背面
${POSE}
out vec3 vWorld, vNormal, vLocal;
out float vFace;
void main() {
  vWorld = place(aPosition, aFace.x);
  vNormal = turn(aNormal);
  vLocal = aPosition;
  vFace = aFace.y;
  gl_Position = uVP * vec4(vWorld, 1.0);
}`),
  fragment: fragment(`
in vec3 vWorld, vNormal, vLocal;
in float vFace;
uniform vec3 uEye;
uniform float uTime, uLight, uPulse;
${STUDIO}
vec3 pick(vec3 front, vec3 bevel, vec3 side, vec3 back) {
  return vFace < 0.5 ? front : vFace < 1.5 ? bevel : vFace < 2.5 ? side : back;
}
void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uEye - vWorld);
  vec3 keyDirection = normalize(vec3(-0.38, 0.82, 0.62));
  vec3 warmDirection = normalize(vec3(0.74, 0.34, 0.48));
  float key = max(dot(N, keyDirection), 0.0);
  float warm = max(dot(N, warmDirection), 0.0);
  float keyShine = pow(max(dot(N, normalize(keyDirection + V)), 0.0), 72.0);
  float warmShine = pow(max(dot(N, normalize(warmDirection + V)), 0.0), 36.0);
  float edge = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  // 横向拉丝，以及一道缓慢扫过的反光
  float brush = 0.94 + 0.06 * sin(vLocal.y * 195.0 + sin(vLocal.x * 16.0) * 0.8);
  float sweep = exp(-sq(fract((vLocal.x * 0.75 - vLocal.y * 0.50 - uTime * 0.95) * 0.20) - 0.5) * 85.0);
  vec3 mirrored = studio(reflect(-V, N), uLight);

  vec3 front = (vec3(0.055, 0.078, 0.112) * (0.52 + key * 0.58 + warm * 0.25) + mirrored * 0.36) * brush;
  vec3 bevel = (vec3(0.84, 0.69, 0.39) * (0.58 + key * 0.48) + mirrored * vec3(0.98, 0.86, 0.60) * 0.52) * brush;
  vec3 side = vec3(0.32, 0.25, 0.15) * (0.48 + key * 0.62) + mirrored * vec3(0.85, 0.70, 0.42) * 0.30;
  vec3 dark = pick(front, bevel, side, front * 0.72);
  dark += mix(vec3(0.60, 0.82, 0.92), vec3(0.92, 0.78, 0.48), 0.68) * edge * 0.46;
  dark += vec3(0.98, 0.95, 0.88) * (keyShine * 0.65 + warmShine * 0.22 + sweep * 0.32);
  dark += vec3(0.90, 0.74, 0.42) * uPulse * 0.38;

  front = (vec3(0.16, 0.20, 0.27) * (0.55 + key * 0.52) + mirrored * 0.24) * brush;
  bevel = (vec3(0.72, 0.53, 0.22) * (0.68 + key * 0.42) + mirrored * vec3(0.96, 0.84, 0.58) * 0.36) * brush;
  side = vec3(0.24, 0.28, 0.35) * (0.55 + key * 0.48) + mirrored * 0.18;
  vec3 light = pick(front, bevel, side, front * 0.78);
  light += vec3(0.86, 0.72, 0.45) * edge * 0.34 + vec3(1.0, 0.98, 0.92) * (keyShine * 0.60 + sweep * 0.36);
  light += vec3(0.78, 0.56, 0.22) * uPulse * 0.32;

  outColor = vec4(mix(dark, light, uLight), 1.0);
}`)
}

export const letterEdges = {
  vertex: vertex(`
layout(location=0) in vec3 aPosition;
layout(location=1) in float aLetter;
${POSE}
out float vLetter;
void main() {
  vLetter = aLetter;
  gl_Position = uVP * vec4(place(aPosition, aLetter), 1.0);
}`),
  fragment: fragment(`
in float vLetter;
uniform float uTime, uLight;
void main() {
  float breath = 0.78 + 0.22 * sin(uTime * 1.9 + vLetter * 1.5);
  vec3 dark = mix(vec3(0.76, 0.88, 0.94), vec3(0.92, 0.78, 0.48), 0.72) * breath;
  outColor = vec4(mix(dark, vec3(0.68, 0.48, 0.16), uLight), mix(0.64, 0.55, uLight));
}`)
}

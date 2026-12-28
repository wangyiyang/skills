// 底座、技能柱、书架的两种材质：solid 是不透明实体，glow 是半透明的光柱、流光、玻璃和光环。
import { fragment, HAZE, vertex } from './common.js'

// 书架升起时按离地高度缩放，入库时再微微抬高
const RISE = `
uniform float uRise;
float risen(float above) { return above * mix(0.12, 1.0, uRise); }`

export const solid = {
  vertex: vertex(`
layout(location=0) in vec3 aPosition;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec4 aColor; // 第四位是自发光强度
layout(location=3) in vec2 aPart;  // x 单位编号，0 表示不是书架；y 离地高度
uniform mat4 uVP;
uniform float uIntakeUnit, uIntakeGlow;
${RISE}
out vec3 vWorld, vNormal;
out vec4 vColor;
out vec2 vPart;
void main() {
  vWorld = aPosition;
  if (aPart.x > 0.5) {
    float extra = abs(aPart.x - uIntakeUnit) < 0.5 ? aPart.y * uIntakeGlow * 0.08 : 0.0;
    vWorld.y += risen(aPart.y) + extra - aPart.y;
  }
  vNormal = aNormal;
  vColor = aColor;
  vPart = aPart;
  gl_Position = uVP * vec4(vWorld, 1.0);
}`),
  fragment: fragment(`
in vec3 vWorld, vNormal;
in vec4 vColor;
in vec2 vPart;
uniform vec3 uEye;
uniform float uTime, uLight, uFocusUnit, uIntakeUnit, uIntakeGlow;
${HAZE}
void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uEye - vWorld);
  vec3 L = normalize(vec3(-0.40, 0.84, 0.46));
  float key = max(dot(N, L), 0.0);
  float shine = pow(max(dot(N, normalize(L + V)), 0.0), 40.0);
  float rim = pow(1.0 - max(dot(N, V), 0.0), 2.8);
  float glow = vColor.a;

  vec3 dark = vColor.rgb * (0.42 + key * 0.62) + vColor.rgb * glow * 0.58;
  dark += vec3(0.75, 0.84, 0.92) * shine * (0.28 + (1.0 - glow) * 0.22);
  dark += vec3(0.45, 0.68, 0.84) * rim * (0.18 + glow * 0.22);
  // 浅色主题里把底色提亮，深色金属不会变成黑块
  vec3 base = mix(vColor.rgb * 0.92 + vec3(0.14), vColor.rgb * 0.84, glow);
  vec3 light = base * (0.62 + key * 0.46) + base * glow * 0.24 + vec3(1.0) * shine * 0.22;
  vec3 color = mix(dark, light, uLight);

  // 选中或正在入库的书架，自下而上扫过一道金光
  bool filling = abs(vPart.x - uIntakeUnit) < 0.5;
  if (vPart.x > 0.5 && (filling || abs(vPart.x - uFocusUnit) < 0.5)) {
    float wave = exp(-sq(fract(vPart.y * 0.42 - uTime * 0.58) - 0.5) * 32.0);
    float steady = filling ? 0.38 + uIntakeGlow * 0.92 : 0.28;
    color += mix(vec3(0.90, 0.76, 0.46), vec3(0.72, 0.50, 0.16), uLight) * (wave * 0.55 + steady * 0.36);
  }
  outColor = vec4(mix(color, haze(uLight), smoothstep(38.0, 82.0, length(uEye - vWorld))), 1.0);
}`)
}

export const glow = {
  vertex: vertex(`
layout(location=0) in vec3 aPosition;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec4 aColor;
layout(location=3) in vec2 aKind; // x 沿长度的位置，玻璃则为离地高度；y 种类，见 mesh/glow.js
uniform mat4 uVP;
${RISE}
out vec3 vWorld, vNormal;
out vec4 vColor;
out vec2 vKind;
void main() {
  vWorld = aPosition;
  if (aKind.y > 1.5 && aKind.y < 2.5) vWorld.y += risen(aKind.x) - aKind.x;
  vNormal = aNormal;
  vColor = aColor;
  vKind = aKind;
  gl_Position = uVP * vec4(vWorld, 1.0);
}`),
  fragment: fragment(`
in vec3 vWorld, vNormal;
in vec4 vColor;
in vec2 vKind;
uniform vec3 uEye;
uniform float uTime, uLight;
void main() {
  vec3 N = normalize(vNormal);
  float edge = pow(1.0 - abs(dot(N, normalize(uEye - vWorld))), 2.2);
  float along = vKind.x, kind = vKind.y, alpha = vColor.a;
  vec3 color = vColor.rgb;
  if (kind < 0.5) { // 光柱：两端淡出，缓慢流动
    float fade = (1.0 - smoothstep(0.08, 1.0, along)) * smoothstep(0.0, 0.06, along);
    alpha *= fade * (0.86 + 0.14 * sin(along * 16.0 - uTime * 3.6)) * (0.52 + (1.0 - edge) * 0.48);
    color *= mix(1.08, 0.78, uLight);
  } else if (kind < 1.5) { // 线路流光
    alpha *= 0.58 + 0.42 * pow(0.5 + 0.5 * sin(along * 14.0 - uTime * 3.2), 3.0);
    color *= mix(1.12, 0.78, uLight);
  } else if (kind < 2.5) { // 书架玻璃：正对着几乎透明，只在边缘反光，看得清里面的书
    float roof = step(0.75, abs(N.y));
    float board = (1.0 - roof) * (1.0 - smoothstep(0.0, 0.045, abs(fract(vWorld.y * 1.15) - 0.5)));
    alpha = clamp(mix(alpha * (0.08 + edge * 0.82) + board * 0.07, alpha * 0.12, roof), 0.0, 0.34);
    color = mix(color * (0.72 + edge * 0.65), color * 0.52, uLight);
  } else { // 地面光环
    alpha *= 0.76 + 0.24 * sin(uTime * 2.0 + along * 6.28);
    color *= mix(1.08, 0.76, uLight);
  }
  alpha *= 1.0 - smoothstep(38.0, 82.0, length(uEye - vWorld));
  outColor = vec4(color, clamp(alpha, 0.0, 0.90));
}`)
}

export const particles = {
  vertex: vertex(`
layout(location=0) in vec3 aPosition;
layout(location=1) in vec4 aColor;
layout(location=2) in float aSize;
uniform mat4 uVP;
uniform float uPixelRatio;
out vec4 vColor;
void main() {
  gl_Position = uVP * vec4(aPosition, 1.0);
  gl_PointSize = clamp(aSize * 165.0 * uPixelRatio / max(gl_Position.w, 1.0), 1.2, 13.0);
  vColor = aColor;
}`),
  fragment: fragment(`
in vec4 vColor;
uniform float uLight;
void main() {
  float r = length(gl_PointCoord - 0.5);
  if (r > 0.5) discard;
  float core = exp(-r * r * 22.0);
  float halo = (1.0 - smoothstep(0.0, 0.5, r)) * 0.42;
  vec3 color = mix(vColor.rgb * (0.95 + core * 0.45), vColor.rgb * 0.68, uLight);
  outColor = vec4(color, clamp((core + halo) * vColor.a * mix(0.82, 0.58, uLight), 0.0, 0.92));
}`)
}

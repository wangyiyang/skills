// 后期处理：取出高光、模糊成泛光，再和场景合成并压到屏幕能显示的亮度。
import { fragment, SCREEN } from './common.js'

export const highlight = {
  vertex: SCREEN,
  fragment: fragment(`
in vec2 vUv;
uniform sampler2D uImage;
uniform float uThreshold;
void main() {
  vec3 color = texture(uImage, vUv).rgb;
  float brightness = dot(color, vec3(0.2126, 0.7152, 0.0722));
  outColor = vec4(color * smoothstep(uThreshold, uThreshold + 0.36, brightness), 1.0);
}`)
}

// 单方向九点模糊，横竖各跑一遍
export const blur = {
  vertex: SCREEN,
  fragment: fragment(`
in vec2 vUv;
uniform sampler2D uImage;
uniform vec2 uStep;
vec3 pair(vec2 offset) { return texture(uImage, vUv + offset).rgb + texture(uImage, vUv - offset).rgb; }
void main() {
  vec3 color = texture(uImage, vUv).rgb * 0.227027;
  color += pair(uStep * 1.384615) * 0.316216 + pair(uStep * 3.230769) * 0.070270;
  outColor = vec4(color, 1.0);
}`)
}

export const composite = {
  vertex: SCREEN,
  fragment: fragment(`
in vec2 vUv;
uniform sampler2D uScene, uGlow;
uniform float uGlowStrength, uLight;
vec3 filmic(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
float grain(vec2 uv) { return fract(sin(dot(uv * vec2(127.1, 311.7), vec2(12.9898, 78.233))) * 43758.5453) - 0.5; }
void main() {
  vec3 scene = texture(uScene, vUv).rgb;
  vec3 glow = texture(uGlow, vUv).rgb * uGlowStrength;
  vec3 color = mix(filmic((scene + glow) * 1.08), clamp(scene + glow * 0.10, 0.0, 1.0), uLight);
  // 四角略暗；叠一层极淡的颗粒，渐变处不出色带
  vec2 d = vUv - 0.5;
  color *= clamp(1.0 - dot(d, d) * mix(0.42, 0.09, uLight), 0.66, 1.0);
  color += grain(vUv * 512.0) * mix(0.010, 0.004, uLight);
  outColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}`)
}

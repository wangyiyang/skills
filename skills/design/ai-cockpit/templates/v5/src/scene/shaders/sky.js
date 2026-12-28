// 天空：从地平线到天顶的渐变。深色主题在地平线上方留一道淡金微光。
import { fragment, SCREEN } from './common.js'

export const sky = {
  vertex: SCREEN,
  fragment: fragment(`
in vec2 vUv;
uniform float uLight;
void main() {
  float h = clamp(vUv.y, 0.0, 1.0);
  vec3 dark = mix(vec3(0.052, 0.072, 0.104), vec3(0.028, 0.042, 0.068), smoothstep(0.0, 0.48, h));
  dark = mix(dark, vec3(0.018, 0.025, 0.042), smoothstep(0.38, 1.0, h));
  dark += vec3(0.085, 0.068, 0.036) * exp(-sq((h - 0.34) * 5.6)) * 0.42;
  vec3 light = mix(vec3(0.962, 0.964, 0.954), vec3(0.922, 0.929, 0.918), smoothstep(0.08, 1.0, h));
  outColor = vec4(mix(dark, light, uLight), 1.0);
}`)
}

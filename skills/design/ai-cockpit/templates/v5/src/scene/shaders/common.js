// 各着色器共用的开头和小函数。
export const vertex = source => `#version 300 es
${source}`

// sq 代替 pow(x, 2.0)：底数为负时 pow 的结果不确定
export const fragment = source => `#version 300 es
precision highp float;
out vec4 outColor;
float sq(float x) { return x * x; }
${source}`

// 远处融进地平线的颜色，深浅两套主题
export const HAZE = `
vec3 haze(float light) { return mix(vec3(0.032, 0.046, 0.070), vec3(0.948, 0.950, 0.942), light); }`

// 覆盖整个画面的四边形，后期处理共用
export const SCREEN = vertex(`
layout(location=0) in vec2 aPosition;
out vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`)

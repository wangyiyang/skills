// 离屏缓冲：场景先画到整屏的一张，泛光在两张半分辨率的缓冲之间来回模糊。

function createTarget(gl, width, height, withDepth) {
  const framebuffer = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
  for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, name, gl.LINEAR)
  for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
  let depth = null
  if (withDepth) {
    depth = gl.createRenderbuffer()
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth)
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth)
  }
  return {
    framebuffer, texture, width, height,
    dispose() {
      gl.deleteFramebuffer(framebuffer)
      gl.deleteTexture(texture)
      gl.deleteRenderbuffer(depth)
    }
  }
}

export function createTargets(gl) {
  const targets = {}
  return Object.assign(targets, {
    resize(width, height) {
      for (const name of ['scene', 'glow', 'spare']) targets[name]?.dispose()
      const half = size => Math.max(2, Math.floor(size / 2))
      targets.scene = createTarget(gl, width, height, true)
      targets.glow = createTarget(gl, half(width), half(height))
      targets.spare = createTarget(gl, half(width), half(height))
    }
  })
}

// target 为 null 表示直接画到屏幕
export function bindTarget(gl, target) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, target?.framebuffer ?? null)
  gl.viewport(0, 0, target?.width ?? gl.drawingBufferWidth, target?.height ?? gl.drawingBufferHeight)
}

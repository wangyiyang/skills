// WebGL2 的几样基本操作：编译着色器、按名字设置参数、上传和绘制网格。

function compile(gl, type, source) {
  const shader = gl.createShader(type)
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error('着色器编译失败：' + gl.getShaderInfoLog(shader))
  return shader
}

// 贴图参数直接传贴图对象，贴图单元按出现顺序分配
function setter(gl, type, location, nextUnit) {
  switch (type) {
    case gl.FLOAT: return value => gl.uniform1f(location, value)
    case gl.INT: return value => gl.uniform1i(location, value)
    case gl.FLOAT_VEC2: return value => gl.uniform2fv(location, value)
    case gl.FLOAT_VEC3: return value => gl.uniform3fv(location, value)
    case gl.FLOAT_MAT4: return value => gl.uniformMatrix4fv(location, false, value)
    case gl.SAMPLER_2D: {
      const unit = nextUnit()
      return texture => {
        gl.activeTexture(gl.TEXTURE0 + unit)
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.uniform1i(location, unit)
      }
    }
    default: throw Error('着色器参数类型未支持：' + type)
  }
}

export function createShader(gl, { vertex, fragment }) {
  const program = gl.createProgram()
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertex))
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragment))
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('着色器链接失败：' + gl.getProgramInfoLog(program))
  const set = {}
  let units = 0
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
    const { name, type } = gl.getActiveUniform(program, i)
    set[name.replace('[0]', '')] = setter(gl, type, gl.getUniformLocation(program, name), () => units++)
  }
  return { program, set }
}

// 时间、镜头这类公共参数会整组传给每个着色器，没有用到的跳过
export function useShader(gl, { program, set }, ...groups) {
  gl.useProgram(program)
  for (const values of groups) for (const name in values) set[name]?.(values[name])
}

// attributes 为 [[数据, 每个顶点几个数], …]，依次对应着色器里 location 0、1、2…。
// 传入已有的 mesh 时沿用它的缓冲，只换内容
export function uploadMesh(gl, attributes, { mesh, indices, usage = gl.STATIC_DRAW } = {}) {
  const target = mesh ?? { vao: gl.createVertexArray(), buffers: attributes.map(() => gl.createBuffer()) }
  gl.bindVertexArray(target.vao)
  attributes.forEach(([data, size], location) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, target.buffers[location])
    gl.bufferData(gl.ARRAY_BUFFER, data, usage)
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0)
  })
  target.count = attributes[0][0].length / attributes[0][1]
  if (indices) {
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, usage)
    target.indexed = indices.length
  }
  return target
}

export function drawMesh(gl, { vao, count, indexed }, mode = gl.TRIANGLES) {
  gl.bindVertexArray(vao)
  if (indexed) gl.drawElements(mode, indexed, gl.UNSIGNED_INT, 0)
  else gl.drawArrays(mode, 0, count)
}

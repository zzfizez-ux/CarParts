const vertexSource = `
attribute vec3 position;
attribute vec3 normal;
attribute vec3 color;
uniform mat4 model;
uniform mat4 viewProjection;
varying vec3 surfacePosition;
varying vec3 surfaceNormal;
varying vec3 surfaceColor;
void main() {
  vec4 worldPosition = model * vec4(position, 1.0);
  surfacePosition = worldPosition.xyz;
  surfaceNormal = mat3(model) * normal;
  surfaceColor = color;
  gl_Position = viewProjection * worldPosition;
}`;

const fragmentSource = `
precision mediump float;
uniform vec3 camera;
varying vec3 surfacePosition;
varying vec3 surfaceNormal;
varying vec3 surfaceColor;
void main() {
  vec3 n = normalize(surfaceNormal);
  vec3 eye = normalize(camera - surfacePosition);
  vec3 light = normalize(vec3(0.6, 1.0, 0.7));
  float diffuse = max(dot(n, light), 0.0);
  float fill = max(dot(n, normalize(vec3(-0.8, 0.35, -0.6))), 0.0);
  float highlight = pow(max(dot(n, normalize(light + eye)), 0.0), 55.0);
  float rim = pow(1.0 - max(dot(n, eye), 0.0), 3.0);
  vec3 base = pow(surfaceColor, vec3(2.2));
  vec3 lit = base * (0.3 + 0.8 * diffuse + 0.26 * fill);
  lit += vec3(0.55, 0.66, 0.8) * highlight * 0.42;
  lit += vec3(0.12, 0.18, 0.24) * rim * 0.35;
  gl_FragColor = vec4(pow(lit, vec3(1.0 / 2.2)), 1.0);
}`;

function multiply(a, b) {
  const result = new Float32Array(16);
  for (let column = 0; column < 4; column++) {
    for (let row = 0; row < 4; row++) {
      for (let index = 0; index < 4; index++) {
        result[column * 4 + row] += a[index * 4 + row] * b[column * 4 + index];
      }
    }
  }
  return result;
}

function perspective(aspect) {
  const focal = 1 / Math.tan(38 * Math.PI / 360);
  const near = 0.1, far = 60;
  return new Float32Array([
    focal / aspect, 0, 0, 0,
    0, focal, 0, 0,
    0, 0, (far + near) / (near - far), -1,
    0, 0, 2 * far * near / (near - far), 0
  ]);
}

const unit = vector => {
  const length = Math.hypot(...vector) || 1;
  return vector.map(value => value / length);
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a.reduce((sum, value, index) => sum + value * b[index], 0);

function lookAt(camera) {
  const z = unit([camera[0], camera[1] - 0.7, camera[2]]);
  const x = unit(cross([0, 1, 0], z));
  const y = cross(z, x);
  return new Float32Array([
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    -dot(x, camera), -dot(y, camera), -dot(z, camera), 1
  ]);
}

export function createShowroomRenderer(canvas, onUnavailable) {
  const gl = canvas.getContext("webgl", {alpha: true, antialias: true, powerPreference: "low-power"});
  if (!gl) return null;

  function shader(type, source) {
    const result = gl.createShader(type);
    gl.shaderSource(result, source);
    gl.compileShader(result);
    if (!gl.getShaderParameter(result, gl.COMPILE_STATUS)) throw new Error("3D shader could not load");
    return result;
  }

  const program = gl.createProgram();
  const vertex = shader(gl.VERTEX_SHADER, vertexSource);
  const fragment = shader(gl.FRAGMENT_SHADER, fragmentSource);
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("3D renderer could not start");
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.clearColor(0, 0, 0, 0);

  const attributes = ["position", "normal", "color"].map(name => ({
    location: gl.getAttribLocation(program, name), buffer: gl.createBuffer()
  }));
  const uniforms = Object.fromEntries(["model", "viewProjection", "camera"].map(name => [name, gl.getUniformLocation(program, name)]));
  let vertexCount = 0;
  let lost = false;
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    lost = true;
    onUnavailable();
  });

  return {
    setMesh(mesh) {
      [mesh.positions, mesh.normals, mesh.colors].forEach((values, index) => {
        const attribute = attributes[index];
        gl.bindBuffer(gl.ARRAY_BUFFER, attribute.buffer);
        gl.bufferData(gl.ARRAY_BUFFER, values instanceof Float32Array ? values : new Float32Array(values), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(attribute.location);
        gl.vertexAttribPointer(attribute.location, 3, gl.FLOAT, false, 0, 0);
      });
      vertexCount = mesh.positions.length / 3;
    },
    draw(angle, elevation = 0.38, zoom = 1) {
      if (lost) return;
      const width = canvas.clientWidth, height = canvas.clientHeight;
      if (!width || !height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.75);
      const pixelWidth = Math.round(width * ratio), pixelHeight = Math.round(height * ratio);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const distance = 8.2 * zoom * Math.max(1, 0.92 / (width / height));
      const camera = [distance * 0.72 * Math.cos(elevation), distance * Math.sin(elevation) + 0.7, distance * 0.69 * Math.cos(elevation)];
      const cosine = Math.cos(angle), sine = Math.sin(angle);
      const model = new Float32Array([cosine, 0, -sine, 0, 0, 1, 0, 0, sine, 0, cosine, 0, 0, 0, 0, 1]);
      gl.uniformMatrix4fv(uniforms.model, false, model);
      gl.uniformMatrix4fv(uniforms.viewProjection, false, multiply(perspective(width / height), lookAt(camera)));
      gl.uniform3fv(uniforms.camera, camera);
      gl.drawArrays(gl.TRIANGLES, 0, vertexCount);
    }
  };
}

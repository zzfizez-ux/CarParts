const vertexSource = `
attribute vec3 position;
attribute vec3 normal;
attribute vec3 color;
uniform mat4 model;
uniform mat4 viewProjection;
varying mediump vec3 surfacePosition;
varying mediump vec3 surfaceNormal;
varying mediump vec3 surfaceColor;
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
varying mediump vec3 surfacePosition;
varying mediump vec3 surfaceNormal;
varying mediump vec3 surfaceColor;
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

function createSoftwareRenderer(canvas) {
  const context = canvas.getContext("2d");
  if (!context) return null;
  let mesh;
  return {
    maxFps: 24,
    setMesh(value) { mesh = value; },
    draw(angle, elevation = 0.38, zoom = 1) {
      if (!mesh) return;
      const width = canvas.clientWidth, height = canvas.clientHeight;
      if (!width || !height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      const distance = 7.1 * zoom * Math.max(1, 0.92 / (width / height));
      const camera = [distance * 0.72 * Math.cos(elevation), distance * Math.sin(elevation) + 0.7, distance * 0.69 * Math.cos(elevation)];
      const matrix = multiply(perspective(width / height), lookAt(camera));
      const cosine = Math.cos(angle), sine = Math.sin(angle);
      const light = unit([0.6, 1, 0.7]);
      const fill = unit([-0.8, 0.35, -0.6]);
      const triangles = [];
      const projected = new Float32Array(mesh.positions.length);
      for (let index = 0; index < mesh.positions.length; index += 3) {
        const x = cosine * mesh.positions[index] + sine * mesh.positions[index + 2];
        const y = mesh.positions[index + 1];
        const z = -sine * mesh.positions[index] + cosine * mesh.positions[index + 2];
        const w = matrix[3] * x + matrix[7] * y + matrix[11] * z + matrix[15];
        projected[index] = ((matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12]) / w + 1) * width / 2;
        projected[index + 1] = (1 - (matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13]) / w) * height / 2;
        projected[index + 2] = (matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14]) / w;
      }
      for (let index = 0; index < projected.length; index += 9) {
        const area = (projected[index + 3] - projected[index]) * (projected[index + 7] - projected[index + 1]) - (projected[index + 6] - projected[index]) * (projected[index + 4] - projected[index + 1]);
        if (Math.abs(area) < 0.1) continue;
        const normal = [cosine * mesh.normals[index] + sine * mesh.normals[index + 2], mesh.normals[index + 1], -sine * mesh.normals[index] + cosine * mesh.normals[index + 2]];
        // Draw both sides of the original mesh, including its glazed surfaces.
        if (dot(normal, camera) < 0) for (let axis = 0; axis < 3; axis++) normal[axis] *= -1;
        const brightness = 0.39 + 0.7 * Math.max(0, dot(normal, light)) + 0.22 * Math.max(0, dot(normal, fill));
        const color = mesh.colors.slice(index, index + 3).map(value => Math.min(255, Math.round(value * brightness * 255)));
        triangles.push({index, depth: projected[index + 2] + projected[index + 5] + projected[index + 8], color: `rgb(${color[0]},${color[1]},${color[2]})`});
      }
      triangles.sort((a, b) => b.depth - a.depth);
      for (const {index, color} of triangles) {
        context.beginPath();
        context.moveTo(projected[index], projected[index + 1]);
        context.lineTo(projected[index + 3], projected[index + 4]);
        context.lineTo(projected[index + 6], projected[index + 7]);
        context.closePath();
        context.fillStyle = color;
        context.fill();
      }
    }
  };
}

export function createShowroomRenderer(canvas, onUnavailable) {
  const gl = canvas.getContext("webgl", {alpha: true, antialias: true, powerPreference: "low-power"});
  if (!gl) return createSoftwareRenderer(canvas);

  function shader(type, source) {
    const result = gl.createShader(type);
    gl.shaderSource(result, source);
    gl.compileShader(result);
    if (!gl.getShaderParameter(result, gl.COMPILE_STATUS)) throw new Error("3D shader could not load: " + gl.getShaderInfoLog(result));
    return result;
  }

  const program = gl.createProgram();
  const vertex = shader(gl.VERTEX_SHADER, vertexSource);
  const fragment = shader(gl.FRAGMENT_SHADER, fragmentSource);
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("3D renderer could not start: " + gl.getProgramInfoLog(program));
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
    maxFps: 40,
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
      const distance = 7.1 * zoom * Math.max(1, 0.92 / (width / height));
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

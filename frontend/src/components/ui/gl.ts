// What the site's WebGL drawings share: the portrait, the films, the wall of code
// and what is behind the page.

// One triangle that covers the canvas; the fragment shader does the drawing.
const COVER = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

// The program, in use, or null where it does not compile.
export function programOf(gl: WebGL2RenderingContext, fragment: string, vertex = COVER) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  return program;
}

export function placesOf<Name extends string>(gl: WebGL2RenderingContext, program: WebGLProgram, names: readonly Name[]) {
  return Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)])) as Record<Name, WebGLUniformLocation | null>;
}

// A texture for each of the program's samplers, with the filter named for it.
// Each keeps a unit of its own, so the function returned only has to turn to one
// before something is loaded into it.
export function texturesOf<Name extends string>(gl: WebGL2RenderingContext, program: WebGLProgram, filters: Record<Name, GLenum>) {
  const names = Object.keys(filters) as Name[];
  const turnTo = (name: Name) => gl.activeTexture(gl.TEXTURE0 + names.indexOf(name));
  names.forEach((name, unit) => {
    turnTo(name);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filters[name]);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filters[name]);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(program, name), unit);
  });
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); // rows of any length
  return turnTo;
}

// Gives the canvas as many pixels as the screen has for it, two to one of CSS at
// most.
export function fitCanvas(gl: WebGL2RenderingContext, canvas: HTMLCanvasElement) {
  const { clientWidth: width, clientHeight: height } = canvas;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  gl.viewport(0, 0, canvas.width, canvas.height);
  return { width, height, ratio };
}

export type Colour = [red: number, green: number, blue: number];

// A colour token of tokens.css, as the shader takes it. The token names a
// colour for each theme; asked for as the element's own, it is the one that
// holds there.
export function colourOf(element: HTMLElement, token: string) {
  element.style.color = `var(${token})`;
  const parts = getComputedStyle(element).color.match(/[\d.]+/g)!;
  element.style.color = "";
  return parts.slice(0, 3).map((part) => Number(part) / 255) as Colour;
}

// Every printable ASCII character, sixteen a row, in cells of this size.
export function glyphSheet(width: number, height: number, font: string) {
  const sheet = document.createElement("canvas");
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  sheet.width = w * 16;
  sheet.height = h * 6;
  const pen = sheet.getContext("2d")!;
  pen.fillStyle = "white";
  pen.textAlign = "center";
  pen.textBaseline = "alphabetic";
  pen.font = font;
  for (let c = 1; c < 95; c++) pen.fillText(String.fromCharCode(c + 32), ((c % 16) + 0.5) * w, (Math.floor(c / 16) + 0.8) * h, w);
  return sheet;
}

// Whether the processor draws this and not a graphics card. A browser may say
// so when asked for the context, but not every one does.
export function inSoftware(gl: WebGL2RenderingContext) {
  let name = String(gl.getParameter(gl.RENDERER));
  const card = name === "WebKit WebGL" && gl.getExtension("WEBGL_debug_renderer_info");
  if (card) name = String(gl.getParameter(card.UNMASKED_RENDERER_WEBGL));
  return /swiftshader|llvmpipe|softpipe|basic render|software/i.test(name);
}

// Whether a drawing can be read back as it was made. A browser that hides its
// visitor from trackers may answer with noise.
export function readsTrue() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 4;
  const pen = canvas.getContext("2d", { willReadFrequently: true })!;
  pen.fillRect(0, 0, 4, 4);
  return pen.getImageData(0, 0, 4, 4).data.every((value, i) => value === (i % 4 === 3 ? 255 : 0));
}

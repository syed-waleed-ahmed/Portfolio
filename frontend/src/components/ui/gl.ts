// What the site's WebGL drawings share: the portrait, the flow and the title.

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

// A colour token of tokens.css, as the shader takes it. The token names a
// colour for each theme; asked for as the element's own, it is the one that
// holds there.
export function colourOf(element: HTMLElement, token: string) {
  element.style.color = `var(${token})`;
  const parts = getComputedStyle(element).color.match(/[\d.]+/g)!;
  element.style.color = "";
  return parts.slice(0, 3).map((part) => Number(part) / 255) as [number, number, number];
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
  const card = gl.getExtension("WEBGL_debug_renderer_info");
  return /swiftshader|llvmpipe|softpipe|basic render|software/i.test(String(gl.getParameter(card ? card.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
}

/**
 * Runs HLSL-style fragment code in WebGL2. The learner writes `float4 frag(float2 uv)` exactly as they
 * would inside a Unity Custom Function; macros translate it to GLSL ES 3.0.
 * mul(a,b) -> b*a is exact, because GLSL fills matrices column-first and HLSL row-first (one is the other's transpose).
 */
const SHIM = `#version 300 es
precision highp float; precision highp int;
#define float2 vec2
#define float3 vec3
#define float4 vec4
#define float2x2 mat2
#define float3x3 mat3
#define float4x4 mat4
#define half float
#define half2 vec2
#define half3 vec3
#define half4 vec4
#define int2 ivec2
#define int3 ivec3
#define uint2 uvec2
#define uint3 uvec3
#define bool2 bvec2
#define static
#define lerp mix
#define frac fract
#define atan2 atan
#define ddx dFdx
#define ddy dFdy
#define rsqrt inversesqrt
#define rcp(x) (1.0/(x))
#define log10(x) (log(x)*0.4342944819)
#define saturate(x) clamp(x,0.0,1.0)
#define mul(a,b) ((b)*(a))
#define fmod(a,b) ((a)-(b)*trunc((a)/(b)))
#define clip(x) { if ((x) < 0.0) discard; }
#define PI 3.14159265359
#define TAU 6.28318530718
uniform float4 _Time; uniform float2 _Mouse; uniform float2 _Resolution; uniform float _Aspect;
in vec2 vUv; out vec4 outColor;
`;
export const buildFragment = (hlsl: string, uniforms: string[], vec2s: string[] = []) =>
  SHIM +
  uniforms.map((u) => `uniform float _${u};`).join('') +
  vec2s.map((u) => `uniform vec2 _${u};`).join('') +
  `\n#line 1\n${hlsl}\nvoid main(){ outColor = frag(vUv); outColor.a = 1.0; }`;

const VERT = `#version 300 es
in vec2 p; out vec2 vUv; void main(){ vUv = p*0.5+0.5; gl_Position = vec4(p,0.,1.); }`;

/** GLSL messages talk about vec/mat; translate them back to the names the learner typed. */
const translate = (log: string) =>
  log
    .replace(/\0/g, '')
    .trim()
    .split('\n')
    .slice(0, 4)
    .map((l) => {
      const m = l.match(/ERROR: \d+:(\d+): (.*)/);
      const s = (m ? `Line ${m[1]}: ${m[2]}` : l)
        .replace(/\b[ui]?vec([234])\b/g, 'float$1')
        .replace(/\bmat([234])\b/g, 'float$1x$1')
        .replace(/\bfract\b/g, 'frac')
        .replace(/\bmix\b/g, 'lerp')
        .replace(/highp |mediump /g, '');
      return s;
    })
    .join('\n');

export class ShaderRunner {
  private gl: WebGL2RenderingContext;
  private prog: WebGLProgram | null = null;
  private loc = new Map<string, WebGLUniformLocation | null>();
  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
    if (!gl)
      throw new Error(
        'WebGL 2 is not available in this browser, so shader figures cannot run. Enable hardware acceleration or try another browser.',
      );
    this.gl = gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  }
  /** Returns an error message, or '' on success. A failed compile keeps the last good program running. */
  compile(frag: string): string {
    const gl = this.gl,
      mk = (type: number, src: string) => {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) {
          const e = gl.getShaderInfoLog(s) ?? 'Unknown compile error';
          gl.deleteShader(s);
          throw new Error(translate(e));
        }
        return s;
      };
    try {
      const p = gl.createProgram()!,
        v = mk(gl.VERTEX_SHADER, VERT),
        f = mk(gl.FRAGMENT_SHADER, frag);
      gl.attachShader(p, v);
      gl.attachShader(p, f);
      gl.bindAttribLocation(p, 0, 'p');
      gl.linkProgram(p);
      gl.deleteShader(v);
      gl.deleteShader(f);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS))
        throw new Error(translate(gl.getProgramInfoLog(p) ?? 'Link error'));
      if (this.prog) gl.deleteProgram(this.prog);
      this.prog = p;
      this.loc.clear();
      gl.useProgram(p);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      return '';
    } catch (e) {
      return (e as Error).message;
    }
  }
  private at(n: string) {
    if (!this.loc.has(n)) this.loc.set(n, this.gl.getUniformLocation(this.prog!, n));
    return this.loc.get(n)!;
  }
  render(u: Record<string, number | [number, number]>, t: number) {
    const gl = this.gl;
    if (!this.prog) return;
    const { width: w, height: h } = gl.canvas;
    gl.viewport(0, 0, w, h);
    gl.uniform4f(this.at('_Time'), t / 20, t, t * 2, t * 3);
    gl.uniform2f(this.at('_Resolution'), w, h);
    gl.uniform1f(this.at('_Aspect'), w / h);
    for (const k in u) {
      const v = u[k];
      typeof v === 'number' ? gl.uniform1f(this.at('_' + k), v) : gl.uniform2f(this.at('_' + k), v[0], v[1]);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  dispose() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

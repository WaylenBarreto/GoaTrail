import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../context/ThemeContext';

interface SilkShaderCanvasProps {
  variant: 'hero' | 'fixed';
}

const VERT = `attribute vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}`;

const FRAG = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec3 u_colors[8];
uniform vec4 u_scene;
uniform vec4 u_shape;
uniform vec4 u_surface;
uniform vec4 u_finish;
uniform vec4 u_transform;
uniform vec4 u_space;
uniform vec4 u_cursor;
#define u_resolution u_scene.xy
#define u_time u_scene.z
#define u_colorCount u_scene.w
#define u_scale u_shape.x
#define u_intensity u_shape.y
#define u_paramA u_shape.z
#define u_warp u_shape.w
#define u_detail u_surface.x
#define u_contrast u_surface.y
#define u_brightness u_surface.z
#define u_saturation u_surface.w
#define u_hue u_finish.x
#define u_vignette u_finish.y
#define u_blur u_finish.z
#define u_grain u_finish.w
#ifdef GL_FRAGMENT_PRECISION_HIGH
#define u_seed u_transform.x
#else
#define u_seed mod(u_transform.x, 31.0)
#endif
#define u_rotate u_transform.y
#define u_drift u_transform.z
#define u_oklab u_transform.w
#define u_offset u_space.xy
#define u_mouse u_space.zw
#define u_cursorPresence u_cursor.x
#define u_cursorEffect u_cursor.y
#define u_cursorStrength u_cursor.z
#define u_cursorRadius u_cursor.w
float grainHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec3 srgbToLinear(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
}
vec3 linearToSrgb(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
vec3 linToOklab(vec3 c) {
  float l = 0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b;
  float m = 0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b;
  float s = 0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b;
  l = pow(max(l, 0.0), 1.0 / 3.0);
  m = pow(max(m, 0.0), 1.0 / 3.0);
  s = pow(max(s, 0.0), 1.0 / 3.0);
  return vec3(
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s);
}
vec3 oklabToLin(vec3 c) {
  float l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
  float m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
  float s = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
  l = l * l * l; m = m * m * m; s = s * s * s;
  return vec3(
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s);
}
vec3 mixColour(vec3 a, vec3 b, float t) {
  if (u_oklab > 0.5) {
    vec3 la = linToOklab(srgbToLinear(a));
    vec3 lb = linToOklab(srgbToLinear(b));
    return clamp(linearToSrgb(oklabToLin(mix(la, lb, t))), 0.0, 1.0);
  }
  return mix(a, b, t);
}
vec3 palette(float x) {
  float n = max(u_colorCount - 1.0, 1.0);
  float f = clamp(x, 0.0, 1.0) * n;
  vec3 col = u_colors[0];
  for (int i = 0; i < 7; i++) {
    if (float(i) < n)
      col = mixColour(col, u_colors[i + 1], smoothstep(0.0, 1.0, clamp(f - float(i), 0.0, 1.0)));
  }
  return col;
}
vec3 shade(vec2 uv, vec2 p, float t) {
  vec2 q = p * 1.6;
  float amp = 0.25 + u_intensity * 0.85;
  for (float i = 1.0; i < 5.0; i += 1.0) {
    q.x += amp / i * cos(i * 2.4 * q.y + t * 0.8 + u_seed);
    q.y += amp / i * cos(i * 1.7 * q.x + t * 0.6);
  }
  return palette(0.5 + 0.5 * sin(q.x + q.y));
}
void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution.xy;
  vec2 p = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / min(u_resolution.x, u_resolution.y);
  p *= u_scale;
  p += u_offset;
  vec3 col = shade(uv, p, u_time);
  if (abs(u_contrast - 1.0) > 0.0001)
    col = (col - 0.5) * u_contrast + 0.5;
  if (abs(u_saturation - 1.0) > 0.0001) {
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(vec3(luma), col, u_saturation);
  }
  if (abs(u_brightness) > 0.0001)
    col += u_brightness;
  if (u_grain > 0.0001)
    col += (grainHash(gl_FragCoord.xy + vec2(u_seed * 17.0, u_seed * 31.0)) - 0.5) * u_grain;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

const UNIFORMS = {
  colors: [
    [0, 0, 0],
    [0.5490196078431373, 0.5490196078431373, 0.5490196078431373],
    [0, 0, 0],
    [0.5490196078431373, 0.5490196078431373, 0.5490196078431373],
    [0.5490196078431373, 0.5490196078431373, 0.5490196078431373],
    [0.5490196078431373, 0.5490196078431373, 0.5490196078431373],
    [0.5490196078431373, 0.5490196078431373, 0.5490196078431373],
    [0.5490196078431373, 0.5490196078431373, 0.5490196078431373],
  ],
  colorCount: 4,
  scale: 1.26,
  intensity: 0.09,
  paramA: 0.5,
  warp: 0.0,
  detail: 2.4,
  contrast: 1.113,
  brightness: -0.07,
  saturation: 0.0,
  hue: 0.0,
  vignette: 0.0,
  blur: 0.0,
  grain: 0.175,
  seed: 1581.0,
  rotate: 0.0,
  offsetX: -0.23,
  offsetY: 0.0,
  drift: 0.0,
  oklab: 1.0,
  timeScale: 0.309,
};

const LIGHT_SILK_COLORS = [
  [1.0, 1.0, 1.0],
  [0.34, 0.34, 0.36],
  [1.0, 1.0, 1.0],
  [0.34, 0.34, 0.36],
  [0.34, 0.34, 0.36],
  [0.34, 0.34, 0.36],
  [0.34, 0.34, 0.36],
  [0.34, 0.34, 0.36],
];

export function SilkShaderCanvas({ variant }: SilkShaderCanvasProps) {
  const { isDark } = useTheme();
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const shaderHandleRef = useRef<{
    applyTheme: (dark: boolean) => void;
  } | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl', { antialias: false });
    if (!gl) return;

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type);
      if (!s) return null;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };

    const program = gl.createProgram();
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!program || !vs || !fs) return;

    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    gl.useProgram(program);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW
    );
    const loc = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const uni = {
      colors: gl.getUniformLocation(program, 'u_colors'),
      scene: gl.getUniformLocation(program, 'u_scene'),
      shape: gl.getUniformLocation(program, 'u_shape'),
      surface: gl.getUniformLocation(program, 'u_surface'),
      finish: gl.getUniformLocation(program, 'u_finish'),
      transform: gl.getUniformLocation(program, 'u_transform'),
      space: gl.getUniformLocation(program, 'u_space'),
      cursor: gl.getUniformLocation(program, 'u_cursor'),
    };

    const applyThemeUniforms = (dark: boolean) => {
      const colors = dark ? UNIFORMS.colors : LIGHT_SILK_COLORS;
      const contrast = dark ? UNIFORMS.contrast : 1.12;
      const brightness = dark ? UNIFORMS.brightness : 0.08;
      const grain = dark ? UNIFORMS.grain : 0.08;
      gl.uniform3fv(uni.colors, new Float32Array(colors.flat()));
      gl.uniform4f(
        uni.surface,
        UNIFORMS.detail,
        contrast,
        brightness,
        UNIFORMS.saturation
      );
      gl.uniform4f(
        uni.finish,
        UNIFORMS.hue,
        UNIFORMS.vignette,
        UNIFORMS.blur,
        grain
      );
    };

    applyThemeUniforms(isDarkRef.current);
    gl.uniform4f(
      uni.shape,
      UNIFORMS.scale,
      UNIFORMS.intensity,
      UNIFORMS.paramA,
      UNIFORMS.warp
    );
    gl.uniform4f(
      uni.transform,
      UNIFORMS.seed,
      UNIFORMS.rotate,
      UNIFORMS.drift,
      UNIFORMS.oklab
    );
    gl.uniform4f(uni.space, UNIFORMS.offsetX, UNIFORMS.offsetY, 0, 0);
    gl.uniform4f(uni.cursor, 0, 2.0, 0.65, 0.46);

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let lastNow = performance.now();
    let elapsed = 0;
    let raf = 0;
    let disposed = false;
    let paintedFirst = false;

    const resizeCanvas = () => {
      if (!canvas) return;
      const bounds = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(bounds.width * dpr));
      const h = Math.max(1, Math.round(bounds.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    };

    const render = (now: number) => {
      if (disposed) return;
      raf = 0;
      resizeCanvas();
      const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;
      if (!reduceMotion) {
        elapsed += dt * UNIFORMS.timeScale;
      }
      gl.uniform4f(
        uni.scene,
        canvas.width,
        canvas.height,
        elapsed,
        UNIFORMS.colorCount
      );
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!paintedFirst) {
        paintedFirst = true;
        setReady(true);
      }
      if (!reduceMotion && document.visibilityState === 'visible') {
        raf = requestAnimationFrame(render);
      }
    };

    const onResize = () => {
      resizeCanvas();
      if (raf === 0 && !disposed) {
        lastNow = performance.now();
        raf = requestAnimationFrame(render);
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && raf === 0 && !disposed) {
        lastNow = performance.now();
        raf = requestAnimationFrame(render);
      }
    };

    shaderHandleRef.current = {
      applyTheme: (dark: boolean) => {
        if (disposed) return;
        applyThemeUniforms(dark);
        if (raf === 0) {
          lastNow = performance.now();
          raf = requestAnimationFrame(render);
        }
      },
    };

    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibilityChange);
    raf = requestAnimationFrame(render);

    return () => {
      disposed = true;
      shaderHandleRef.current = null;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      gl.deleteBuffer(buf);
      gl.deleteProgram(program);
    };
  }, []);

  useEffect(() => {
    shaderHandleRef.current?.applyTheme(isDark);
  }, [isDark]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`${
        variant === 'fixed'
          ? 'fixed inset-0 w-full h-full pointer-events-none z-0 block'
          : 'absolute inset-0 w-full h-full pointer-events-none block'
      } transition-opacity duration-500 ease-out ${ready ? 'opacity-100' : 'opacity-0'}`}
    />
  );
}

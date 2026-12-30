import React, { useEffect, useRef } from 'react';
import { Mesh, Program, Renderer, Triangle } from 'ogl';

const VERTEX_SHADER = /* glsl */ `
  attribute vec2 uv;
  attribute vec2 position;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uMouse;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.05;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
    vec2 p = (vUv - 0.5) * aspect;
    vec2 m = (uMouse - 0.5) * aspect;

    float t = uTime * 0.22;
    float q = fbm(p * 1.9 + vec2(t * 0.6, -t * 0.4));
    float f = fbm(p * 2.4 + vec2(q * 1.4 - t * 0.35, q * 1.1 + t * 0.25));

    // Volumetric energy ring bias on the right half (frames 3D hero athlete)
    vec2 ringCenter = vec2(0.24 * aspect.x, 0.02);
    float distRing = abs(length(p - ringCenter) - 0.42);
    float ringGlow = exp(-distRing * 7.5) * (0.55 + 0.45 * f);

    // Subtle cursor-tracked lime aura
    float distMouse = length(p - m);
    float mouseGlow = exp(-distMouse * 3.8) * 0.38;

    // Electric-lime (#9FE823) + high-energy chartreusish highlight (#D4FF94)
    vec3 lime = vec3(0.624, 0.910, 0.137);
    vec3 limeHot = vec3(0.831, 1.0, 0.580);
    vec3 obsidian = vec3(0.035, 0.039, 0.047);

    float nebula = smoothstep(0.32, 0.86, f) * 0.22;
    vec3 col = obsidian;
    col += lime * (nebula + ringGlow * 0.42 + mouseGlow * 0.55);
    col += limeHot * pow(max(ringGlow, 0.0), 2.2) * 0.28;

    // Soft vignette to keep left editorial headline crisp
    float edgeFade = smoothstep(1.35, 0.15, length(p));
    float alpha = clamp((nebula + ringGlow * 0.55 + mouseGlow * 0.65) * edgeFade, 0.0, 0.72);

    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * GPU-accelerated OGL WebGL2 atmospheric shader hero backdrop.
 * Features DPR clamping [1, 2], IntersectionObserver & hidden-tab pause,
 * cursor-tracked electric-lime spotlight, context-loss resilience, and
 * prefers-reduced-motion bypass.
 */
export const OglKineticAura: React.FC<{ className?: string }> = ({ className = '' }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    let renderer: Renderer | null = null;
    try {
      renderer = new Renderer({
        alpha: true,
        antialias: false,
        dpr: Math.min(window.devicePixelRatio || 1, 2),
        powerPreference: 'low-power',
      });
    } catch {
      return;
    }

    const gl = renderer.gl;
    gl.clearColor(0, 0, 0, 0);
    gl.canvas.style.width = '100%';
    gl.canvas.style.height = '100%';
    gl.canvas.style.display = 'block';
    container.appendChild(gl.canvas);

    const geometry = new Triangle(gl);
    const uniforms = {
      uTime: { value: 0 },
      uResolution: { value: [Math.max(container.clientWidth, 1), Math.max(container.clientHeight, 1)] },
      uMouse: { value: [0.68, 0.48] },
    };

    const program = new Program(gl, {
      vertex: VERTEX_SHADER,
      fragment: FRAGMENT_SHADER,
      uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });

    const mesh = new Mesh(gl, { geometry, program });

    const resize = () => {
      if (!renderer || !container) return;
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      renderer.setSize(w, h);
      uniforms.uResolution.value = [w, h];
    };
    resize();

    const targetMouse = { x: 0.68, y: 0.48 };
    const currentMouse = { x: 0.68, y: 0.48 };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      targetMouse.x = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
      targetMouse.y = Math.min(Math.max(1 - (e.clientY - rect.top) / rect.height, 0), 1);
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let rafId: number | null = null;
    let lastTime = performance.now();
    let inView = true;
    let contextLost = false;

    const renderFrame = (now: number) => {
      if (!renderer || contextLost) return;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      uniforms.uTime.value += dt;
      currentMouse.x += (targetMouse.x - currentMouse.x) * 0.06;
      currentMouse.y += (targetMouse.y - currentMouse.y) * 0.06;
      uniforms.uMouse.value = [currentMouse.x, currentMouse.y];

      renderer.render({ scene: mesh });
      rafId = window.requestAnimationFrame(renderFrame);
    };

    const start = () => {
      if (rafId !== null || !inView || document.visibilityState === 'hidden' || contextLost) return;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(renderFrame);
    };

    const stop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      stop();
    };
    const onContextRestored = () => {
      contextLost = false;
      resize();
      start();
    };
    gl.canvas.addEventListener('webglcontextlost', onContextLost);
    gl.canvas.addEventListener('webglcontextrestored', onContextRestored);

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const io = new IntersectionObserver(
      (entries) => {
        inView = Boolean(entries[0]?.isIntersecting);
        if (inView) start();
        else stop();
      },
      { threshold: 0.02 }
    );
    io.observe(container);

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') stop();
      else start();
    };
    document.addEventListener('visibilitychange', onVisibility);

    start();

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onPointerMove);
      gl.canvas.removeEventListener('webglcontextlost', onContextLost);
      gl.canvas.removeEventListener('webglcontextrestored', onContextRestored);
      geometry.remove();
      program.remove();
      if (gl.canvas.parentNode === container) {
        container.removeChild(gl.canvas);
      }
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 w-full h-full mix-blend-screen ${className}`}
    />
  );
};

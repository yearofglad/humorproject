"use client";

import { useEffect, useRef, useState } from "react";

type Point = [number, number, number];

const vertexSource = `
attribute vec3 position;
attribute vec3 normal;
uniform float time;
uniform float phase;
varying vec3 surfaceNormal;
varying vec3 surfacePosition;
void main() {
  float angle = time * 0.35 + phase;
  float c = cos(angle);
  float s = sin(angle);
  mat3 turn = mat3(c, 0., -s, 0., 1., 0., s, 0., c);
  float tilt = 0.22 + sin(time * 0.8 + phase) * 0.09;
  mat3 lean = mat3(1., 0., 0., 0., cos(tilt), sin(tilt), 0., -sin(tilt), cos(tilt));
  vec3 p = lean * turn * position;
  surfaceNormal = lean * turn * normal;
  surfacePosition = p;
  p.y += sin(time * 1.3 + phase) * 0.075;
  gl_Position = vec4(p.x * 0.78, p.y * 0.78, p.z * 0.3, 1.);
}`;

const fragmentSource = `
precision mediump float;
uniform vec3 color;
uniform float crystal;
uniform float banned;
varying vec3 surfaceNormal;
varying vec3 surfacePosition;
void main() {
  vec3 n = normalize(surfaceNormal);
  vec3 light = normalize(vec3(-0.6, 0.9, 1.4));
  float diffuse = max(dot(n, light), 0.);
  float shine = pow(max(dot(reflect(-light, n), vec3(0.,0.,1.)), 0.), 12.);
  vec3 shadowTint = vec3(0.78, 0.76, 1.05);
  vec3 lightTint = vec3(1.12, 1.06, 0.84);
  vec3 lighting = mix(shadowTint, lightTint, smoothstep(0., 0.85, diffuse));
  vec3 lit = color * lighting * (0.82 + diffuse * 0.35);
  lit += vec3(1., 0.93, 0.7) * shine * (0.2 + crystal * 0.28);
  float rim = pow(1. - abs(n.z), 3.) * crystal * 0.08;
  float crossMark = step(abs(abs(surfacePosition.x) - abs(surfacePosition.y)), 0.075)
    * (1. - step(0.43, max(abs(surfacePosition.x), abs(surfacePosition.y)))) * step(0.1, surfacePosition.z);
  lit = mix(lit, vec3(1.,0.94,0.94), crossMark * banned);
  float checker = mod(gl_FragCoord.x + gl_FragCoord.y, 2.);
  vec3 dithered = lit + rim + (checker - 0.5) / 14.;
  gl_FragColor = vec4(floor(clamp(dithered, 0., 1.) * 14. + 0.5) / 14., 1.);
}`;

function mineralMesh(tier: string) {
  const metal = tier === "Silver" || tier === "Gold" || tier === "Banned";
  const positions: number[] = [];
  const normals: number[] = [];
  function face(a: Point, b: Point, c: Point) {
    const u = b.map((value, i) => value - a[i]);
    const v = c.map((value, i) => value - a[i]);
    const n = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]];
    const length = Math.hypot(...n);
    if (length < 0.00001) return;
    positions.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) normals.push(...n.map(value => value / length));
  }
  if (metal) {
    const sides = tier === "Banned" ? 8 : 10;
    const ring = (i: number, z: number): Point => {
      const angle = i * Math.PI * 2 / sides;
      return [Math.cos(angle) * 0.72, Math.sin(angle) * 0.72, z];
    };
    for (let i = 0; i < sides; i++) {
      const a = ring(i, 0.12), b = ring(i + 1, 0.12);
      const c = ring(i, -0.12), d = ring(i + 1, -0.12);
      face([0, 0, 0.18], a, b);
      face([0, 0, -0.18], d, c);
      face(a, c, d);
      face(a, d, b);
    }
  } else if (tier === "Pearl") {
    const point = (latitude: number, longitude: number): Point => {
      const theta = latitude * Math.PI / 6;
      const phi = longitude * Math.PI * 2 / 10;
      return [0.7 * Math.sin(theta) * Math.cos(phi), 0.7 * Math.cos(theta), 0.7 * Math.sin(theta) * Math.sin(phi)];
    };
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 10; col++) {
        face(point(row, col), point(row, col + 1), point(row + 1, col));
        face(point(row + 1, col), point(row, col + 1), point(row + 1, col + 1));
      }
    }
  } else if (tier === "Diamond") {
    const sides = 8;
    const ring = (radius: number, height: number): Point[] => Array.from({ length: sides }, (_, i) => {
      const angle = i * Math.PI * 2 / sides;
      return [Math.cos(angle) * radius, height, Math.sin(angle) * radius];
    });
    const table = ring(0.4, 0.48);
    const girdle = ring(0.78, 0.12);
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      face([0, 0.48, 0], table[next], table[i]);
      face(table[i], table[next], girdle[i]);
      face(table[next], girdle[next], girdle[i]);
      face([0, -0.78, 0], girdle[i], girdle[next]);
    }
  } else {
    const sides = 6;
    const ring: Point[] = Array.from({ length: sides }, (_, i) => {
      const angle = i * Math.PI * 2 / sides;
      return [Math.cos(angle) * 0.52, 0, Math.sin(angle) * 0.52];
    });
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      face([0, 0.9, 0], ring[next], ring[i]);
      face([0, -0.75, 0], ring[i], ring[next]);
    }
  }
  return { positions: new Float32Array(positions), normals: new Float32Array(normals) };
}

export function MineralBadge({ name, color, onSnapshot }: { name: string; color: string; onSnapshot?: (image: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const gl = element.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: false });
    if (!gl) return;
    const shaders: WebGLShader[] = [];
    const buffers: WebGLBuffer[] = [];
    const program = gl.createProgram();
    if (!program) return;
    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let visible = false;
    let lost = false;
    let captured = false;
    let rendered = false;
    let releaseAnimation = () => {};
    function compile(type: number, source: string) {
      const shader = gl!.createShader(type);
      if (!shader) return null;
      shaders.push(shader);
      gl!.shaderSource(shader, source);
      gl!.compileShader(shader);
      return gl!.getShaderParameter(shader, gl!.COMPILE_STATUS) ? shader : null;
    }
    const vertex = compile(gl.VERTEX_SHADER, vertexSource);
    const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
    if (vertex && fragment) {
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
    }
    const linked = Boolean(vertex && fragment && gl.getProgramParameter(program, gl.LINK_STATUS));
    if (linked) {
      gl.useProgram(program);
      const mesh = mineralMesh(name);
      for (const [attribute, data] of [["position", mesh.positions], ["normal", mesh.normals]] as const) {
        const buffer = gl.createBuffer();
        if (buffer) buffers.push(buffer);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        const location = gl.getAttribLocation(program, attribute);
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 0, 0);
      }
      const materialColor = name === "Diamond" ? "#27dcf2" : name === "Pearl" ? "#f6a6cf" : name === "Silver" ? "#adb9cc" : color;
      const rgb = [1, 3, 5].map(offset => parseInt(materialColor.slice(offset, offset + 2), 16) / 255);
      gl.uniform3f(gl.getUniformLocation(program, "color"), rgb[0], rgb[1], rgb[2]);
      gl.uniform1f(gl.getUniformLocation(program, "crystal"), 1);
      gl.uniform1f(gl.getUniformLocation(program, "banned"), name === "Banned" ? 1 : 0);
      gl.uniform1f(gl.getUniformLocation(program, "phase"), name.length * 0.8);
      const time = gl.getUniformLocation(program, "time");
      gl.enable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0);
      let sized = false;
      const resize = (width: number) => {
        const size = Math.max(24, Math.round(width * 0.6));
        element.width = size;
        element.height = size;
        gl.viewport(0, 0, size, size);
        sized = true;
      };
      const draw = (now: number) => {
        frame = 0;
        if (!visible || document.hidden || lost) return;
        if (sized) {
          gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
          gl.uniform1f(time, now / 1000);
          gl.drawArrays(gl.TRIANGLES, 0, mesh.positions.length / 3);
          element.dataset.ready = "true";
          if (!rendered) { rendered = true; setReady(true); }
          if (onSnapshot && !captured) {
            captured = true;
            onSnapshot(element.toDataURL());
          }
        }
        timer = setTimeout(() => { frame = requestAnimationFrame(draw); }, 1000 / 30);
      };
      const stop = () => {
        cancelAnimationFrame(frame);
        clearTimeout(timer);
        frame = 0;
        timer = undefined;
      };
      const resume = () => {
        stop();
        if (visible && !document.hidden && !lost) frame = requestAnimationFrame(draw);
      };
      const observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        resume();
      });
      const resizeObserver = new ResizeObserver(([entry]) => resize(entry.contentRect.width));
      observer.observe(element);
      resizeObserver.observe(element);
      document.addEventListener("visibilitychange", resume);
      releaseAnimation = () => {
        stop();
        observer.disconnect();
        resizeObserver.disconnect();
        document.removeEventListener("visibilitychange", resume);
      };
    }
    const onLoss = (event: Event) => {
      event.preventDefault();
      lost = true;
      releaseAnimation();
      setReady(false);
    };
    element.addEventListener("webglcontextlost", onLoss);
    return () => {
      lost = true;
      releaseAnimation();
      element.removeEventListener("webglcontextlost", onLoss);
      buffers.forEach(buffer => gl.deleteBuffer(buffer));
      shaders.forEach(shader => gl.deleteShader(shader));
      gl.deleteProgram(program);
    };
  }, [name, color, onSnapshot]);
  return <span className="floating-mineral" style={{ color }} aria-hidden="true">
    <span className={ready ? "mineral-fallback mineral-hidden" : "mineral-fallback"}>◆</span>
    <canvas ref={canvas} className={ready ? "mineral-canvas" : "mineral-canvas mineral-hidden"} />
    <span className="mineral-shadow" />
  </span>;
}

"use client"

import { Renderer, Program, Mesh, Color, Triangle } from "ogl"
import { useEffect, useRef, useState, type CSSProperties } from "react"

import "./Aurora.css"

type AuroraProps = {
  colorStops?: [string, string, string]
  amplitude?: number
  blend?: number
  speed?: number
  time?: number
}

const VERT = `#version 300 es
in vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}
`

const FRAG = `#version 300 es
precision highp float;

uniform float uTime;
uniform float uAmplitude;
uniform vec3 uColorStops[3];
uniform vec2 uResolution;
uniform float uBlend;

out vec4 fragColor;

vec3 permute(vec3 x) {
  return mod(((x * 34.0) + 1.0) * x, 289.0);
}

float snoise(vec2 v){
  const vec4 C = vec4(
      0.211324865405187, 0.366025403784439,
      -0.577350269189626, 0.024390243902439
  );
  vec2 i  = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);

  vec3 p = permute(
      permute(i.y + vec3(0.0, i1.y, 1.0))
    + i.x + vec3(0.0, i1.x, 1.0)
  );

  vec3 m = max(
      0.5 - vec3(
          dot(x0, x0),
          dot(x12.xy, x12.xy),
          dot(x12.zw, x12.zw)
      ), 
      0.0
  );
  m = m * m;
  m = m * m;

  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0*a0 + h*h);

  vec3 g;
  g.x  = a0.x  * x0.x  + h.x  * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

struct ColorStop {
  vec3 color;
  float position;
};

#define COLOR_RAMP(colors, factor, finalColor) {              \
  int index = 0;                                            \
  for (int i = 0; i < 2; i++) {                               \
     ColorStop currentColor = colors[i];                    \
     bool isInBetween = currentColor.position <= factor;    \
     index = int(mix(float(index), float(i), float(isInBetween))); \
  }                                                         \
  ColorStop currentColor = colors[index];                   \
  ColorStop nextColor = colors[index + 1];                  \
  float range = nextColor.position - currentColor.position; \
  float lerpFactor = (factor - currentColor.position) / range; \
  finalColor = mix(currentColor.color, nextColor.color, lerpFactor); \
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  
  ColorStop colors[3];
  colors[0] = ColorStop(uColorStops[0], 0.0);
  colors[1] = ColorStop(uColorStops[1], 0.5);
  colors[2] = ColorStop(uColorStops[2], 1.0);
  
  vec3 rampColor;
  COLOR_RAMP(colors, uv.x, rampColor);
  
  float height = snoise(vec2(uv.x * 2.0 + uTime * 0.1, uTime * 0.25)) * 0.5 * uAmplitude;
  height = exp(height);
  height = (uv.y * 2.0 - height + 0.2);
  float intensity = 0.6 * height;
  
  float midPoint = 0.20;
  float auroraAlpha = smoothstep(midPoint - uBlend * 0.5, midPoint + uBlend * 0.5, intensity);
  
  vec3 auroraColor = intensity * rampColor;
  
  fragColor = vec4(auroraColor * auroraAlpha, auroraAlpha);
}
`

export default function Aurora(props: AuroraProps) {
  const { colorStops = ["#5227FF", "#7cff67", "#5227FF"], amplitude = 1.0, blend = 0.5 } = props
  const propsRef = useRef<AuroraProps>(props)
  propsRef.current = props

  const ctnDom = useRef<HTMLDivElement>(null)
  const [webglActive, setWebglActive] = useState(false)

  useEffect(() => {
    const ctn = ctnDom.current
    if (!ctn) return

    const canvas = document.createElement("canvas")
    const glAttributes: WebGLContextAttributes = {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
    }

    let probe: WebGL2RenderingContext | null = null
    try {
      probe = canvas.getContext("webgl2", glAttributes)
    } catch {
      probe = null
    }

    // GLSL 300 es requires WebGL2; fall back cleanly to CSS gradient when unavailable.
    if (!probe) {
      setWebglActive(false)
      return
    }

    let renderer: Renderer | null = null
    let gl: Renderer["gl"] | null = null
    let animateId = 0
    let disposed = false

    const handleContextLost = (event: Event) => {
      event.preventDefault()
      cancelAnimationFrame(animateId)
      setWebglActive(false)
    }

    let resize: (() => void) | null = null

    try {
      renderer = new Renderer({
        canvas,
        alpha: true,
        premultipliedAlpha: true,
        antialias: true,
        webgl: 2,
      })
      const activeGl = renderer.gl
      if (!activeGl) {
        setWebglActive(false)
        return
      }
      gl = activeGl

      activeGl.clearColor(0, 0, 0, 0)
      activeGl.enable(activeGl.BLEND)
      activeGl.blendFunc(activeGl.ONE, activeGl.ONE_MINUS_SRC_ALPHA)
      canvas.style.backgroundColor = "transparent"
      canvas.addEventListener("webglcontextlost", handleContextLost, false)

      let program: InstanceType<typeof Program> | undefined
      const activeRenderer = renderer

      resize = () => {
        const width = window.innerWidth
        const height = window.innerHeight
        activeRenderer.setSize(width, height)
        if (program) {
          program.uniforms.uResolution.value = [width, height]
        }
      }
      window.addEventListener("resize", resize)

      const geometry = new Triangle(activeGl)
      if (geometry.attributes.uv) {
        delete geometry.attributes.uv
      }

      const colorStopsArray = colorStops.map((hex) => {
        const c = new Color(hex)
        return [c.r, c.g, c.b]
      })

      program = new Program(activeGl, {
        vertex: VERT,
        fragment: FRAG,
        uniforms: {
          uTime: { value: 0 },
          uAmplitude: { value: amplitude },
          uColorStops: { value: colorStopsArray },
          uResolution: { value: [window.innerWidth, window.innerHeight] },
          uBlend: { value: blend },
        },
      })

      const mesh = new Mesh(activeGl, { geometry, program })
      ctn.appendChild(canvas)

      resize()
      setWebglActive(true)

      const update = (t: number) => {
        if (disposed || !renderer || !program) return
        animateId = requestAnimationFrame(update)
        const { time = t * 0.01, speed = 1.0 } = propsRef.current
        program.uniforms.uTime.value = time * speed * 0.1
        program.uniforms.uAmplitude.value = propsRef.current.amplitude ?? 1.0
        program.uniforms.uBlend.value = propsRef.current.blend ?? blend
        const stops = propsRef.current.colorStops ?? colorStops
        program.uniforms.uColorStops.value = stops.map((hex) => {
          const c = new Color(hex)
          return [c.r, c.g, c.b]
        })
        renderer.render({ scene: mesh })
      }
      animateId = requestAnimationFrame(update)
    } catch {
      cancelAnimationFrame(animateId)
      if (resize) window.removeEventListener("resize", resize)
      canvas.removeEventListener("webglcontextlost", handleContextLost, false)
      if (canvas.parentNode === ctn) ctn.removeChild(canvas)
      setWebglActive(false)
      return
    }

    return () => {
      disposed = true
      cancelAnimationFrame(animateId)
      if (resize) window.removeEventListener("resize", resize)
      canvas.removeEventListener("webglcontextlost", handleContextLost, false)
      if (canvas.parentNode === ctn) {
        ctn.removeChild(canvas)
      }
      gl?.getExtension("WEBGL_lose_context")?.loseContext()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [amplitude])

  const fallbackStyle = {
    "--aurora-stop-1": colorStops[0],
    "--aurora-stop-2": colorStops[1],
    "--aurora-stop-3": colorStops[2],
  } as CSSProperties

  return (
    <div ref={ctnDom} className="aurora-container">
      {!webglActive && <div className="aurora-fallback" style={fallbackStyle} />}
    </div>
  )
}

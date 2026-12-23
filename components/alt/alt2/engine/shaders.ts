/**
 * The programs behind the painting. Every distance is in CSS pixels;
 * `uDpr` only says how many of the canvas's own pixels go into one.
 */

/** A point on a stroke, and which way it is heading there. */
const CURVE = `
vec2 bezier(vec2 a, vec2 b, vec2 c, vec2 d, float t) {
  float s = 1.0 - t;
  return s * s * s * a + 3.0 * s * s * t * b + 3.0 * s * t * t * c + t * t * t * d;
}

vec2 slope(vec2 a, vec2 b, vec2 c, vec2 d, float t) {
  float s = 1.0 - t;
  return 3.0 * (s * s * (b - a) + 2.0 * s * t * (c - b) + t * t * (d - c));
}
`

export const STROKE_VERTEX = `#version 300 es
precision highp float;

// x runs 0 to 1 along the piece being laid down, y runs -1 to 1 across it.
layout(location = 0) in vec2 aVertex;
layout(location = 1) in vec4 aP01;
layout(location = 2) in vec4 aP23;
layout(location = 3) in vec4 aShape;  // width, length, seed, raggedness
layout(location = 4) in vec4 aTiming; // start, duration, body, wetness
layout(location = 5) in vec4 aColorA; // one side of the brush, dryness
layout(location = 6) in vec4 aColorB; // the other side, streakiness

uniform vec2 uSurface;
uniform vec3 uPlace;  // scale, then offset
uniform vec2 uSpan;   // the painting's clock before and after this frame
uniform vec2 uOrder;  // the first stroke's place in the order, and the step

out vec2 vAt;
out float vAlong;
flat out vec4 vP01;
flat out vec4 vP23;
flat out vec4 vShape;
flat out vec2 vFeel;
flat out vec4 vColorA;
flat out vec4 vColorB;

${CURVE}
// How far along a stroke the brush has got. A hand sets off fast and eases.
float reach(float clock) {
  float x = clamp((clock - aTiming.x) / max(aTiming.y, 1e-4), 0.0, 1.0);
  return 1.0 - pow(1.0 - x, 1.5);
}

void main() {
  // The bristles do not move in a line: the middle leads and some hairs lag.
  // Each frame ends where the next begins, so the pieces join exactly.
  float lag = min(0.5, aShape.x * 0.7 / aShape.y);
  float hair = fract(sin(aShape.z * 91.7 + aVertex.y * 37.1) * 4375.85);
  float behind = lag * (0.65 * aVertex.y * aVertex.y + 0.35 * hair);
  float from = reach(uSpan.x) * (1.0 + lag) - behind;
  float to = reach(uSpan.y) * (1.0 + lag) - behind;
  if (reach(uSpan.y) <= reach(uSpan.x)) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vec2 a = aP01.xy * uPlace.x + uPlace.yz;
  vec2 b = aP01.zw * uPlace.x + uPlace.yz;
  vec2 c = aP23.xy * uPlace.x + uPlace.yz;
  vec2 d = aP23.zw * uPlace.x + uPlace.yz;
  float t = clamp(mix(from, to, aVertex.x), 0.0, 1.0);
  vec2 along = slope(a, b, c, d, t);
  vec2 dir = along / max(length(along), 1e-4);
  vec2 side = vec2(-dir.y, dir.x);
  float width = aShape.x * uPlace.x;
  vec2 at = bezier(a, b, c, d, t) + side * aVertex.y * (width * 0.5 + 1.5);

  vAlong = t;
  vAt = vec2(t * aShape.y * uPlace.x, aVertex.y * (width * 0.5 + 1.5));
  vP01 = vec4(a, b);
  vP23 = vec4(c, d);
  vShape = vec4(width, aShape.y * uPlace.x, aShape.z, aShape.w);
  vFeel = aTiming.zw;
  vColorA = aColorA;
  vColorB = aColorB;
  // Several strokes move at once. Depth holds their order, so the rest of an
  // early stroke cannot cover the start of a later one.
  float order = uOrder.x + uOrder.y * float(gl_InstanceID);
  gl_Position = vec4(at / uSurface * 2.0 - 1.0, order * 2.0 - 1.0, 1.0);
}
`

export const STROKE_FRAGMENT = `#version 300 es
precision highp float;

in vec2 vAt;
in float vAlong;
flat in vec4 vP01;
flat in vec4 vP23;
flat in vec4 vShape;
flat in vec2 vFeel;
flat in vec4 vColorA;
flat in vec4 vColorB;

uniform sampler2D uStreaks;
uniform sampler2D uWeave;
uniform sampler2D uUnder;   // the wet paint as it was before this frame
uniform sampler2D uMask;    // where a repair may touch
uniform vec2 uSurface;
uniform float uDpr;
uniform float uWeaveScale;
uniform float uMasked;
uniform float uSolid;       // 1 to mark order only, where the paint is solid

layout(location = 0) out vec4 outPaint;
layout(location = 1) out vec4 outRelief;

${CURVE}
void main() {
  float width = vShape.x;
  float len = vShape.y;
  float seed = vShape.z;
  float halfWidth = width * 0.5;
  float across = vAt.y / halfWidth;
  vec2 here = gl_FragCoord.xy / uDpr;

  // Bristles keep their size whatever the brush, so a big brush has more.
  vec2 grain = vec2(vAt.x / 1500.0, (vAt.y + seed * 977.0) / 150.0);
  grain.x += seed * 13.7;
  vec4 streak = texture(uStreaks, grain);
  vec4 slow = texture(uStreaks, vec2(vAt.x / 420.0 + seed * 5.1, seed * 3.3 + across * 0.04));

  // The sides waver, and the ends stop where each bristle runs out.
  float side = sign(across);
  vec4 nick = texture(uStreaks, vec2(vAt.x / 46.0 + seed * 7.7, seed * 2.9 + side * 0.21));
  float waver = (slow.a - 0.5) * min(0.16, 5.0 / halfWidth)
    + (nick.b - 0.5) * min(0.2, 2.6 / halfWidth);
  // The smallest are pointed rounds: they swell when pressed, thin on leaving.
  float pointed = 1.0 - smoothstep(7.0, 17.0, width);
  float swell = mix(0.5, 1.0, smoothstep(0.0, 0.2, vAlong))
    * mix(0.2, 1.0, smoothstep(0.0, 0.5, 1.0 - vAlong));
  float girth = mix(1.0, swell, pointed);
  float edge = (girth - abs(across) + waver - 0.06) * halfWidth;
  float ragged = min(width, len * 0.45) * vShape.w;
  float startAt = (0.06 + 0.3 * streak.a * streak.r) * ragged * 0.6;
  float endAt = len - (0.05 + 1.0 * streak.r * streak.r) * ragged * (0.55 + vColorA.a);
  // Small brushes are filberts: round where they land and where they leave.
  float bow = 1.0 - sqrt(max(0.0, 1.0 - across * across * 0.96));
  float filbert = mix(1.05, 0.4, smoothstep(9.0, 46.0, width));
  startAt += bow * halfWidth * filbert;
  endAt -= bow * halfWidth * filbert * 0.8;

  // Each boundary is softened over about a pixel, however steep it runs.
  float px = 1.0 / uDpr;
  float fromStart = vAt.x - startAt;
  float toEnd = endAt - vAt.x;
  // Laid into wet paint, a stroke loses its edges.
  float melt = vFeel.y * halfWidth * 0.5;
  float body = smoothstep(-px, px + melt, edge);
  body *= clamp(fromStart / max(fwidth(fromStart), px + melt * 0.7) + 0.5, 0.0, 1.0);
  body *= clamp(toEnd / max(fwidth(toEnd), px + melt) + 0.5, 0.0, 1.0);

  // The load thins as it goes; thin paint only catches the top of the weave.
  float weave = texture(uWeave, here * uWeaveScale).r;
  float thin = vColorA.a * (smoothstep(0.25, 1.0, vAlong) + 0.35);
  float dry = thin * 1.15 - 0.12;
  float catchPaint = streak.r * 0.62 + (1.0 - abs(across) * 0.5) * 0.18 + weave * 0.2;
  float cover = body * smoothstep(dry - 0.1, dry + 0.08, catchPaint);
  // A repair is all or nothing at each point. Half-covered edges would let the
  // layers underneath show, and leave a ghost of the smear.
  if (uMasked > 0.5) {
    cover *= step(0.5, texture(uMask, here / uSurface).r + (weave - 0.5) * 0.3);
  }
  if (cover < mix(0.004, 0.6, uSolid)) discard;

  // Two colours on one brush, half mixed.
  float blend = clamp(across * 0.5 + 0.5 + (streak.b - 0.5) * 1.2, 0.0, 1.0);
  vec3 color = mix(vColorA.rgb, vColorB.rgb, smoothstep(0.12, 0.88, blend));
  float loud = vColorB.a;
  color += (streak.g - 0.5) * loud * 0.10;
  color += (streak.b - 0.5) * loud * vec3(0.055, -0.005, -0.06);
  color += (streak.a - 0.5) * loud * 0.07;

  // Wet into wet: the bristles drag up what they are crossing. Looking only
  // ahead of the brush means a stroke never picks up its own fresh paint.
  if (vFeel.y > 0.0) {
    vec4 wet = vec4(0.0);
    for (int i = 0; i < 3; i++) {
      float ahead = min(1.0, vAlong + (0.02 + 0.13 * float(i)) * (0.4 + streak.b));
      vec2 along = slope(vP01.xy, vP01.zw, vP23.xy, vP23.zw, ahead);
      vec2 dir = along / max(length(along), 1e-4);
      vec2 from = bezier(vP01.xy, vP01.zw, vP23.xy, vP23.zw, ahead)
        + vec2(-dir.y, dir.x) * vAt.y;
      wet += texture(uUnder, from / uSurface);
    }
    float carried = vFeel.y * 0.75
      * smoothstep(0.3, 1.0, streak.a * 0.5 + streak.b * 0.5 + 0.1);
    color = mix(color, wet.rgb / max(wet.a, 0.001), carried * wet.a / 3.0);
  }

  // Paint is pushed to the sides and off the end, and furrowed in between.
  float rim = smoothstep(0.62, 0.9, abs(across) + waver * 0.4) * (0.6 + 0.8 * slow.g);
  float lift = smoothstep(ragged * 0.6, 0.0, toEnd) * 0.5 * vShape.w;
  float land = smoothstep(ragged * 0.5, 0.0, fromStart) * 0.3 * vShape.w;
  float load = vFeel.x * (1.0 - 0.45 * thin);
  // A brush chatters: furrows deepen and fade, and the surface is never flat.
  vec4 chatter = texture(uStreaks, vec2(vAt.x / 130.0 + seed * 3.1, vAt.y / 420.0 + seed));
  vec4 curd = texture(uStreaks, vec2(vAt.y / 260.0 + seed * 9.0, vAt.x / 75.0));
  float relief = load * (0.36
    + (streak.g - 0.5) * (0.4 + 0.5 * chatter.b)
    + (streak.a - 0.5) * 0.3
    + (curd.g - 0.5) * 0.06
    + rim * 0.34 * (1.0 - vFeel.y) + lift + land);
  // A small brush holds less paint than a big one.
  relief = max(relief, 0.02) * clamp(pow(width / 46.0, 0.6), 0.16, 1.25);

  outPaint = vec4(clamp(color, 0.0, 1.0) * cover, cover);
  // Even the thin edge of a stroke presses flat what it goes over.
  float settle = cover * (2.0 - cover) * 0.92;
  // Green is how well the cloth is hidden, which more paint can only add to.
  outRelief = vec4(relief * settle, settle, 0.0, settle);
}
`

export const SCREEN_VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aVertex;
void main() {
  gl_Position = vec4(aVertex, 0.0, 1.0);
}
`

/** Lights the relief. Bare cloth comes out clear. */
export const VARNISH_FRAGMENT = `#version 300 es
precision highp float;

uniform sampler2D uPaint;
uniform sampler2D uRelief;
uniform sampler2D uWeave;
uniform vec2 uSurface;
uniform float uDpr;
uniform float uWeaveScale;
uniform float uDim;

out vec4 outColor;

// Height at a point, in CSS pixels.
float height(vec2 p) {
  vec2 r = texture(uRelief, p / uSurface).rg;
  float cloth = texture(uWeave, p * uWeaveScale).r;
  float buried = clamp(max(r.r * 2.2, r.g * 0.86), 0.0, 1.0);
  return r.r * 3.4 + cloth * mix(0.62, 0.06, buried);
}

void main() {
  // The paint is stored top row first; the screen counts from the bottom.
  vec2 p = gl_FragCoord.xy / uDpr;
  p.y = uSurface.y - p.y;
  vec4 paint = texture(uPaint, p / uSurface);
  float e = max(0.5, 0.75 / uDpr);
  float h = height(p);
  vec2 tilt = 0.5 / e * vec2(
    height(p + vec2(e, 0.0)) - height(p - vec2(e, 0.0)),
    height(p + vec2(0.0, e)) - height(p - vec2(0.0, e)));

  // Ridges throw short shadows down and to the right.
  float shade = 0.0;
  vec2 toLight = normalize(vec2(-0.55, -0.62));
  for (int i = 1; i <= 4; i++) {
    float d = float(i) * 1.15;
    shade = max(shade, height(p + toLight * d) - h - d * 0.55);
  }
  shade = clamp(shade * 0.5, 0.0, 0.4);

  float cover = clamp(paint.a, 0.0, 1.0);
  if (cover < 0.004) {
    // Only the shadow of nearby paint falls on the cloth.
    outColor = vec4(0.0, 0.0, 0.0, max(0.0, shade * 0.5 - 0.02));
    return;
  }

  // A window up and to the left (y points down).
  vec3 normal = normalize(vec3(-tilt * 0.62, 1.0));
  vec3 light = normalize(vec3(-0.55, -0.62, 0.78));
  float lit = 1.0 + (dot(normal, light) / light.z - 1.0) * 0.4;
  vec3 color = paint.rgb * lit * (1.0 - shade * 0.75);

  // Oil shines.
  vec3 halfway = normalize(light + vec3(0.0, 0.0, 1.0));
  float glint = pow(max(dot(normal, halfway), 0.0), 42.0)
    - pow(halfway.z, 42.0);
  color += max(glint, 0.0) * 0.2 * cover * vec3(1.0, 0.985, 0.96);

  outColor = vec4(min(color * uDim, vec3(cover)), cover);
}
`

/** A square around the brush, from its last position to this one. */
export const DRAG_VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aVertex;
uniform vec2 uSurface;
uniform vec4 uBrush;   // x, y, radius, strength
out vec2 vAt;
void main() {
  vec2 at = uBrush.xy + aVertex * uBrush.z * 1.3;
  vAt = at;
  gl_Position = vec4(at / uSurface * 2.0 - 1.0, 0.0, 1.0);
}
`

/** Pulls paint along with a dry brush, bristle by bristle. */
export const DRAG_FRAGMENT = `#version 300 es
precision highp float;

in vec2 vAt;
uniform sampler2D uUnder;
uniform sampler2D uUnderRelief;
uniform sampler2D uStreaks;
uniform vec2 uSurface;
uniform vec4 uBrush;
uniform vec2 uTravel;

layout(location = 0) out vec4 outPaint;
layout(location = 1) out vec4 outRelief;

void main() {
  vec2 dir = uTravel / max(length(uTravel), 1e-4);
  vec2 off = (vAt - uBrush.xy) / uBrush.z;
  float across = dot(off, vec2(-dir.y, dir.x));
  float along = dot(off, dir);
  // Bristles are laid out across the brush and stay with it.
  vec4 hair = texture(uStreaks, vec2(0.37, across * uBrush.z / 150.0));
  float press = smoothstep(1.0, 0.6, abs(across) + (hair.r - 0.5) * 0.45)
    * smoothstep(0.75, 0.2, abs(along));
  float hold = press * uBrush.w * smoothstep(-0.25, 0.5, hair.r);
  vec4 here = texture(uUnder, vAt / uSurface);
  vec2 lift = texture(uUnderRelief, vAt / uSurface).rg;
  vec2 back = (vAt - uTravel * 1.05) / uSurface;
  outPaint = mix(here, texture(uUnder, back), hold);
  vec2 dragged = texture(uUnderRelief, back).rg;
  float furrow = (hair.g - 0.5) * 0.28 * press * uBrush.w;
  outRelief = vec4(
    max(0.0, mix(lift.r, dragged.r, hold) + furrow * 0.35 * lift.g),
    mix(lift.g, dragged.g, hold), 0.0, 1.0);
}
`

/** Notes where the brush has been, for the repair. */
export const MASK_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vAt;
uniform vec4 uBrush;
out vec4 outMask;
void main() {
  float d = length(vAt - uBrush.xy) / uBrush.z;
  outMask = vec4(smoothstep(1.0, 0.7, d), 0.0, 0.0, 1.0);
}
`

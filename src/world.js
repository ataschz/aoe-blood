import { cardName, meter } from "./medidor.js";
import { clamp, random } from "./game.js";
import {
  W,
  H,
  SPAN,
  mix,
  ground,
  splat,
  scenery,
  chartCanvas,
} from "./terrain.js";
import atlas from "../art/atlas.json" with { type: "json" };
import extra from "../art/pueblo.json" with { type: "json" };
import tropa1Src from "../art/tropa1.webp";
import tropa2Src from "../art/tropa2.webp";
import campoSrc from "../art/campo.webp";
import maskSrc from "../art/divisas.webp";
import sueloSrc from "../art/suelo.webp";

// The camera never rotates, so the battlefield is drawn from ray-traced sprites.
// One quad paints the ground and one instanced call paints everything on it.
const LEN = Math.hypot(38, 41),
  FLAT = 38 / LEN, // screen height of one unit of ground depth
  TALL = 41 / LEN, // screen height of one unit of altitude
  PPU = [...atlas.ppu, ...extra.ppu];
const STRIDE = 20,
  MAX = 4096;
const HEIGHT = [
  0, 1.55, 1.6, 1.75, 2.25, 3.4, 1.9, 2.3, 4.6, 0.7, 2, 2.6, 1.3, 1.3, 0, 2.1,
  2,
];
const SPRITE = [
  "",
  "",
  "",
  "",
  "",
  "comandancia",
  "casa",
  "cuartel",
  "mangrullo",
  "granja",
  "frutales",
  "monte",
  "veta",
  "cantera",
  "",
  "galpon",
  "pulperia",
];
const KIND = ["", "peon", "lancero", "fusilero", "jinete"];
const FRAME = { idle: 0, walk: 1, act: 9, die: 15 };
// Livery of each faction. Values multiply the neutral cloth in the sprites.
export const livery = [
  { css: "#7fa9cf", tint: [0.54, 0.76, 1.02] },
  { css: "#5d8a62", tint: [0.33, 0.52, 0.35] },
  { css: "#b8332a", tint: [0.9, 0.15, 0.12] },
  { css: "#d39a3a", tint: [1.0, 0.66, 0.22] },
  { css: "#4b4441", tint: [0.24, 0.21, 0.21] },
];
// Second colour of each faction, for a rival who leads the same one.
const marfil = { css: "#d8cdb2", tint: [1.0, 0.95, 0.82] };
livery.push(livery[4], marfil, marfil, livery[4], marfil);
// Beyond the factions: the Empire of Brazil and people without a caudillo.
export const EMPIRE = 10,
  NOBODY = 11;
livery.push(
  { css: "#3f8f4f", tint: [0.35, 0.72, 0.28] },
  { css: "#a39a86", tint: [0.78, 0.72, 0.6] },
);
const splats = [];
// Criollo coats: alazán, zaino, oscuro, bayo, tobiano claro, colorado.
const coats = [
  [0.78, 0.42, 0.22],
  [0.46, 0.27, 0.17],
  [0.25, 0.21, 0.2],
  [1.02, 0.8, 0.5],
  [0.66, 0.6, 0.55],
  [0.6, 0.31, 0.19],
];
const GREY = [1.22, 1.2, 1.16];

const shared = `#version 300 es
precision highp float;
uniform vec2 cam,ext;uniform float clock;
float cloud(vec2 p){p=p*.055+vec2(clock*.011,clock*.004);
 float n=sin(p.x*2.1+sin(p.y*1.7)*1.3)+sin(p.y*2.7+sin(p.x*1.3+2.)*1.6)+.6*sin((p.x+p.y)*4.1);
 return 1.-.17*smoothstep(.55,1.5,n);}`;
const groundVS = `${shared}
in vec2 corner;out vec2 pos;
void main(){vec2 c=corner*2.-1.;pos=cam+vec2(c.x*ext.x,-c.y*ext.y/${FLAT.toFixed(5)});gl_Position=vec4(c,0,1);}`;
const groundFS = `${shared}
precision highp sampler2DArray;
in vec2 pos;out vec4 color;uniform sampler2D splat;uniform sampler2DArray tile;uniform vec4 river;uniform float dry;
vec3 tex(float k,vec2 p){return texture(tile,vec3(p,k)).rgb;}
float lum(vec3 c){return dot(c,vec3(.35,.5,.15));}
void main(){
 vec2 uv=pos/vec2(${SPAN[0]},${SPAN[1]})+.5;vec4 s=texture(splat,uv);
 vec2 p=pos*.17,q=mat2(.8,.6,-.6,.8)*pos*.047;
 vec3 g=tex(0.,p),d=tex(1.,p*1.13+.37),e=tex(2.,p*.92+.11);
 vec3 far=tex(1.,q);float macro=lum(far)*2.;
 float n=lum(g)*2.-.75;
 vec3 c=mix(g,d,smoothstep(.25,.75,s.g+(n-.15)*.45));
 c=mix(c,e,smoothstep(.3,.62,s.r+(lum(e)-.42)*.9-(n-.1)*.22));
 if(s.b>.02){vec3 r=tex(3.,p*.8);c=mix(c,r*.9,smoothstep(.28,.6,s.b+(lum(r)-.45)*.5));}
 c*=mix(.8,1.2,clamp(macro-.35,0.,1.));
 // A drought turns the grass to straw and cracks the bare ground.
 if(dry>0.)c=mix(c,vec3(1.19,.99,.67)*lum(c)*mix(.94,1.1,smoothstep(.3,.7,lum(e))),dry);
 float depth=(.5-s.a)*8.;
 if(depth>-1.){
  float wob=(lum(e)-.42)*.5+.2*sin(pos.x*1.27+sin(pos.y*.9)*1.4)+.15*sin(pos.y*1.9+pos.x*.7);depth+=wob;
  c*=mix(1.,.74,smoothstep(-.6,-.05,depth));
  float t=clock*.05;
  vec2 f=river.w>.5?vec2(sin(pos.y*.18)*.3,1.):vec2(.35,.2);
  float a=lum(tex(3.,pos*.12+f*t))+lum(tex(3.,pos.yx*.19-f.yx*t*.8+.4));
  float b=lum(tex(3.,(pos+vec2(.22,-.16))*.12+f*t))+lum(tex(3.,(pos+vec2(.22,-.16)).yx*.19-f.yx*t*.8+.4));
  vec3 w=mix(c*.9,river.rgb,smoothstep(-.02,.85,depth));
  w=mix(w,river.rgb*.74,smoothstep(.7,2.6,depth));
  float glint=(a-b);
  w+=vec3(.7,.72,.7)*(clamp(glint*.6,-.05,.11)+smoothstep(.26,.5,glint)*.16);
  w+=.1*smoothstep(.12,.0,abs(depth-.06-.035*sin(clock*.9+pos.x+pos.y)));
  c=mix(c,w,smoothstep(-.04,.06,depth));
 }
 color=vec4(c*cloud(pos),1);}`;
const spriteVS = `${shared}
in vec2 corner;in vec4 A,B,C,D,E;out vec2 uv,st;out vec4 team,coat;flat out vec4 opt;out float shade;
void main(){st=corner;uv=B.xy+vec2(corner.x,1.-corner.y)*B.zw;team=C;coat=D;opt=E;
 vec2 p=A.xy+corner*A.zw;shade=cloud(vec2(A.x+cam.x,E.w));gl_Position=vec4(p/ext,0,1);}`;
const spriteFS = `${shared}
precision highp sampler2DArray;
in vec2 uv,st;in vec4 team,coat;flat in vec4 opt;in float shade;out vec4 color;
uniform sampler2DArray art,art2,tile;uniform sampler2D divisa,divisa2;
void main(){
 int mode=int(coat.w);
 if(mode==0){
  if(st.y>opt.x)discard;
  bool town=opt.y>2.5;
  vec4 c=town?texture(art2,vec3(uv,opt.y-3.)):texture(art,vec3(uv,opt.y));if(c.a<.004)discard;
  if(town||opt.y<1.5||opt.z>.5){vec2 m=town?texture(divisa2,vec2(uv.x,(uv.y+opt.y-3.)/3.)).rg:texture(divisa,vec2(uv.x,(uv.y+opt.y)/3.)).rg;m=min(m*1.12,1.);
   c.rgb=mix(c.rgb,c.rgb*team.rgb,m.r);c.rgb=mix(c.rgb,c.rgb*coat.rgb,m.g);}
  color=vec4(c.rgb*shade,c.a)*team.a;
 }else{
  vec2 p=st*2.-1.;float r=length(p);
  if(mode==1){float w=opt.x,f=fwidth(r);float a=smoothstep(1.,1.-f,r)*smoothstep(1.-w-f,1.-w,r);
   float o=smoothstep(1.,1.-f,r)*smoothstep(1.-w*2.6,1.-w*1.2,r)*.45;color=vec4(team.rgb*a,max(a,o))*team.a;}
  else if(mode==2){float n=texture(tile,vec3(st*.45+opt.zw,3.)).g;float a=smoothstep(1.,.1,r+(n-.4)*.7);color=vec4(team.rgb*(.82+.4*st.y*opt.x+n*.2),1.)*a*team.a;}
  else if(mode==3){color=vec4(team.rgb,1.)*team.a*smoothstep(1.,.55,r);}
  else if(mode==5){vec2 q=opt.zw,k=st*(q+.2)-.1;if(opt.y>.5)k.y=q.y-k.y;
   float d=abs(k.x*q.y-k.y*q.x)/max(length(q),.01);vec2 e=clamp(k,vec2(0),q)-k;d=max(d,length(e));
   float a=smoothstep(opt.x,opt.x*.55,d);color=vec4(team.rgb*(1.15-.5*d/opt.x)*a,a)*team.a;}
  else{float a=pow(max(0.,1.-r),1.6);color=vec4(team.rgb*a*team.a,0.);}
 }}`;

function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
      throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(p));
  const u = new Proxy(
    {},
    { get: (o, k) => (o[k] ??= gl.getUniformLocation(p, k)) },
  );
  return { p, u, at: (n) => gl.getAttribLocation(p, n) };
}
async function bitmap(src, size) {
  const blob = await (await fetch(src)).blob();
  return createImageBitmap(blob, {
    colorSpaceConversion: "none",
    premultiplyAlpha: "premultiply",
    ...size,
  });
}
// Sprites are 52 px per unit. Small screens and the saving mode show them at
// half that size or less, so they load a quarter of the texture memory.
export const needsDetail = (saving) =>
  !saving &&
  (innerHeight * Math.min(devicePixelRatio || 1, 1.5)) /
    Math.max(20, (28 * innerHeight) / innerWidth) >
    30;
// The people, animals and houses of a settlement travel in files of their own.
// They load the first time somebody looks at one and leave the graphics card
// when a battle starts.
const FOLK = ["gente1", "gente2", "caserio", "ropas"].map(
  (f) => `caudillos/${f}.webp`,
);
let artwork, artworkDetail;
export function loadArt(detail = needsDetail()) {
  if (artwork && artworkDetail === detail) return artwork;
  const [W, H] = atlas.size,
    half = { resizeWidth: W / 2, resizeHeight: H / 2, resizeQuality: "high" };
  artworkDetail = detail;
  return (artwork = Promise.all([
    ...[tropa1Src, tropa2Src, campoSrc].map((s) =>
      bitmap(s, detail ? {} : half),
    ),
    bitmap(maskSrc),
    bitmap(sueloSrc),
  ]).catch((e) => {
    artwork = undefined;
    throw e;
  }));
}

const hash = (n) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};
const lerpAngle = (a, b, t) =>
  a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

export class World {
  static async create(canvas, detail) {
    const world = new World(canvas);
    await world.prepare(detail);
    return world;
  }
  constructor(canvas) {
    const gl = (this.gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
    }));
    if (!gl) throw new Error("WebGL 2 no disponible");
    this.canvas = canvas;
    const named = gl.getExtension("WEBGL_debug_renderer_info");
    meter.gpu = cardName(
      gl.getParameter(named ? named.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ??
        "",
    );
    this.maxRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    this.ratio = this.maxRatio;
    this.frameCost = 14;
    this.lastScale = 0;
    this.objects = new Map();
    this.data = new Float32Array(MAX * STRIDE);
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.ready = false;
      this.question = null;
    });
    canvas.addEventListener("webglcontextrestored", () => {
      const detail = this.detail;
      this.detail = undefined;
      this.prepare(detail);
    });
  }
  // The decoded images live only until the graphics card has its copy.
  async prepare(detail) {
    if (this.detail === detail) return;
    this.detail = detail;
    const art = await loadArt(detail);
    if (this.detail !== detail || this.gl.isContextLost()) return;
    if (this.ready) for (const t of this.textures) this.gl.deleteTexture(t);
    this.textures = [];
    const furnished = this.folk;
    this.folk = null;
    this.setup(art);
    for (const image of art) image.close();
    artwork = undefined;
    this.ready = true;
    if (this.game) this.upload();
    if (furnished || this.game?.life) await this.furnish();
  }
  /** Brings the art of the settlements, or throws if it cannot be had. */
  async furnish() {
    if (this.folk || !this.ready) return this.folk;
    const { gl, detail } = this,
      [W, H] = atlas.size;
    this.folk = (async () => {
      const [people, others, houses, cloth] = await Promise.all(
        FOLK.map((src, n) =>
          bitmap(
            src,
            detail || n > 2
              ? {}
              : {
                  resizeWidth: W / 2,
                  resizeHeight: H / 2,
                  resizeQuality: "high",
                },
          ),
        ),
      );
      if (gl.isContextLost() || this.detail !== detail) return;
      const array = gl.TEXTURE_2D_ARRAY,
        art = gl.createTexture(),
        mask = gl.createTexture();
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(array, art);
      gl.texParameteri(array, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(array, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(array, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texStorage3D(array, 4, gl.RGBA8, people.width, people.height, 3);
      [people, others, houses].forEach((image, i) =>
        gl.texSubImage3D(
          array,
          0,
          0,
          0,
          i,
          image.width,
          image.height,
          1,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          image,
        ),
      );
      gl.generateMipmap(array);
      gl.activeTexture(gl.TEXTURE5);
      gl.bindTexture(gl.TEXTURE_2D, mask);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, cloth);
      for (const image of [people, others, houses, cloth]) image.close();
      this.furniture = [art, mask];
      this.vram +=
        people.width * people.height * 4 * 3 * 1.33 +
        cloth.width * cloth.height * 2;
    })();
    try {
      await this.folk;
    } catch (err) {
      this.folk = null;
      throw err;
    }
  }
  strip() {
    for (const t of this.furniture ?? []) this.gl.deleteTexture(t);
    this.furniture = null;
    this.folk = null;
  }
  setup([tropa, tropa2, campo, mask, suelo]) {
    const gl = this.gl;
    this.land = program(gl, groundVS, groundFS);
    this.sprites = program(gl, spriteVS, spriteFS);
    const texture = (unit, target, filter, wrap) => {
      const t = gl.createTexture();
      this.textures.push(t);
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(target, t);
      gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(target, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(target, gl.TEXTURE_WRAP_T, wrap);
      return t;
    };
    const array = gl.TEXTURE_2D_ARRAY;
    texture(0, array, gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE);
    gl.texStorage3D(array, 4, gl.RGBA8, tropa.width, tropa.height, 3);
    [tropa, tropa2, campo].forEach((img, i) =>
      gl.texSubImage3D(
        array,
        0,
        0,
        0,
        i,
        img.width,
        img.height,
        1,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        img,
      ),
    );
    gl.generateMipmap(array);
    texture(1, gl.TEXTURE_2D, gl.LINEAR, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, mask);
    texture(2, array, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
    const n = suelo.height;
    gl.texStorage3D(array, Math.log2(n) + 1, gl.RGBA8, n, n, 4);
    const c = new OffscreenCanvas(n, n),
      ctx = c.getContext("2d");
    for (let i = 0; i < 4; i++) {
      ctx.drawImage(suelo, -i * n, 0);
      gl.texSubImage3D(
        array,
        0,
        0,
        0,
        i,
        n,
        n,
        1,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        c,
      );
    }
    gl.generateMipmap(array);
    texture(3, gl.TEXTURE_2D, gl.LINEAR, gl.CLAMP_TO_EDGE);
    // Bytes on the card, with their reduced copies.
    this.vram =
      tropa.width * tropa.height * 4 * 3 * 1.33 +
      mask.width * mask.height * 2 +
      n * n * 4 * 4 * 1.33;
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]),
      gl.STATIC_DRAW,
    );
    const corner = (prog) => {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      const a = prog.at("corner");
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      return vao;
    };
    this.landVAO = corner(this.land);
    this.spriteVAO = corner(this.sprites);
    this.buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    ["A", "B", "C", "D", "E"].forEach((name, i) => {
      const a = this.sprites.at(name);
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 4, gl.FLOAT, false, STRIDE * 4, i * 16);
      gl.vertexAttribDivisor(a, 1);
    });
    gl.useProgram(this.land.p);
    gl.uniform1i(this.land.u.splat, 3);
    gl.uniform1i(this.land.u.tile, 2);
    gl.useProgram(this.sprites.p);
    gl.uniform1i(this.sprites.u.art, 0);
    gl.uniform1i(this.sprites.u.divisa, 1);
    gl.uniform1i(this.sprites.u.tile, 2);
    gl.uniform1i(this.sprites.u.art2, 4);
    gl.uniform1i(this.sprites.u.divisa2, 5);
    gl.disable(gl.DEPTH_TEST);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  upload() {
    if (!this.ready) return;
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE3);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA8,
      W,
      H,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      this.splat,
    );
  }
  load(game) {
    this.game = game;
    if (game.life) this.furnish().catch(() => {});
    else this.strip();
    this.objects = new Map();
    this.fx = [];
    this.remains = [];
    this.ghost = null;
    this.rand = random(91);
    this.x = -11.65;
    this.z = 14.65;
    this.zoom = 1;
    this.life = 0;
    const plan = game.plan;
    if (!plan) this.splat = splats[game.map] ??= splat(game.map);
    else if (this.planned?.key === plan.key) this.splat = this.planned.splat;
    else {
      this.splat = splat(game.map, plan.path);
      this.planned = { key: plan.key, splat: this.splat };
    }
    this.chart = chartCanvas(game.map, this.splat);
    this.props = scenery(game);
    this.upload();
    this.resize();
  }
  resize() {
    const c = this.canvas;
    c.width = Math.round(innerWidth * this.ratio);
    c.height = Math.round(innerHeight * this.ratio);
    this.gl.viewport(0, 0, c.width, c.height);
    this.focus();
  }
  focus() {
    this.x = clamp(this.x, -37, 37);
    this.z = clamp(this.z, -29, 29);
    const h = Math.max(20, (28 * innerHeight) / innerWidth) / this.zoom;
    this.ey = h / 2;
    this.ex = (this.ey * innerWidth) / innerHeight;
    this.unit = innerHeight / h;
  }
  screen(x, y, z) {
    return [
      innerWidth / 2 + (x - this.x) * this.unit,
      innerHeight / 2 + ((z - this.z) * FLAT - y * TALL) * this.unit,
    ];
  }
  point(x, y) {
    return [
      this.x + (x - innerWidth / 2) / this.unit,
      this.z + (y - innerHeight / 2) / this.unit / FLAT,
    ];
  }
  hit(x, y) {
    const w = this.game.w,
      u = this.unit;
    let best = 0,
      score = 1;
    for (const [i, o] of this.objects) {
      const unit = w[i] <= 4,
        r = w[i + 6];
      const [sx, sy] = this.screen(o.x, unit ? o.h * 0.45 : o.h * 0.3, o.z);
      const dx = (sx - x) / Math.max(13, u * (unit ? 0.42 : r * 1.05)),
        dy =
          (sy - y) /
          Math.max(17, u * (unit ? o.h * 0.42 : r * 0.62 + o.h * 0.3));
      const d = (dx * dx + dy * dy) * (unit ? 0.8 : 1);
      if (d < score) {
        score = d;
        best = i;
      }
    }
    return best;
  }
  pulse(x, z, color) {
    this.fx.push({ type: "pulse", x, z, t: 0, life: 0.6, color });
  }
  puff(x, y, z, o) {
    if (this.fx.length > 420) return;
    this.fx.push({
      type: "puff",
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      t: 0,
      grow: 1,
      seed: this.rand(),
      ...o,
    });
  }
  effect(e) {
    if (e.raid || e.death) return;
    const { x, z, k, tx, tz } = e;
    if (![3, 5, 8].includes(k)) return;
    const d = Math.hypot(tx - x, tz - z) || 1,
      ux = (tx - x) / d,
      uz = (tz - z) / d;
    const y = k === 3 ? 1.32 : k === 8 ? 3.4 : 1.5,
      m = k === 3 ? 1.25 : k === 8 ? 0.7 : 2.1;
    const ax = x + ux * m,
      az = z + uz * m;
    this.fx.push({
      type: "ball",
      x: ax,
      z: az,
      tx,
      tz,
      y,
      t: 0,
      life: Math.max(0.05, e.flight),
    });
    this.fx.push({ type: "flash", x: ax, z: az, y, t: 0, life: 0.09 });
    for (let i = 0; i < 5; i++) {
      const s = 0.3 + i * 0.42;
      this.puff(ax, y, az, {
        vx: ux * s + (this.rand() - 0.5) * 0.35 + 0.18,
        vz: uz * s + (this.rand() - 0.5) * 0.35,
        vy: 0.14 + this.rand() * 0.2,
        size: 0.16,
        grow: 0.62 + this.rand() * 0.35,
        life: 1.5 + this.rand() * 1.5,
        color: [0.84, 0.82, 0.77],
        alpha: 0.5,
      });
    }
  }
  preview(k, x, z, ok) {
    this.ghost = k ? { k, x, z, ok } : null;
  }
  adapt(dt, t) {
    if (dt <= 0 || dt > 0.25) return;
    this.frameCost = mix(this.frameCost, dt * 1000, 0.06);
    if (t - this.lastScale < 1800) return;
    const slow = this.frameCost > (this.budget ?? 16.7) * 1.45,
      fast = this.frameCost < (this.budget ?? 16.7) * 1.12;
    const next = clamp(
      this.ratio * (slow ? 0.86 : fast ? 1.08 : 1),
      0.5,
      this.maxRatio,
    );
    if (Math.abs(next - this.ratio) < 0.01) return;
    this.lastScale = t;
    this.ratio = next;
    this.resize();
  }
  push(ax, ay, w, h, u, v, du, dv, c, alpha, d, mode, e0, e1, e2, e3) {
    if (this.count >= MAX) return;
    this.data.set(
      [
        ax,
        ay,
        w,
        h,
        u,
        v,
        du,
        dv,
        c[0],
        c[1],
        c[2],
        alpha,
        d[0],
        d[1],
        d[2],
        mode,
        e0,
        e1,
        e2,
        e3,
      ],
      this.count++ * STRIDE,
    );
  }
  sprite(
    f,
    x,
    y,
    z,
    scale,
    team,
    alpha = 1,
    coat = GREY,
    grow = 1,
    divisa = 0,
  ) {
    const [layer, u, v, w, h, ox, oy] = f,
      k = scale / PPU[layer];
    if (layer > 2 && !this.furniture) return;
    const sx = x - this.x - ox * k,
      sy = -(z - this.z) * FLAT + y * TALL - (h - oy) * k;
    if (
      sx > this.ex ||
      sx + w * k < -this.ex ||
      sy > this.ey ||
      sy + h * k < -this.ey
    )
      return;
    const [AW, AH] = atlas.size;
    this.push(
      sx,
      sy,
      w * k,
      h * k,
      u / AW,
      v / AH,
      w / AW,
      h / AH,
      team,
      alpha,
      coat,
      0,
      grow,
      layer,
      divisa,
      z,
    );
  }
  disc(x, y, z, rx, ry, color, alpha, mode, e = [0, 0, 0]) {
    const sx = x - this.x,
      sy = -(z - this.z) * FLAT + y * TALL;
    if (
      sx - rx > this.ex ||
      sx + rx < -this.ex ||
      sy - ry > this.ey ||
      sy + ry < -this.ey
    )
      return;
    this.push(
      sx - rx,
      sy - ry,
      rx * 2,
      ry * 2,
      0,
      0,
      0,
      0,
      color,
      alpha,
      [0, 0, 0],
      mode,
      e[0],
      e[1],
      e[2],
      e[2] * 3.7,
    );
  }
  /** A straight pole between two points, each [x, y, z]. */
  pole(a, b, width, color) {
    const at = ([x, y, z]) => [x - this.x, -(z - this.z) * FLAT + y * TALL];
    const [p, q] = [at(a), at(b)].sort((m, n) => m[0] - n[0]),
      w = q[0] - p[0],
      h = Math.abs(q[1] - p[1]),
      y = Math.min(p[1], q[1]);
    this.push(
      p[0] - 0.1,
      y - 0.1,
      w + 0.2,
      h + 0.2,
      0,
      0,
      0,
      0,
      color,
      1,
      [0, 0, 0],
      5,
      width,
      q[1] < p[1] ? 1 : 0,
      w,
      h,
    );
  }
  ring(x, z, r, color, alpha = 1) {
    this.disc(x, ground(this.game.map, x, z), z, r, r * FLAT, color, alpha, 1, [
      Math.min(0.12, 1.9 / (r * this.unit)),
      0,
      0,
    ]);
  }
  sync(selection, hover, dt, alpha) {
    const { w, map, skins, previous: old } = this.game;
    for (const [i, o] of this.objects)
      if (!w[i] || o.id !== w[i + 19]) {
        this.objects.delete(i);
        if (o.k <= 4) this.remains.push({ ...o, t: 0, life: 9 });
        else if (o.k <= 8 || o.k > 14) {
          this.remains.push({ ...o, t: 0, life: 60 });
          for (let n = 0; n < 16; n++)
            this.puff(
              o.x + (this.rand() - 0.5) * o.r * 1.6,
              0.3,
              o.z + (this.rand() - 0.5) * o.r,
              {
                vx: (this.rand() - 0.5) * 1.2,
                vy: 0.4 + this.rand() * 0.7,
                vz: (this.rand() - 0.5) * 0.8,
                size: 0.5,
                grow: 0.8,
                life: 2.2 + this.rand() * 2,
                color: [0.55, 0.48, 0.39],
                alpha: 0.55,
              },
            );
        }
      }
    for (const i of this.game.all()) {
      const k = w[i],
        unit = k <= 4,
        t = unit && old[i + 19] === w[i + 19] ? alpha : 1;
      const x = mix(old[i + 2], w[i + 2], t),
        z = mix(old[i + 3], w[i + 3], t);
      let o = this.objects.get(i);
      if (!o) {
        const id = w[i + 19];
        o = {
          id,
          k,
          r: w[i + 6],
          team: w[i + 1],
          h: HEIGHT[k],
          x,
          z,
          step: hash(id),
          angle: Math.atan2(w[i + 16], w[i + 17]) || 0,
          seed: hash(id + 7),
          smoke: 0,
        };
        o.civ = o.team < 2 ? skins[o.team] : 0;
        o.coat = coats[Math.floor(o.seed * coats.length)];
        this.objects.set(i, o);
        if (!unit)
          for (const p of this.props)
            if (
              !p.flat &&
              Math.hypot(p.x - w[i + 2], p.z - w[i + 3]) < o.r + 0.25
            )
              p.hidden = true;
      }
      if (unit) {
        const moved = Math.hypot(x - o.x, z - o.z);
        o.step = (o.step + moved / (k === 4 ? 1.9 : 1.12)) % 1;
        o.angle = lerpAngle(
          o.angle,
          Math.atan2(w[i + 16], w[i + 17]),
          1 - Math.exp(-dt * 14),
        );
        o.leader = k === 4 && w[14 + 12 * o.team] === o.id;
        o.smoke -= dt;
        if (k === 4 && w[i + 18] === 1 && o.smoke < 0 && dt) {
          o.smoke = 0.16;
          this.puff(
            x - Math.sin(o.angle) * 0.7,
            0.1,
            z - Math.cos(o.angle) * 0.7,
            {
              vy: 0.12,
              vx: (this.rand() - 0.5) * 0.3,
              size: 0.12,
              grow: 0.4,
              life: 0.9,
              color: [0.6, 0.52, 0.41],
              alpha: 0.24,
            },
          );
        }
      } else if (k <= 8 && w[i + 11] <= 0 && dt) {
        o.smoke -= dt;
        const hurt = w[i + 4] / w[i + 5];
        if (o.smoke < 0 && (hurt < 0.55 || k === 5)) {
          const burning = hurt < 0.55;
          o.smoke = burning ? 0.16 : 0.42;
          const [px, py, pz] = burning
            ? [(this.rand() - 0.5) * o.r, o.h * 0.55, 0]
            : atlas.chimney;
          this.puff(w[i + 2] + px, py, w[i + 3] + pz, {
            vx: 0.32,
            vy: 0.55,
            size: burning ? 0.3 : 0.12,
            grow: burning ? 0.55 : 0.3,
            life: 2.6,
            color: burning ? [0.13, 0.12, 0.11] : [0.72, 0.71, 0.69],
            alpha: burning ? 0.5 : 0.22,
          });
        }
      }
      o.x = x;
      o.z = z;
      o.y = ground(map, x, z);
      o.grow =
        w[i + 11] > 0 ? clamp(1 - w[i + 11] / this.game.cmd(4, k), 0, 1) : 1;
      o.ring = selection.includes(i) ? 2 : hover === i ? 1 : 0;
      o.i = i;
    }
  }
  pose(o) {
    const w = this.game.w,
      { i, k } = o,
      state = w[i + 18];
    if (state === 1) return FRAME.walk + (Math.floor(o.step * 8) % 8);
    if (state === 2)
      return FRAME.act + (Math.floor((this.life * 1.25 + o.seed) * 6) % 6);
    const cooldown = w[i + 10];
    if (cooldown > 0) {
      const since = (k === 3 ? 1.45 : 1.05) - cooldown;
      if (k === 3) return FRAME.act + (since < 0.12 ? 3 : 0);
      return FRAME.act + clamp(Math.floor(since * 10), 0, 5);
    }
    return FRAME.idle;
  }
  figure(o, frame, alpha = 1) {
    const dir = ((Math.round((o.angle / Math.PI) * 8) % 16) + 16) % 16;
    this.sprite(
      atlas.tropa[KIND[o.k]][frame][dir],
      o.x,
      o.y,
      o.z,
      o.leader ? 1.1 : 1,
      livery[o.civ].tint,
      alpha,
      o.leader ? GREY : o.coat,
    );
  }
  structure(o) {
    const { k } = o,
      tint = o.team < 2 ? livery[o.civ].tint : GREY;
    const name =
      this.game.life?.face(k) ??
      (k === 7 && o.civ % 5 > 2 ? "cuartel_b" : SPRITE[k]);
    if (o.grow < 1) {
      this.sprite(
        atlas.campo.obra,
        o.x,
        0,
        o.z,
        o.r / 1.45,
        tint,
        1 - o.grow * 0.4,
      );
      if (o.grow < 0.06) return;
    }
    this.sprite(
      extra.pueblo[name] ?? atlas.campo[name],
      o.x,
      0,
      o.z,
      1,
      tint,
      1,
      GREY,
      o.grow,
      o.team < 2 ? 1 : 0,
    );
  }
  /** Asks the graphics card for its own time, only while somebody looks. */
  watch(on) {
    const { gl } = this;
    this.watching = on && gl.getExtension("EXT_disjoint_timer_query_webgl2");
    this.gpuTime = 0;
  }
  /** One question at a time. The answer comes some pictures later. */
  clocked() {
    const { gl, watching: ext } = this;
    if (!ext) return false;
    if (this.question) {
      if (!gl.getQueryParameter(this.question, gl.QUERY_RESULT_AVAILABLE))
        return false;
      const taken = gl.getQueryParameter(this.question, gl.QUERY_RESULT) / 1e6;
      gl.deleteQuery(this.question);
      this.question = null;
      if (!gl.getParameter(ext.GPU_DISJOINT_EXT) && taken < 1000)
        this.gpuTime = this.gpuTime ? mix(this.gpuTime, taken, 0.15) : taken;
    }
    this.question = gl.createQuery();
    gl.beginQuery(ext.TIME_ELAPSED_EXT, this.question);
    return true;
  }
  draw(selection, hover, dt, alpha = 1) {
    const began = performance.now();
    this.paint(selection, hover, dt, alpha);
    meter.art = mix(meter.art, performance.now() - began, 0.1);
  }
  paint(selection, hover, dt, alpha) {
    const { gl, game } = this;
    this.life += dt;
    this.count = 0;
    this.sync(selection, hover, dt, alpha);
    const bone = [0.95, 0.91, 0.8],
      rival = [0.93, 0.28, 0.18],
      neutral = [0.93, 0.76, 0.42];
    // Ground marks first, then everything standing, back to front.
    for (const p of this.props)
      if (p.flat) this.sprite(atlas.campo[p.name], p.x, 0, p.z, p.scale, GREY);
    for (const o of this.objects.values())
      if (o.k > 4)
        this.disc(
          o.x,
          0,
          o.z,
          o.r * 1.55,
          o.r * 1.12,
          [0.4, 0.32, 0.22],
          0.5,
          2,
          [0, 0, o.seed],
        );
    const queue = [],
      { life } = game;
    if (life) {
      life.step(Math.min(dt, 0.1));
      life.show(
        (f, x, z, scale, depth, team, coat) =>
          queue.push([depth, 7, f, x, z, scale, team, coat]),
        (f, p) => this.sprite(f, p.x, 0, p.z, p.scale, GREY),
        (...pole) => queue.push([pole[0], 8, pole]),
      );
      life.smoke?.(this, dt);
    }
    for (const r of [...this.remains]) {
      r.t += dt;
      if (r.t > r.life) this.remains.splice(this.remains.indexOf(r), 1);
      else if (r.k > 4) queue.push([r.z - r.r, 1, r]);
      else queue.push([r.z - (r.t > 0.4 ? 0.6 : 0), 2, r]);
    }
    for (const o of this.objects.values()) {
      if (o.ring)
        this.ring(
          o.x,
          o.z,
          o.k <= 4 ? (o.k === 4 ? 0.82 : 0.56) : o.r * 1.14,
          o.team === 2 ? neutral : o.team === game.me ? bone : rival,
          o.ring === 2 ? 0.95 : 0.55,
        );
      queue.push([o.k === 9 ? o.z - 1.7 : o.z, o.k <= 4 ? 3 : 4, o]);
    }
    const reach = this.ey / FLAT + 7;
    for (const p of this.props)
      if (
        !p.hidden &&
        !p.flat &&
        Math.abs(p.z - this.z) < reach &&
        Math.abs(p.x - this.x) < this.ex + 6
      )
        queue.push([p.z, 5, p]);
    if (this.ghost) queue.push([this.ghost.z, 6, this.ghost]);
    queue.sort((a, b) => a[0] - b[0]);
    for (const item of queue) {
      const [, type, o] = item;
      if (type === 7)
        this.sprite(
          o,
          item[3],
          0,
          item[4],
          item[5],
          item[6] ?? GREY,
          1,
          item[7] ?? GREY,
        );
      else if (type === 8) this.pole(o[1], o[2], o[3], o[4]);
      else if (type === 5)
        this.sprite(atlas.campo[o.name], o.x, 0, o.z, o.scale, GREY);
      else if (type === 3) this.figure(o, this.pose(o));
      else if (type === 4) this.structure(o);
      else if (type === 2)
        this.figure(
          o,
          FRAME.die + clamp(Math.floor(o.t * 7), 0, 2),
          clamp((o.life - o.t) / 2, 0, 1),
        );
      else if (type === 1)
        this.sprite(
          atlas.campo.ruina,
          o.x,
          0,
          o.z,
          o.r / 1.5,
          GREY,
          clamp((o.life - o.t) / 6, 0, 1),
        );
      else {
        this.ring(o.x, o.z, game.cmd(5, o.k) * 1.1, o.ok ? bone : rival, 0.9);
        const name =
          o.k === 7 && game.civs[game.me] > 2 ? "cuartel_b" : SPRITE[o.k];
        this.sprite(
          atlas.campo[name],
          o.x,
          0,
          o.z,
          1,
          o.ok ? livery[game.skins[game.me]].tint : rival,
          0.62,
          GREY,
          1,
          1,
        );
      }
    }
    for (const f of [...this.fx]) {
      f.t += dt;
      const u = f.t / f.life;
      if (u >= 1) {
        this.fx.splice(this.fx.indexOf(f), 1);
        continue;
      }
      if (f.type === "pulse")
        this.ring(f.x, f.z, 0.95 - u * 0.65, f.color, 1 - u * u);
      else if (f.type === "flash") {
        this.disc(f.x, f.y, f.z, 0.62, 0.5, [1, 0.72, 0.3], 1.3 * (1 - u), 4);
      } else if (f.type === "ball") {
        this.disc(
          mix(f.x, f.tx, u),
          mix(f.y, 0.75, u),
          mix(f.z, f.tz, u),
          0.045,
          0.035,
          [0.1, 0.09, 0.08],
          0.9,
          3,
        );
      } else {
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.z += f.vz * dt;
        f.vx *= 1 - dt * 0.8;
        f.vz *= 1 - dt * 0.8;
        const r = f.size + f.grow * Math.sqrt(u);
        this.disc(
          f.x,
          f.y,
          f.z,
          r,
          r * 0.86,
          f.color,
          f.alpha * Math.min(1, u * 12) * (1 - u) ** 1.3,
          2,
          [1, 0, f.seed],
        );
      }
    }
    if (!this.ready) return;
    const timed = this.clocked();
    gl.disable(gl.BLEND);
    gl.useProgram(this.land.p);
    gl.bindVertexArray(this.landVAO);
    this.view(this.land);
    gl.uniform4f(
      this.land.u.river,
      ...(game.map === 0 ? [0.5, 0.43, 0.31, 1] : [0.27, 0.36, 0.37, 0]),
    );
    gl.uniform1f(this.land.u.dry, game.dry ? 0.72 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.BLEND);
    gl.useProgram(this.sprites.p);
    gl.bindVertexArray(this.spriteVAO);
    this.view(this.sprites);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.count * STRIDE);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count);
    if (timed) gl.endQuery(this.watching.TIME_ELAPSED_EXT);
  }
  view({ u }) {
    const gl = this.gl;
    gl.uniform2f(u.cam, this.x, this.z);
    gl.uniform2f(u.ext, this.ex, this.ey);
    gl.uniform1f(u.clock, this.life);
  }
}

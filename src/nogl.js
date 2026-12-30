// Only with ?nogl: a graphics card that draws nothing, so menus, rules and rooms can be checked in a browser that has no 3D.
if (new URLSearchParams(location.search).has('nogl')) {
  // the names only have to differ from each other, so a browser without WebGL does not need to know them
  const real = HTMLCanvasElement.prototype.getContext, num = new Map(), isName = (k) => typeof k === 'string' && /^[A-Z][A-Z0-9_]+$/.test(k), G = new Proxy({}, { get: (_, k) => (isName(k) ? num.get(k) ?? (num.set(k, num.size + 1000), num.get(k)) : undefined) });
  HTMLCanvasElement.prototype.getContext = function (kind, ...a) {
    if (!/webgl/.test(kind)) return real.call(this, kind, ...a); if (this.fake) return this.fake; const canvas = this, own = {
      canvas, drawingBufferWidth: 300, drawingBufferHeight: 150, getContextAttributes: () => ({ alpha: true, antialias: false, depth: false, stencil: false }), isContextLost: () => false, getExtension: (n) => (/color_buffer|float/.test(n) ? {} : null), getSupportedExtensions: () => [], getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }), getError: () => 0, checkFramebufferStatus: () => G.FRAMEBUFFER_COMPLETE, clientWaitSync: () => G.CONDITION_SATISFIED, getSyncParameter: () => G.SIGNALED, getAttribLocation: () => -1, getUniformBlockIndex: () => 0, getShaderInfoLog: () => '', getProgramInfoLog: () => '', getShaderSource: () => '',
      getParameter: (p) => p === G.VERSION ? 'WebGL 2.0' : p === G.SHADING_LANGUAGE_VERSION ? 'WebGL GLSL ES 3.00' : p === G.VIEWPORT || p === G.SCISSOR_BOX ? [0, 0, 300, 150] : p === G.VENDOR || p === G.RENDERER ? 'none' : 4096,
      getProgramParameter: (_, p) => p === G.LINK_STATUS ? true : 0, getShaderParameter: () => true,
    };
    return (this.fake = new Proxy(own, { get: (o, k) => k in o ? o[k] : isName(k) ? G[k] : typeof k === 'string' && /^create|^fence/.test(k) ? () => ({}) : typeof k === 'string' && k !== 'then' ? () => null : undefined, set: () => true }));
  };
}

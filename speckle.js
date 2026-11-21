// Fully developed speckle for the home hero.
// I(r) = |Σ_k exp(i(k·r + φ_k))|², with k filling a disk (a circular
// aperture in k-space), which gives the characteristic grain of laser speckle.
// Moving the pointer shifts the phases φ_k, like sliding a diffuser.
(function () {
  const canvas = document.getElementById("speckle");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  const N = 90;            // number of interfering waves
  const BW = 200;          // buffer width (pixels of the simulation)
  const LAMBDA = 4.2;      // wavelength in buffer pixels
  const NA = 0.8;          // numerical aperture (relative): grain size ~ LAMBDA / NA
  const COLOR = [64, 93, 182]; // accent blue #405DB6

  // seeded RNG so the first frame is always the same
  let seed = 20170512;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

  const kx = new Float32Array(N), ky = new Float32Array(N);
  const phi = new Float32Array(N), drift = new Float32Array(N);
  const K = (2 * Math.PI * NA) / LAMBDA; // aperture radius in k-space
  for (let i = 0; i < N; i++) {
    const a = rand() * 2 * Math.PI;
    const r = K * Math.sqrt(rand()); // uniform over the aperture disk
    kx[i] = r * Math.cos(a);
    ky[i] = r * Math.sin(a);
    phi[i] = rand() * 2 * Math.PI;
    drift[i] = rand() * 2 - 1;
  }

  const buf = document.createElement("canvas");
  const bctx = buf.getContext("2d");
  let BH = 0, img = null, exRe, exIm, eyRe, eyIm;

  function allocate() {
    const ratio = canvas.clientHeight / Math.max(1, canvas.clientWidth);
    BH = Math.max(40, Math.round(BW * ratio));
    buf.width = BW; buf.height = BH;
    img = bctx.createImageData(BW, BH);
    // separable phasors: exp(i kx x) and exp(i (ky y + φ))
    exRe = new Float32Array(N * BW); exIm = new Float32Array(N * BW);
    eyRe = new Float32Array(N * BH); eyIm = new Float32Array(N * BH);
    for (let k = 0; k < N; k++)
      for (let x = 0; x < BW; x++) {
        exRe[k * BW + x] = Math.cos(kx[k] * x);
        exIm[k * BW + x] = Math.sin(kx[k] * x);
      }
  }

  function render() {
    for (let k = 0; k < N; k++)
      for (let y = 0; y < BH; y++) {
        const p = ky[k] * y + phi[k];
        eyRe[k * BH + y] = Math.cos(p);
        eyIm[k * BH + y] = Math.sin(p);
      }
    const d = img.data, norm = 1 / (3.2 * N);
    for (let y = 0; y < BH; y++) {
      for (let x = 0; x < BW; x++) {
        let re = 0, im = 0;
        for (let k = 0; k < N; k++) {
          const ar = exRe[k * BW + x], ai = exIm[k * BW + x];
          const br = eyRe[k * BH + y], bi = eyIm[k * BH + y];
          re += ar * br - ai * bi;
          im += ar * bi + ai * br;
        }
        const I = Math.min(1, (re * re + im * im) * norm);
        const o = (y * BW + x) * 4;
        d[o] = COLOR[0]; d[o + 1] = COLOR[1]; d[o + 2] = COLOR[2];
        d[o + 3] = Math.round(255 * Math.pow(I, 1.1) * 0.85);
      }
    }
    bctx.putImageData(img, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(buf, 0, 0, canvas.width, canvas.height);
  }

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    allocate();
    render();
  }

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let pending = 0, raf = 0, last = null;

  function step() {
    raf = 0;
    if (pending === 0) return;
    const amt = pending * 0.012;
    for (let k = 0; k < N; k++) phi[k] += drift[k] * amt;
    pending = 0;
    render();
  }

  function onMove(e) {
    if (reduced.matches) return;
    if (last) pending += Math.hypot(e.clientX - last[0], e.clientY - last[1]);
    last = [e.clientX, e.clientY];
    if (!raf) raf = requestAnimationFrame(step);
  }

  const hero = canvas.closest(".hero") || canvas;
  hero.addEventListener("pointermove", onMove, { passive: true });
  hero.addEventListener("pointerleave", () => { last = null; });

  let rt = 0;
  window.addEventListener("resize", () => {
    clearTimeout(rt);
    rt = setTimeout(resize, 120);
  });
  resize();
})();

// Draws SL2(Z) tiling the upper half-plane. The matrix carries the gold tile to the one under the pointer.
function drawPlane(canvas, box) {
  const cells = box ? [...box.querySelectorAll("span")] : [];
  const g = canvas.getContext("2d"), css = getComputedStyle(document.documentElement);
  // Colors come from site.scss.
  const color = name => css.getPropertyValue(name).trim();
  const INK = color("--green"), GOLD = color("--tile"), PICK = color("--tile-pick");
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
  const mul = ([a, b, c, d], [e, f, p, q]) => [a*e + b*p, a*f + b*q, c*e + d*p, c*f + d*q];
  const S = [0, -1, 1, 0], T = n => [1, n, 0, 1], R3 = Math.sqrt(3) / 2, RHO = [-0.5, R3], RHO1 = [0.5, R3], FAR = 50;
  let W, H, U, X0, base, picked = [1, 0, 0, 1];
  const act = ([a, b, c, d], p) => {
    if (!p) return c === 0 ? null : [a / c, 0];
    const re = c * p[0] + d, im = c * p[1], n = re * re + im * im;
    return [((a * p[0] + b) * re + a * p[1] * im) / n, p[1] / n];
  };
  const sign = m => (m[2] < 0 || (m[2] === 0 && m[3] < 0)) ? m.map(x => -x || 0) : m.map(x => x || 0);
  const locate = ([x, y]) => {
    let m = [1, 0, 0, 1];
    for (let i = 0; i < 200; i++) {
      const n = Math.round(x); x -= n; m = mul(m, T(n));
      const r = x * x + y * y;
      if (r >= 1 - 1e-12) return sign(m);
      x = -x / r; y = y / r; m = mul(m, S);
    }
    return null;
  };
  const px = x => X0 + x * U, py = y => H - y * U;
  // Continues the path along the geodesic from p to q; null is the cusp at infinity.
  const along = (p, q) => {
    if (!q) { g.lineTo(px(p[0]), py(FAR)); return; }
    if (!p) { g.lineTo(px(q[0]), py(FAR)); g.lineTo(px(q[0]), py(q[1])); return; }
    if (Math.abs(p[0] - q[0]) < 1e-9) { g.lineTo(px(q[0]), py(q[1])); return; }
    const c = (q[0]*q[0] + q[1]*q[1] - p[0]*p[0] - p[1]*p[1]) / (2 * (q[0] - p[0]));
    const a = Math.atan2(p[1], p[0] - c), b = Math.atan2(q[1], q[0] - c);
    g.arc(px(c), py(0), Math.hypot(p[0] - c, p[1]) * U, -a, -b, b > a);
  };
  const tile = (m, corners) => {
    const v = corners.map(p => act(m, p)), last = v[v.length - 1] || [v[0][0], FAR];
    g.beginPath(); g.moveTo(px(last[0]), py(last[1]));
    v.forEach((q, i) => along(v[(i + v.length - 1) % v.length], q));
    g.closePath();
  };
  function paintBase() {
    g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); g.strokeStyle = INK;
    tile(T(0), [null, RHO, RHO1]); g.fillStyle = GOLD; g.fill();
    const lo = -X0 / U - 1, hi = (W - X0) / U + 1, N = Math.sqrt(U), seen = new Set(), group = [];
    for (let n = Math.floor(lo); n <= hi; n++) group.push(T(n));
    for (let c = 1; c <= N; c++) for (let d = -Math.floor(N); d <= N; d++) {
      if (c * c + d * d > N * N || gcd(c, d) !== 1) continue;
      for (let a = Math.floor(lo * c); a <= hi * c; a++) if ((((a * d - 1) % c) + c) % c === 0) group.push([a, (a * d - 1) / c, c, d]);
    }
    for (const m of group) for (const [u, v] of [[RHO1, null], [RHO, RHO1]]) {
      const p = act(m, u), q = act(m, v);
      const size = p && q ? Math.hypot(p[0] - q[0], p[1] - q[1]) * U : H;
      const key = [p, q].map(z => z ? z.map(t => Math.round(t * 1e4)).join() : "oo").sort().join("|");
      if (size < 2 || seen.has(key)) continue;
      seen.add(key);
      g.lineWidth = size > 45 ? 1.1 : size > 12 ? 0.7 : 0.4;
      g.beginPath();
      if (p) g.moveTo(px(p[0]), py(p[1])); else g.moveTo(px(q[0]), py(FAR));
      along(p, q); g.stroke();
    }
    g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, H - 0.8); g.lineTo(W, H - 0.8); g.stroke();
    base = g.getImageData(0, 0, canvas.width, canvas.height);
  }
  function paintPick() {
    g.putImageData(base, 0, 0);
    if (picked.join() !== "1,0,0,1") {
      tile(picked, picked[2] === 0 ? [null, RHO, RHO1] : [RHO, RHO1, null]);
      g.fillStyle = PICK; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
    }
    picked.forEach((x, i) => { if (cells[i]) cells[i].textContent = String(x).replace("-", "\u2212"); });
  }
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight, k = Math.min(window.devicePixelRatio || 1, 2);
    if (!w || !h || (w === W && h === H)) return;
    W = w; H = h; canvas.width = Math.round(W * k); canvas.height = Math.round(H * k);
    g.setTransform(k, 0, 0, k, 0, 0); U = H * 0.55; X0 = W * 0.5; paintBase(); paintPick();
    // Center the matrix in the last strip that fits, so it never touches a vertical line.
    if (box) box.style.left = X0 + Math.max(1, Math.floor((Math.min(W / 2 - 16, 560) - 45) / U)) * U + "px";
  }
  const at = e => {
    const r = canvas.getBoundingClientRect(), s = W / r.width;
    const m = locate([((e.clientX - r.left) * s - X0) / U, Math.max(H - (e.clientY - r.top) * s, 0.5) / U]);
    if (m && m.join() !== picked.join()) { picked = m; paintPick(); }
  };
  const keys = e => {
    const step = { ArrowLeft: T(-1), ArrowRight: T(1), ArrowUp: S, ArrowDown: S }[e.key];
    if (step) { e.preventDefault(); picked = sign(mul(picked, step)); paintPick(); }
  };
  canvas.addEventListener("pointermove", e => { if (e.pointerType === "mouse") at(e); });
  canvas.addEventListener("click", at); canvas.addEventListener("keydown", keys);
  size(); const watch = new ResizeObserver(size); watch.observe(canvas);
  return () => watch.disconnect();
}

document.querySelectorAll(".plane").forEach(p => drawPlane(p.querySelector("canvas"), p.querySelector(".matrix")));

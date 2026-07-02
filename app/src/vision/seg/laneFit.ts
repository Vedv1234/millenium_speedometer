/**
 * Lane-line polynomial fitting (round 81). Lanes are fit as x = f(y) (they're near-vertical in
 * a forward camera), via ordinary least squares on the lane-marking pixels. Solving the normal
 * equations with a tiny Gaussian-elimination routine keeps this dependency-free and testable.
 * Curvature is derived from the quadratic term. Mirrored in training/vision/seg_ops.py.
 */

/** Solve the (n×n) linear system A·x = b by Gaussian elimination with partial pivoting. */
export function solveLinear(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
    if (Math.abs(M[piv][col]) < 1e-12) return null; // singular
    [M[col], M[piv]] = [M[piv], M[col]];
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = M[r][col] / M[col][col];
      for (let c = col; c <= n; c++) M[r][c] -= f * M[col][c];
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}

/**
 * Least-squares polynomial fit of `ys → xs` (degree d). Returns coefficients
 * [c0, c1, ..., cd] where x ≈ c0 + c1·y + c2·y² + … , or null if under-determined/singular.
 */
export function fitPoly(ys: number[], xs: number[], degree: number): number[] | null {
  const n = ys.length;
  if (n <= degree) return null;
  const m = degree + 1;
  // Normal equations: (Vᵀ V) c = Vᵀ x, with powers of y. Accumulate the power sums directly.
  const powSums = new Array(2 * degree + 1).fill(0);
  const rhs = new Array(m).fill(0);
  for (let i = 0; i < n; i++) {
    let yp = 1;
    for (let p = 0; p <= 2 * degree; p++) {
      powSums[p] += yp;
      if (p <= degree) rhs[p] += xs[i] * yp;
      yp *= ys[i];
    }
  }
  const A: number[][] = [];
  for (let r = 0; r < m; r++) {
    A.push([]);
    for (let c = 0; c < m; c++) A[r].push(powSums[r + c]);
  }
  return solveLinear(A, rhs);
}

/** Evaluate a polynomial (coeffs low→high order) at y. */
export function evalPoly(coeffs: number[], y: number): number {
  let v = 0;
  let yp = 1;
  for (const c of coeffs) {
    v += c * yp;
    yp *= y;
  }
  return v;
}

/**
 * Radius of curvature (in the y-units used to fit) at row y for a quadratic-or-higher lane.
 * R = (1 + x'²)^{3/2} / |x''|, using x' = c1 + 2·c2·y and x'' = 2·c2. Returns Infinity for a
 * straight (degree-1) line.
 */
export function laneCurvatureRadius(coeffs: number[], y: number): number {
  if (coeffs.length < 3) return Infinity;
  const c1 = coeffs[1];
  const c2 = coeffs[2];
  const dx = c1 + 2 * c2 * y;
  const d2x = 2 * c2;
  if (Math.abs(d2x) < 1e-9) return Infinity;
  return Math.pow(1 + dx * dx, 1.5) / Math.abs(d2x);
}

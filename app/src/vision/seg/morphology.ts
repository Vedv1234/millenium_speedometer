/**
 * Binary morphology on segmentation masks (round 81) with a 3×3 square structuring element.
 * erode/dilate clean up the noisy argmax output before connected-components and lane fitting:
 * `open` removes speckle, `close` fills small holes. Masks are 0/1 Uint8Array, row-major.
 */
type Bin = Uint8Array;

function neighborhoodHit(m: Bin, w: number, h: number, x: number, y: number, wantAll: boolean): boolean {
  // wantAll=true → erode (every neighbour set); false → dilate (any neighbour set).
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx;
      const ny = y + dy;
      const set = nx >= 0 && nx < w && ny >= 0 && ny < h && m[ny * w + nx] === 1;
      if (wantAll && !set) return false; // a missing neighbour fails erosion
      if (!wantAll && set) return true; // any set neighbour satisfies dilation
    }
  }
  return wantAll; // erode: all present → true; dilate: none present → false
}

export function erode(m: Bin, w: number, h: number): Bin {
  const out = new Uint8Array(m.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = neighborhoodHit(m, w, h, x, y, true) ? 1 : 0;
  return out;
}

export function dilate(m: Bin, w: number, h: number): Bin {
  const out = new Uint8Array(m.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = neighborhoodHit(m, w, h, x, y, false) ? 1 : 0;
  return out;
}

/** Opening = erode then dilate (drops small bright speckle). */
export function open(m: Bin, w: number, h: number): Bin {
  return dilate(erode(m, w, h), w, h);
}

/** Closing = dilate then erode (fills small dark holes / gaps in lane lines). */
export function close(m: Bin, w: number, h: number): Bin {
  return erode(dilate(m, w, h), w, h);
}

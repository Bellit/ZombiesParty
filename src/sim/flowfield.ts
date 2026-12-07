/**
 * Campo de distancias (Dijkstra multiorigen) sobre la cuadrícula.
 * Los zombies bajan por el gradiente hacia el jugador más cercano.
 * Las defensas construidas son atravesables con coste alto: los zombies
 * las rodean si pueden y, si no, las golpean hasta romperlas.
 */
export class FlowField {
  readonly dist: Float32Array;
  private heapIdx: Int32Array;
  private heapDist: Float32Array;
  private size = 0;

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    const n = width * height;
    this.dist = new Float32Array(n);
    // Cada casilla puede entrar varias veces en el montículo (sin decrease-key).
    this.heapIdx = new Int32Array(n * 8 + 16);
    this.heapDist = new Float32Array(n * 8 + 16);
  }

  /** cost(i) devuelve Infinity si la casilla es intransitable. */
  compute(targets: number[], cost: (i: number) => number): void {
    const { width: w, height: h, dist } = this;
    dist.fill(Infinity);
    this.size = 0;
    for (const t of targets) {
      dist[t] = 0;
      this.push(t, 0);
    }
    while (this.size > 0) {
      const d = this.heapDist[0];
      const i = this.pop();
      if (d > dist[i]) continue;
      const x = i % w;
      const y = (i - x) / w;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const ni = ny * w + nx;
          const c = cost(ni);
          if (c === Infinity) continue;
          let step = c;
          if (dx !== 0 && dy !== 0) {
            // Sin cortar esquinas: las dos casillas ortogonales deben ser libres.
            if (cost(y * w + nx) !== 1 || cost(ny * w + x) !== 1) continue;
            step = c * Math.SQRT2;
          }
          const nd = d + step;
          if (nd < dist[ni]) {
            dist[ni] = nd;
            this.push(ni, nd);
          }
        }
      }
    }
  }

  private push(i: number, d: number): void {
    let k = this.size++;
    const { heapIdx, heapDist } = this;
    while (k > 0) {
      const parent = (k - 1) >> 1;
      if (heapDist[parent] <= d) break;
      heapIdx[k] = heapIdx[parent];
      heapDist[k] = heapDist[parent];
      k = parent;
    }
    heapIdx[k] = i;
    heapDist[k] = d;
  }

  private pop(): number {
    const { heapIdx, heapDist } = this;
    const top = heapIdx[0];
    const lastI = heapIdx[--this.size];
    const lastD = heapDist[this.size];
    let k = 0;
    for (;;) {
      let child = 2 * k + 1;
      if (child >= this.size) break;
      if (child + 1 < this.size && heapDist[child + 1] < heapDist[child]) child++;
      if (heapDist[child] >= lastD) break;
      heapIdx[k] = heapIdx[child];
      heapDist[k] = heapDist[child];
      k = child;
    }
    heapIdx[k] = lastI;
    heapDist[k] = lastD;
    return top;
  }
}

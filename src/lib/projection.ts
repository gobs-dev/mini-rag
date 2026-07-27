import { cosineSimilarity } from "./similarity";

export interface Point2D {
  id: string;
  text: string;
  x: number;
  y: number;
  isQuery: boolean;
}

/**
 * Run a power iteration on a symmetric matrix to find its dominant eigenvalue and eigenvector.
 */
function powerIteration(
  matrix: number[][],
  numIterations: number = 100
): { eigenvalue: number; eigenvector: number[] } {
  const n = matrix.length;
  // Initialize with a non-zero vector
  let v: number[] = new Array(n).fill(0).map((_, i) => (i === 0 ? 1 : 0));
  let eigenvalue = 0;

  for (let iter = 0; iter < numIterations; iter++) {
    const w = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        w[i] += matrix[i][j] * v[j];
      }
    }

    let num = 0;
    let norm = 0;
    for (let i = 0; i < n; i++) {
      num += v[i] * w[i];
      norm += w[i] * w[i];
    }
    eigenvalue = num;

    const mag = Math.sqrt(norm);
    if (mag < 1e-9) {
      break;
    }

    for (let i = 0; i < n; i++) {
      v[i] = w[i] / mag;
    }
  }

  return { eigenvalue, eigenvector: v };
}

/**
 * Projects high-dimensional embedding vectors into 2D space using Classical Multidimensional Scaling (MDS).
 * Handles edge cases for small numbers of vectors.
 */
export function projectTo2D(
  items: { id: string; text: string; embedding: number[]; isQuery: boolean }[]
): Point2D[] {
  const n = items.length;
  if (n === 0) return [];

  // Edge Case: 1 item
  if (n === 1) {
    return [{ ...items[0], x: 0, y: 0 }];
  }

  // Edge Case: 2 items
  if (n === 2) {
    return [
      { ...items[0], x: -0.5, y: 0 },
      { ...items[1], x: 0.5, y: 0 },
    ];
  }

  // 1. Compute Pairwise Cosine Distance Matrix
  // Distance = 1 - cosineSimilarity (clamped to [0, 2])
  const d2 = new Array(n).fill(0).map(() => new Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) {
      if (i === j) {
        d2[i][j] = 0;
      } else {
        const sim = cosineSimilarity(items[i].embedding, items[j].embedding);
        const dist = Math.max(0, 1 - sim);
        const distSq = dist * dist;
        d2[i][j] = distSq;
        d2[j][i] = distSq;
      }
    }
  }

  // 2. Double Centering
  const rowMeans = new Array(n).fill(0);
  let grandMean = 0;

  for (let i = 0; i < n; i++) {
    let rowSum = 0;
    for (let j = 0; j < n; j++) {
      rowSum += d2[i][j];
    }
    rowMeans[i] = rowSum / n;
    grandMean += rowSum;
  }
  grandMean = grandMean / (n * n);

  // Since it's symmetric, colMeans is same as rowMeans
  const B = new Array(n).fill(0).map(() => new Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      B[i][j] = -0.5 * (d2[i][j] - rowMeans[i] - rowMeans[j] + grandMean);
    }
  }

  // 3. Eigenvalue decomposition via Power Iteration and Deflation
  // First PC
  const pc1 = powerIteration(B);

  // Deflate matrix: B2 = B - lambda1 * v1 * v1^T
  const B2 = new Array(n).fill(0).map(() => new Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      B2[i][j] = B[i][j] - pc1.eigenvalue * pc1.eigenvector[i] * pc1.eigenvector[j];
    }
  }

  // Second PC
  const pc2 = powerIteration(B2);

  // Calculate projected coordinates
  const scale1 = Math.sqrt(Math.max(0, pc1.eigenvalue));
  const scale2 = Math.sqrt(Math.max(0, pc2.eigenvalue));

  // Determine scale normalization for consistent rendering coordinates in [-1, 1] bounds
  let maxVal = 0.0001;
  const rawCoords = items.map((item, i) => {
    const x = pc1.eigenvector[i] * scale1;
    const y = pc2.eigenvector[i] * scale2;
    maxVal = Math.max(maxVal, Math.abs(x), Math.abs(y));
    return { ...item, x, y };
  });

  // Normalize coordinates to fit neatly within [-1, 1] range with some padding
  return rawCoords.map((coord) => ({
    id: coord.id,
    text: coord.text,
    x: (coord.x / maxVal) * 0.8,
    y: (coord.y / maxVal) * 0.8,
    isQuery: coord.isQuery,
  }));
}

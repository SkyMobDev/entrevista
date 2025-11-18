/**
 * A simple 2D point.
 */
export interface Point {
  x: number;
  y: number;
}

/**
 * A rectangle defined by its bounds.
 * Uses standard screen/canvas coordinates: origin at top-left, Y increases downward.
 */
export interface Rectangle {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/**
 * The state of a quadtree node.
 */
const QuadState = {
  EMPTY: "EMPTY", // No rectangles occupy this quad
  FULL: "FULL",   // At least one rectangle fully covers this quad
  MIXED: "MIXED", // Partially occupied - has children
} as const;

type QuadState = typeof QuadState[keyof typeof QuadState];

/**
 * QuadTree for spatial queries on rectangles.
 * 
 * This data structure allows efficient querying of rectangular regions.
 * 
 * Each quad cell is either EMPTY, FULL, or MIXED:
 * - EMPTY: No rectangles intersect this quad
 * - FULL: At least one rectangle fully covers this quad
 * - MIXED: Partially covered - subdivided into children
 */
export class QuadTree {
  private static readonly MIN_QUAD_SIZE = 0.2; // Minimum quad size in pixels

  private bounds: Rectangle;
  private state: QuadState;
  private children: QuadTree[] | null = null;

  /**
   * Creates a new QuadTree covering the given bounds.
   * Initially the tree is EMPTY.
   * 
   * @param bounds The rectangular region this quadtree covers
   */
  constructor(bounds: Rectangle) {
    this.bounds = bounds;
    this.state = QuadState.EMPTY;
  }

  /**
   * Inserts a rectangle into the quadtree, marking overlapping regions as FULL.
   * 
   * @param rect The rectangle to insert (typically a "forbidden zone")
   */
  insert(rect: Rectangle): void {
    // If this rectangle doesn't intersect our bounds, nothing to do
    if (!this.intersects(rect, this.bounds)) {
      return;
    }

    // If we're already full, nothing to do
    if (this.state === QuadState.FULL) {
      return;
    }

    // If this rectangle fully covers our bounds, mark as full
    if (this.covers(rect, this.bounds)) {
      this.state = QuadState.FULL;
      this.children = null; // Release children
      return;
    }

    // Rectangle partially overlaps - need to subdivide
    // Check if we're too small to subdivide
    const width = this.bounds.maxX - this.bounds.minX;
    const height = this.bounds.maxY - this.bounds.minY;
    if (width <= QuadTree.MIN_QUAD_SIZE || height <= QuadTree.MIN_QUAD_SIZE) {
      // Too small to subdivide - mark as FULL (mixed becomes full at leaves)
      this.state = QuadState.FULL;
      return;
    }

    // Subdivide if we haven't already
    this.children ??= this.subdivide();

    // Mark as mixed and insert into children
    this.state = QuadState.MIXED;
    for (const child of this.children) {
      child.insert(rect);
    }
  }

  /**
   * Finds the nearest empty point to the given query point.
   * An "empty" point is one that is in an EMPTY quad (not inside any forbidden zone).
   * 
   * @param point The query point (typically the current center of the dragged piece)
   * @returns The nearest empty point, or null if no empty space exists
   */
  findNearestEmpty(point: Point): Point | null {
    return this.findNearestEmptyRecursive(point, Infinity);
  }

  /**
   * Recursive helper for finding the nearest empty point.
   * 
   * @param point The query point
   * @param maxDistSquared Maximum squared distance to search (for pruning)
   * @returns The nearest empty point within maxDistSquared, or null
   */
  private findNearestEmptyRecursive(
    point: Point,
    maxDistSquared: number
  ): Point | null {
    // If this quad is FULL, no empty points here
    if (this.state === QuadState.FULL) {
      return null;
    }

    // If this quad is too far away, don't search it
    const distSq = this.squaredDistanceToQuad(point, this.bounds);
    if (distSq > maxDistSquared) {
      return null;
    }

    // If this quad is EMPTY (leaf node)
    if (this.state === QuadState.EMPTY) {
      // Find the nearest point in this empty quad
      return this.nearestPointInQuad(point, this.bounds);
    }

    // State is MIXED - search children recursively
    let bestPoint: Point | null = null;
    let bestDistSq = maxDistSquared;

    for (const child of this.children!) {
      const candidate = child.findNearestEmptyRecursive(point, bestDistSq);
      if (candidate !== null) {
        const candidateDistSq = this.squaredDistance(point, candidate);
        if (candidateDistSq < bestDistSq) {
          bestPoint = candidate;
          bestDistSq = candidateDistSq;
        }
      }
    }

    return bestPoint;
  }

  /**
   * Subdivides this quadtree node into four children.
   * All children start as EMPTY.
   * 
   * Subdivision order (screen coordinates, Y increases downward):
   * [0] Top-left
   * [1] Top-right
   * [2] Bottom-left
   * [3] Bottom-right
   */
  private subdivide() {
    const { minX, minY, maxX, maxY } = this.bounds;
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;

    return [
      // Top-left
      new QuadTree({ minX, minY, maxX: midX, maxY: midY }),
      // Top-right
      new QuadTree({ minX: midX, minY, maxX, maxY: midY }),
      // Bottom-left
      new QuadTree({ minX, minY: midY, maxX: midX, maxY }),
      // Bottom-right
      new QuadTree({ minX: midX, minY: midY, maxX, maxY }),
    ];
  }

  /**
   * Checks if two rectangles intersect.
   */
  private intersects(a: Rectangle, b: Rectangle): boolean {
    return !(
      a.maxX <= b.minX ||
      a.minX >= b.maxX ||
      a.maxY <= b.minY ||
      a.minY >= b.maxY
    );
  }

  /**
   * Checks if rectangle a fully covers rectangle b.
   */
  private covers(a: Rectangle, b: Rectangle): boolean {
    return (
      a.minX <= b.minX &&
      a.maxX >= b.maxX &&
      a.minY <= b.minY &&
      a.maxY >= b.maxY
    );
  }

  /**
   * Finds the nearest point within a quad to a given point.
   * If the point is inside the quad, returns the point itself.
   * Otherwise, returns the nearest point on the quad's boundary.
   */
  private nearestPointInQuad(point: Point, quad: Rectangle): Point {
    const x = Math.max(quad.minX, Math.min(point.x, quad.maxX));
    const y = Math.max(quad.minY, Math.min(point.y, quad.maxY));
    return { x, y };
  }

  /**
   * Computes squared distance from a point to the nearest point in a rectangle.
   * Returns 0 if the point is inside the rectangle.
   */
  private squaredDistanceToQuad(point: Point, rect: Rectangle): number {
    const nearest = this.nearestPointInQuad(point, rect);
    return this.squaredDistance(point, nearest);
  }

  /**
   * Computes squared Euclidean distance between two points.
   */
  private squaredDistance(a: Point, b: Point): number {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return dx * dx + dy * dy;
  }
}

/**
 * HELPER FUNCTIONS FOR INTERVIEW CANDIDATES
 */

/**
 * Enlarges a rectangle by adding padding on all sides.
 * Used to create "forbidden zones" via Minkowski sum.
 * 
 * @param rect The rectangle to enlarge
 * @param padX Padding to add on left and right
 * @param padY Padding to add on top and bottom
 */
export function enlargeRectangle(
  rect: Rectangle,
  padX: number,
  padY: number
): Rectangle {
  return {
    minX: rect.minX - padX,
    minY: rect.minY - padY,
    maxX: rect.maxX + padX,
    maxY: rect.maxY + padY,
  };
}

/**
 * Creates a rectangle from center point and dimensions.
 * 
 * @param center Center point of the rectangle
 * @param width Width of the rectangle
 * @param height Height of the rectangle
 */
export function rectangleFromCenter(
  center: Point,
  width: number,
  height: number
): Rectangle {
  const halfWidth = width / 2;
  const halfHeight = height / 2;
  return {
    minX: center.x - halfWidth,
    minY: center.y - halfHeight,
    maxX: center.x + halfWidth,
    maxY: center.y + halfHeight,
  };
}

/**
 * Creates four "wall" rectangles that represent the forbidden zones
 * outside a panel's boundaries.
 * 
 * The walls are positioned and sized to prevent the dragged rectangle's
 * center from being placed in a position that would cause the rectangle
 * to extend outside the panel bounds.
 * 
 * @param panel The panel bounds
 * @param draggedRect The rectangle being dragged (to compute proper wall positioning)
 * @param thickness How thick to make the walls (should be large enough to block queries)
 * @returns Array of four wall rectangles [top, bottom, left, right]
 */
export function createBoundaryWalls(
  panel: Rectangle,
  draggedRect: Rectangle,
  thickness: number = 1000
): Rectangle[] {
  const draggedWidth = draggedRect.maxX - draggedRect.minX;
  const draggedHeight = draggedRect.maxY - draggedRect.minY;
  const halfWidth = draggedWidth / 2;
  const halfHeight = draggedHeight / 2;

  return [
    // Top wall (blocks centers that would place rect above panel)
    {
      minX: panel.minX - thickness,
      minY: panel.minY - thickness,
      maxX: panel.maxX + thickness,
      maxY: panel.minY + halfHeight,
    },
    // Bottom wall (blocks centers that would place rect below panel)
    {
      minX: panel.minX - thickness,
      minY: panel.maxY - halfHeight,
      maxX: panel.maxX + thickness,
      maxY: panel.maxY + thickness,
    },
    // Left wall (blocks centers that would place rect left of panel)
    {
      minX: panel.minX - thickness,
      minY: panel.minY + halfHeight,
      maxX: panel.minX + halfWidth,
      maxY: panel.maxY - halfHeight,
    },
    // Right wall (blocks centers that would place rect right of panel)
    {
      minX: panel.maxX - halfWidth,
      minY: panel.minY + halfHeight,
      maxX: panel.maxX + thickness,
      maxY: panel.maxY - halfHeight,
    },
  ];
}

/**
 * Checks if two rectangles overlap.
 */
export function rectanglesOverlap(a: Rectangle, b: Rectangle): boolean {
  return !(
    a.maxX <= b.minX ||
    a.minX >= b.maxX ||
    a.maxY <= b.minY ||
    a.minY >= b.maxY
  );
}

/**
 * Checks if a rectangle extends outside the panel bounds.
 */
export function rectangleOutsidePanel(rect: Rectangle, panel: Rectangle): boolean {
  return (
    rect.minX < panel.minX ||
    rect.maxX > panel.maxX ||
    rect.minY < panel.minY ||
    rect.maxY > panel.maxY
  );
}
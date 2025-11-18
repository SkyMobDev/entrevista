# Rectangle Packing Interview Problem

## Problem Overview

Build a UI that allows dragging rectangles into a panel with the following features:

### Part 1: Basic Collision Detection
- Display a large rectangle (panel) and a collection of smaller rectangles (pieces)
- Pieces can be dragged and dropped into the panel
- Visual feedback:
  - **Red**: piece overlaps with panel boundary OR overlaps with another piece
  - **Blue**: piece is in a valid position

### Part 2: Advanced - Snapping
Implement intelligent snapping: when dragging a piece, find a nearby valid position (if one exists) that:
- Does not overlap with other pieces
- Does not extend outside the panel boundary

---

## QuadTree API

You have access to a `QuadTree` data structure to help with the snapping feature. The quadtree efficiently represents occupied and empty regions of 2D space.

### Types
```typescript
interface Point {
  x: number;
  y: number;
}

interface Rectangle {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}
```

### Constructor
```typescript
const qt = new QuadTree(bounds: Rectangle)
```

Creates a new quadtree covering the specified rectangular region. Initially, the entire region is empty.

### Methods

#### `insert(rect: Rectangle): void`

Inserts a rectangle into the quadtree, marking the overlapping region as occupied (forbidden).
```typescript
qt.insert({ minX: 100, minY: 100, maxX: 200, maxY: 150 });
```

#### `findNearestEmpty(point: Point): Point | null`

Finds the nearest empty point to the query point. An "empty" point is one that is not inside any inserted rectangle.

Returns `null` if no empty space exists.
```typescript
const snapPosition = qt.findNearestEmpty({ x: 250, y: 180 });
if (snapPosition) {
  // Use snapPosition to place the piece
}
```

### Helper Functions
```typescript
// Enlarge a rectangle by padding on all sides
function enlargeRectangle(
  rect: Rectangle,
  padX: number,
  padY: number
): Rectangle

// Create a rectangle from center point and dimensions
function rectangleFromCenter(
  center: Point,
  width: number,
  height: number
): Rectangle
```

---

## Hints and Spoilers

<details>
<summary><strong>Hint 1</strong></summary>

### The Key Insight: Using QuadTree for Forbidden Regions

When placing a piece, you need to find a position for its **center point** such that the piece doesn't overlap with anything.

Instead of thinking about "where can this rectangle fit?", transform the problem to "where can this center point be placed?"

### Approach

1. **When starting to drag a piece:**
   - Create a new QuadTree covering an extended region around the panel
   - For each **already-placed** piece, enlarge it by half the width and half the height of the **dragged piece**
   - Insert these enlarged rectangles into the quadtree

2. **Why enlarge?**
   - If you place the dragged piece's center at point P, the piece will occupy:
     - `[P.x - width/2, P.x + width/2]` horizontally
     - `[P.y - height/2, P.y + height/2]` vertically
   - An enlarged rectangle represents all center points that would cause overlap

3. **Query for snap position:**
```typescript
   const draggedWidth = draggedPiece.maxX - draggedPiece.minX;
   const draggedHeight = draggedPiece.maxY - draggedPiece.minY;
   
   const qt = new QuadTree(extendedBounds);
   
   // Insert enlarged pieces
   placedPieces.forEach(piece => {
     const forbiddenZone = enlargeRectangle(
       piece,
       draggedWidth / 2,
       draggedHeight / 2
     );
     qt.insert(forbiddenZone);
   });
   
   // Find valid center point
   const snapPosition = qt.findNearestEmpty(currentMousePosition);
```

### Mathematical Note: Minkowski Sums

This enlargement technique is actually computing the [Minkowski sum](https://en.wikipedia.org/wiki/Minkowski_addition) of the placed piece and the dragged piece. For axis-aligned rectangles, the Minkowski sum is simply an enlarged rectangle, which is why this approach works so elegantly.

</details>

<details>
<summary><strong>Hint 2</strong></summary>

### The Problem: Handling Panel Boundaries

The quadtree only knows about placed pieces, not the panel boundaries. How do we prevent the dragged piece from going outside the panel?

### Solution: Boundary Walls

```typescript
// Create boundary walls around a panel
function createBoundaryWalls(
  panel: Rectangle,
  draggedRect: Rectangle,
  thickness?: number
): Rectangle[]
```

Treat the panel boundaries as additional obstacles by creating "wall" rectangles around the panel:
```typescript
const walls = createBoundaryWalls(panel, draggedPiece);
walls.forEach(wall => qt.insert(wall));
```

The `createBoundaryWalls` helper creates four thick rectangles:
- **Top wall**: Blocks center points that would place the piece above the panel
- **Bottom wall**: Blocks center points that would place the piece below the panel  
- **Left wall**: Blocks center points that would place the piece to the left of the panel
- **Right wall**: Blocks center points that would place the piece to the right of the panel

These walls are positioned based on the dragged piece's dimensions to ensure any valid center point returned by `findNearestEmpty` will keep the piece fully within the panel.

### Complete Example
```typescript
const qt = new QuadTree(extendedBounds);

// Add boundary walls
const walls = createBoundaryWalls(panel, draggedPiece);
walls.forEach(wall => qt.insert(wall));

// Add forbidden zones for placed pieces
placedPieces.forEach(piece => {
  const forbiddenZone = enlargeRectangle(
    piece,
    draggedWidth / 2,
    draggedHeight / 2
  );
  qt.insert(forbiddenZone);
});

// Now findNearestEmpty considers both pieces AND boundaries
const snapPosition = qt.findNearestEmpty(mousePosition);
```

</details>

---

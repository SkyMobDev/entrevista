import { useState, useRef } from "react";
import {
  type Rectangle,
  type Point,
  QuadTree,
  enlargeRectangle,
  rectangleFromCenter,
  createBoundaryWalls,
  rectanglesOverlap,
  rectangleOutsidePanel,
} from "./helpers";

interface Piece {
  id: number;
  rect: Rectangle;
  placed: boolean;
}

export default function App() {
  const [panelWidth, setPanelWidth] = useState(800);
  const [panelHeight, setPanelHeight] = useState(600);
  const [pieces, setPieces] = useState<Piece[]>([
    { id: 1, rect: { minX: 50, minY: 50, maxX: 150, maxY: 100 }, placed: true },
    {
      id: 2,
      rect: { minX: 200, minY: 150, maxX: 300, maxY: 250 },
      placed: true,
    },
  ]);
  const [nextId, setNextId] = useState(3);
  const [newPieceWidth, setNewPieceWidth] = useState(80);
  const [newPieceHeight, setNewPieceHeight] = useState(60);
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [dragOffset, setDragOffset] = useState<Point>({ x: 0, y: 0 });
  const [snapEnabled, setSnapEnabled] = useState(true);
  const canvasRef = useRef<HTMLDivElement>(null);

  const panel: Rectangle = {
    minX: 0,
    minY: 0,
    maxX: panelWidth,
    maxY: panelHeight,
  };

  const addPiece = () => {
    const newPiece: Piece = {
      id: nextId,
      rect: {
        minX: 0,
        minY: 0,
        maxX: newPieceWidth,
        maxY: newPieceHeight,
      },
      placed: false,
    };
    setPieces([...pieces, newPiece]);
    setNextId(nextId + 1);
  };

  const handleMouseDown = (e: React.MouseEvent, pieceId: number) => {
    const piece = pieces.find((p) => p.id === pieceId);
    if (!piece) return;

    const canvasRect = canvasRef.current?.getBoundingClientRect();
    if (!canvasRect) return;

    // Mouse position relative to canvas
    const mouseX = e.clientX - canvasRect.left;
    const mouseY = e.clientY - canvasRect.top;

    // Calculate center of piece (in canvas coordinates)
    const centerX = (piece.rect.minX + piece.rect.maxX) / 2;
    const centerY = (piece.rect.minY + piece.rect.maxY) / 2;

    // Store offset from mouse to piece center
    setDragOffset({
      x: mouseX - centerX,
      y: mouseY - centerY,
    });
    setDraggingId(pieceId);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (draggingId === null) return;

    const piece = pieces.find((p) => p.id === draggingId);
    if (!piece) return;

    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    // Calculate desired center
    let centerX = mouseX - dragOffset.x;
    let centerY = mouseY - dragOffset.y;

    const width = piece.rect.maxX - piece.rect.minX;
    const height = piece.rect.maxY - piece.rect.minY;

    // Apply snapping if enabled
    if (snapEnabled) {
      const otherPieces = pieces.filter((p) => p.id !== draggingId && p.placed);

      // Build quadtree
      const extendedBounds: Rectangle = {
        minX: panel.minX - 500,
        minY: panel.minY - 500,
        maxX: panel.maxX + 500,
        maxY: panel.maxY + 500,
      };
      const qt = new QuadTree(extendedBounds);

      // Insert boundary walls
      const draggedRect = { minX: 0, minY: 0, maxX: width, maxY: height };
      const walls = createBoundaryWalls(panel, draggedRect);
      walls.forEach((wall) => qt.insert(wall));

      // Insert other pieces as forbidden zones
      otherPieces.forEach((p) => {
        const forbiddenZone = enlargeRectangle(p.rect, width / 2, height / 2);
        qt.insert(forbiddenZone);
      });

      // Find nearest empty point
      const snapPosition = qt.findNearestEmpty({ x: centerX, y: centerY });
      if (snapPosition) {
        centerX = snapPosition.x;
        centerY = snapPosition.y;
      }
    }

    // Update piece position
    const updatedRect = rectangleFromCenter(
      { x: centerX, y: centerY },
      width,
      height
    );

    setPieces(
      pieces.map((p) =>
        p.id === draggingId ? { ...p, rect: updatedRect, placed: true } : p
      )
    );
  };

  const handleMouseUp = () => {
    setDraggingId(null);
  };

  // Check if a piece has collisions
  const hasCollision = (piece: Piece): boolean => {
    if (!piece.placed) return false;

    // Check panel boundary
    if (rectangleOutsidePanel(piece.rect, panel)) return true;

    // Check other pieces
    const otherPieces = pieces.filter((p) => p.id !== piece.id && p.placed);
    return otherPieces.some((p) => rectanglesOverlap(piece.rect, p.rect));
  };

  return (
    <div style={{ padding: 20, fontFamily: "sans-serif" }}>
      <h1>Rectangle Packing Sandbox</h1>

      <div style={{ marginBottom: 20 }}>
        <h2>Panel Settings</h2>
        <label>
          Width:{" "}
          <input
            type="number"
            value={panelWidth}
            onChange={(e) => setPanelWidth(Number(e.target.value))}
            style={{ marginLeft: 10, marginRight: 20 }}
          />
        </label>
        <label>
          Height:{" "}
          <input
            type="number"
            value={panelHeight}
            onChange={(e) => setPanelHeight(Number(e.target.value))}
            style={{ marginLeft: 10 }}
          />
        </label>
      </div>

      <div style={{ marginBottom: 20 }}>
        <h2>Add Piece</h2>
        <label>
          Width:{" "}
          <input
            type="number"
            value={newPieceWidth}
            onChange={(e) => setNewPieceWidth(Number(e.target.value))}
            style={{ marginLeft: 10, marginRight: 20 }}
          />
        </label>
        <label>
          Height:{" "}
          <input
            type="number"
            value={newPieceHeight}
            onChange={(e) => setNewPieceHeight(Number(e.target.value))}
            style={{ marginLeft: 10, marginRight: 20 }}
          />
        </label>
        <button onClick={addPiece}>Add Piece</button>
      </div>

      <div style={{ marginBottom: 20 }}>
        <label>
          <input
            type="checkbox"
            checked={snapEnabled}
            onChange={(e) => setSnapEnabled(e.target.checked)}
          />{" "}
          Enable Snapping
        </label>
      </div>

      <div style={{ marginBottom: 10 }}>
        <strong>Pieces:</strong> {pieces.length} | <strong>Placed:</strong>{" "}
        {pieces.filter((p) => p.placed).length}
      </div>

      <div
        ref={canvasRef}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        style={{
          position: "relative",
          width: panelWidth,
          height: panelHeight,
          border: "2px solid black",
          backgroundColor: "#f0f0f0",
          cursor: draggingId !== null ? "grabbing" : "default",
        }}
      >
        {pieces.map((piece) => {
          const isColliding = hasCollision(piece);
          const width = piece.rect.maxX - piece.rect.minX;
          const height = piece.rect.maxY - piece.rect.minY;

          return (
            <div
              key={piece.id}
              onMouseDown={(e) => handleMouseDown(e, piece.id)}
              style={{
                position: "absolute",
                left: piece.rect.minX,
                top: piece.rect.minY,
                width,
                height,
                backgroundColor: isColliding ? "#ff6b6b" : "#4dabf7",
                border: "2px solid " + (isColliding ? "#c92a2a" : "#1971c2"),
                boxSizing: "border-box",
                cursor: "grab",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "white",
                fontWeight: "bold",
                userSelect: "none",
              }}
            >
              {piece.id}
            </div>
          );
        })}
      </div>

      <div style={{ marginTop: 20 }}>
        <h3>Instructions</h3>
        <ul>
          <li>Adjust panel size using the width/height inputs</li>
          <li>Add pieces with custom dimensions</li>
          <li>Drag pieces into the panel</li>
          <li>Red = collision detected (overlaps boundary or other piece)</li>
          <li>Blue = valid placement</li>
          <li>Toggle snapping to see the quadtree in action</li>
        </ul>
      </div>
    </div>
  );
}

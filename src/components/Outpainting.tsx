import React, { useRef, useState, useEffect } from "react";
import { validateImage } from "./alphaChecker";
import CanvasDraw from "react-canvas-draw";

// Define types
interface CanvasSize {
  width: number;
  height: number;
}

interface Position {
  x: number;
  y: number;
}

interface OutpaintingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

const ComfyUIOutpainting: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawCanvasRef = useRef<CanvasDraw | null>(null);
  const [originalImage, setOriginalImage] = useState<HTMLImageElement | null>(
    null
  );
  const [canvasSize, setCanvasSize] = useState<CanvasSize>({
    width: window.innerWidth,
    height: window.innerHeight,
  });
  const [canvasDrawSize, setCanvasDrawSize] = useState<CanvasSize | null>(null);
  const [imagePosition, setImagePosition] = useState<Position>({ x: 0, y: 0 });
  const [isImageLoaded, setIsImageLoaded] = useState<boolean>(false);

  // Outpainting box state
  const [outpaintBox, setOutpaintBox] = useState<OutpaintingBox | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isResizing, setIsResizing] = useState<boolean>(false);
  const [resizeHandle, setResizeHandle] = useState<string>("");
  const [dragStartPos, setDragStartPos] = useState<Position>({ x: 0, y: 0 });
  const [boxStartPos, setBoxStartPos] = useState<OutpaintingBox | null>(null);

  // Annotation state
  const [isPenMode, setIsPenMode] = useState<boolean>(false);
  const [penColor, setPenColor] = useState<string>("#FFFFFF"); // Default white
  const [penWidth, setPenWidth] = useState<number>(10);
  const [hasAnnotations, setHasAnnotations] = useState<boolean>(false);

  // Update canvas size when window resizes
  useEffect(() => {
    const handleResize = () => {
      setCanvasSize({ width: window.innerWidth, height: window.innerHeight });
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Initialize canvas on component mount or when canvas size changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Update canvas dimensions
    canvas.width = canvasSize.width;
    canvas.height = canvasSize.height;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Fill with dark background
    ctx.fillStyle = "#1a1a1a";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw checkerboard pattern for transparency visualization
    drawCheckerboard(ctx);

    if (!isImageLoaded) {
      // Add instruction text
      ctx.fillStyle = "white";
      ctx.font = "20px Arial";
      ctx.textAlign = "center";
      ctx.fillText(
        "Upload an image to begin",
        canvas.width / 2,
        canvas.height / 2
      );
    }

    // If image was already loaded, update its position to remain centered
    if (originalImage) {
      const x = Math.floor((canvasSize.width - originalImage.width) / 2);
      const y = Math.floor((canvasSize.height - originalImage.height) / 2);
      setImagePosition({ x, y });
    }
  }, [canvasSize, isImageLoaded]);

  // Redraw canvas whenever relevant states change
  useEffect(() => {
    redrawCanvas();
  }, [
    originalImage,
    imagePosition,
    outpaintBox,
    canvasSize,
    isPenMode,
    hasAnnotations,
  ]);

  // Draw checkerboard pattern to indicate transparency
  const drawCheckerboard = (ctx: CanvasRenderingContext2D): void => {
    const tileSize = 16;
    for (let y = 0; y < canvasSize.height; y += tileSize) {
      for (let x = 0; x < canvasSize.width; x += tileSize) {
        ctx.fillStyle =
          (x / tileSize + y / tileSize) % 2 === 0 ? "#3a3a3a" : "#2a2a2a";
        ctx.fillRect(x, y, tileSize, tileSize);
      }
    }
  };

  // Redraw the entire canvas
  const redrawCanvas = (): void => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Clear canvas
    ctx.fillStyle = "#1a1a1a";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw checkerboard for transparency
    drawCheckerboard(ctx);

    // Draw the image if it exists
    if (originalImage) {
      ctx.drawImage(originalImage, imagePosition.x, imagePosition.y);
    }

    // Draw the outpainting box if it exists
    if (outpaintBox) {
      // Draw semi-transparent overlay for the outpainting area
      ctx.fillStyle = "rgba(65, 105, 225, 0)";
      ctx.fillRect(
        outpaintBox.x,
        outpaintBox.y,
        outpaintBox.width,
        outpaintBox.height
      );

      // Draw border
      ctx.strokeStyle = "white";
      ctx.lineWidth = 2;
      ctx.strokeRect(
        outpaintBox.x,
        outpaintBox.y,
        outpaintBox.width,
        outpaintBox.height
      );

      // Draw resize handles if not in pen mode
      if (!isPenMode) {
        const handleSize = 8;
        const handles = [
          {
            x: outpaintBox.x - handleSize / 2,
            y: outpaintBox.y - handleSize / 2,
            cursor: "nwse-resize",
            name: "nw",
          },
          {
            x: outpaintBox.x + outpaintBox.width - handleSize / 2,
            y: outpaintBox.y - handleSize / 2,
            cursor: "nesw-resize",
            name: "ne",
          },
          {
            x: outpaintBox.x - handleSize / 2,
            y: outpaintBox.y + outpaintBox.height - handleSize / 2,
            cursor: "nesw-resize",
            name: "sw",
          },
          {
            x: outpaintBox.x + outpaintBox.width - handleSize / 2,
            y: outpaintBox.y + outpaintBox.height - handleSize / 2,
            cursor: "nwse-resize",
            name: "se",
          },
          {
            x: outpaintBox.x + outpaintBox.width / 2 - handleSize / 2,
            y: outpaintBox.y - handleSize / 2,
            cursor: "ns-resize",
            name: "n",
          },
          {
            x: outpaintBox.x + outpaintBox.width - handleSize / 2,
            y: outpaintBox.y + outpaintBox.height / 2 - handleSize / 2,
            cursor: "ew-resize",
            name: "e",
          },
          {
            x: outpaintBox.x + outpaintBox.width / 2 - handleSize / 2,
            y: outpaintBox.y + outpaintBox.height - handleSize / 2,
            cursor: "ns-resize",
            name: "s",
          },
          {
            x: outpaintBox.x - handleSize / 2,
            y: outpaintBox.y + outpaintBox.height / 2 - handleSize / 2,
            cursor: "ew-resize",
            name: "w",
          },
        ];

        handles.forEach((handle) => {
          ctx.fillStyle = "white";
          ctx.fillRect(handle.x, handle.y, handleSize, handleSize);
          ctx.strokeRect(handle.x, handle.y, handleSize, handleSize);
        });
      }
    }
  };

  // Handle image upload
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    const reader = new FileReader();

    reader.onload = (event: ProgressEvent<FileReader>) => {
      if (!event.target || typeof event.target.result !== "string") return;

      const img = new Image();
      img.onload = () => {
        // Center the image on canvas
        const x = Math.floor((canvasSize.width - img.width) / 2);
        const y = Math.floor((canvasSize.height - img.height) / 2);

        setOriginalImage(img);
        setImagePosition({ x, y });
        setIsImageLoaded(true);
        setHasAnnotations(false);

        // Reset any previous drawings
        if (drawCanvasRef.current) {
          drawCanvasRef.current.clear();
        }

        // Create initial outpainting box around the image with 1:1 aspect ratio
        const maxDimension = Math.max(img.width, img.height) + 100;
        setOutpaintBox({
          x: x - (maxDimension - img.width) / 2,
          y: y - (maxDimension - img.height) / 2,
          width: maxDimension,
          height: maxDimension,
        });

        setCanvasDrawSize({
          width: img.width,
          height: img.height,
        });
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  // Handle mouse down for different operations based on mode
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>): void => {
    if (isPenMode) return; // Skip handling when in pen mode - react-canvas-draw will handle it

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    if (!outpaintBox) {
      // Create a new box
      setOutpaintBox({
        x: mouseX,
        y: mouseY,
        width: 0,
        height: 0,
      });
      setIsDragging(true);
      setDragStartPos({ x: mouseX, y: mouseY });
      setBoxStartPos({ x: mouseX, y: mouseY, width: 0, height: 0 });
      return;
    }

    // Check if clicking on a resize handle
    const handleSize = 8;
    const handles = [
      {
        x: outpaintBox.x - handleSize / 2,
        y: outpaintBox.y - handleSize / 2,
        cursor: "nwse-resize",
        name: "nw",
      },
      {
        x: outpaintBox.x + outpaintBox.width - handleSize / 2,
        y: outpaintBox.y - handleSize / 2,
        cursor: "nesw-resize",
        name: "ne",
      },
      {
        x: outpaintBox.x - handleSize / 2,
        y: outpaintBox.y + outpaintBox.height - handleSize / 2,
        cursor: "nesw-resize",
        name: "sw",
      },
      {
        x: outpaintBox.x + outpaintBox.width - handleSize / 2,
        y: outpaintBox.y + outpaintBox.height - handleSize / 2,
        cursor: "nwse-resize",
        name: "se",
      },
      {
        x: outpaintBox.x + outpaintBox.width / 2 - handleSize / 2,
        y: outpaintBox.y - handleSize / 2,
        cursor: "ns-resize",
        name: "n",
      },
      {
        x: outpaintBox.x + outpaintBox.width - handleSize / 2,
        y: outpaintBox.y + outpaintBox.height / 2 - handleSize / 2,
        cursor: "ew-resize",
        name: "e",
      },
      {
        x: outpaintBox.x + outpaintBox.width / 2 - handleSize / 2,
        y: outpaintBox.y + outpaintBox.height - handleSize / 2,
        cursor: "ns-resize",
        name: "s",
      },
      {
        x: outpaintBox.x - handleSize / 2,
        y: outpaintBox.y + outpaintBox.height / 2 - handleSize / 2,
        cursor: "ew-resize",
        name: "w",
      },
    ];

    for (const handle of handles) {
      if (
        mouseX >= handle.x &&
        mouseX <= handle.x + handleSize &&
        mouseY >= handle.y &&
        mouseY <= handle.y + handleSize
      ) {
        setIsResizing(true);
        setResizeHandle(handle.name);
        setDragStartPos({ x: mouseX, y: mouseY });
        setBoxStartPos({ ...outpaintBox });
        return;
      }
    }

    // Check if clicking inside the box (for dragging)
    if (
      mouseX >= outpaintBox.x &&
      mouseX <= outpaintBox.x + outpaintBox.width &&
      mouseY >= outpaintBox.y &&
      mouseY <= outpaintBox.y + outpaintBox.height
    ) {
      setIsDragging(true);
      setDragStartPos({ x: mouseX, y: mouseY });
      setBoxStartPos({ ...outpaintBox });
      return;
    }

    // Create a new box if clicking outside
    setOutpaintBox({
      x: mouseX,
      y: mouseY,
      width: 0,
      height: 0,
    });
    setIsDragging(true);
    setDragStartPos({ x: mouseX, y: mouseY });
    setBoxStartPos({ x: mouseX, y: mouseY, width: 0, height: 0 });
  };

  // Handle mouse move for different operations
  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>): void => {
    if (isPenMode) return; // Skip handling when in pen mode

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    // Handle box operations
    if (!isDragging && !isResizing) return;

    if (!boxStartPos) return;

    const deltaX = mouseX - dragStartPos.x;
    const deltaY = mouseY - dragStartPos.y;

    if (isResizing) {
      // Handle resizing with 1:1 aspect ratio
      let newBox = { ...boxStartPos };

      // Calculate the larger delta to maintain square aspect ratio
      const maxDelta = Math.max(Math.abs(deltaX), Math.abs(deltaY));
      const signedDeltaX = Math.sign(deltaX) * maxDelta;
      const signedDeltaY = Math.sign(deltaY) * maxDelta;

      switch (resizeHandle) {
        case "nw":
          newBox.x = boxStartPos.x + signedDeltaX;
          newBox.y = boxStartPos.y + signedDeltaY;
          newBox.width = boxStartPos.width - signedDeltaX;
          newBox.height = boxStartPos.width - signedDeltaX; // Use width to ensure square
          break;
        case "ne":
          newBox.y = boxStartPos.y + signedDeltaY;
          newBox.width = boxStartPos.width + signedDeltaX;
          newBox.height = boxStartPos.width + signedDeltaX; // Use width to ensure square
          break;
        case "sw":
          newBox.x = boxStartPos.x + signedDeltaX;
          newBox.width = boxStartPos.width - signedDeltaX;
          newBox.height = boxStartPos.width - signedDeltaX; // Use width to ensure square
          break;
        case "se":
          newBox.width = boxStartPos.width + signedDeltaX;
          newBox.height = boxStartPos.width + signedDeltaX; // Use width to ensure square
          break;
        case "n":
          // For cardinal directions, adjust both dimensions equally
          newBox.y = boxStartPos.y + signedDeltaY;
          newBox.width = boxStartPos.width - signedDeltaY;
          newBox.height = boxStartPos.width - signedDeltaY;
          // Adjust x to keep centered
          newBox.x = boxStartPos.x + signedDeltaY / 2;
          break;
        case "e":
          newBox.width = boxStartPos.width + signedDeltaX;
          newBox.height = boxStartPos.width + signedDeltaX;
          // Adjust y to keep centered
          newBox.y = boxStartPos.y - signedDeltaX / 2;
          break;
        case "s":
          newBox.height = boxStartPos.height + signedDeltaY;
          newBox.width = boxStartPos.height + signedDeltaY;
          // Adjust x to keep centered
          newBox.x = boxStartPos.x - signedDeltaY / 2;
          break;
        case "w":
          newBox.x = boxStartPos.x + signedDeltaX;
          newBox.width = boxStartPos.width - signedDeltaX;
          newBox.height = boxStartPos.width - signedDeltaX;
          // Adjust y to keep centered
          newBox.y = boxStartPos.y + signedDeltaX / 2;
          break;
      }

      // Ensure width and height are not negative
      if (newBox.width < 0) {
        newBox.x = newBox.x + newBox.width;
        newBox.width = Math.abs(newBox.width);
        newBox.height = newBox.width; // Maintain square
      }

      if (newBox.height < 0) {
        newBox.y = newBox.y + newBox.height;
        newBox.height = Math.abs(newBox.height);
        newBox.width = newBox.height; // Maintain square
      }

      // Ensure width and height are exactly equal (1:1 ratio)
      const size = Math.max(newBox.width, newBox.height);
      newBox.width = size;
      newBox.height = size;

      setOutpaintBox(newBox);
    } else if (isDragging) {
      // Handle dragging the entire box
      setOutpaintBox({
        x: boxStartPos.x + deltaX,
        y: boxStartPos.y + deltaY,
        width: boxStartPos.width,
        height: boxStartPos.height,
      });
    }
  };

  // Handle mouse up to end operations
  const handleMouseUp = (): void => {
    setIsDragging(false);
    setIsResizing(false);
  };

  // Handle mouse out to end operations
  const handleMouseOut = (): void => {
    setIsDragging(false);
    setIsResizing(false);
  };

  // Monitor for drawing events on react-canvas-draw
  const handleDrawingChange = () => {
    setHasAnnotations(true);
  };

  // Toggle pen mode on/off
  const togglePenMode = (): void => {
    setIsPenMode(!isPenMode);
  };

  // Clear all pen strokes
  const clearPenStrokes = (): void => {
    if (drawCanvasRef.current) {
      drawCanvasRef.current.clear();
      setHasAnnotations(false);
    }
  };

  // Export the canvas as a PNG with transparency for ComfyUI
  const exportForComfyUI = (): void => {
    if (!originalImage || !outpaintBox) return;

    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = outpaintBox.width;
    exportCanvas.height = outpaintBox.height;
    const exportCtx = exportCanvas.getContext("2d");
    if (!exportCtx) return;

    // Clear the export canvas
    exportCtx.clearRect(0, 0, exportCanvas.width, exportCanvas.height);

    // Calculate the position of the original image relative to the outpainting box
    const relativeX = imagePosition.x - outpaintBox.x;
    const relativeY = imagePosition.y - outpaintBox.y;

    // Draw the original image at its relative position
    exportCtx.drawImage(originalImage, relativeX, relativeY);

    console.log("Original image drawn at:", relativeX, relativeY);
    console.log(
      "Outpaint box dimensions:",
      outpaintBox.width,
      outpaintBox.height
    );

    // Handle annotations
    if (hasAnnotations && drawCanvasRef.current) {
      console.log("Annotations exist, attempting to include them");

      try {
        // Get both annotation layers
        const drawingCanvas = (drawCanvasRef.current as any).canvas.drawing;
        const tempCanvas = (drawCanvasRef.current as any).canvas.temp;

        console.log(
          "Drawing canvas dimensions:",
          drawingCanvas.width,
          drawingCanvas.height
        );

        // Create an offscreen canvas for annotations
        const annotationCanvas = document.createElement("canvas");
        annotationCanvas.width = drawingCanvas.width;
        annotationCanvas.height = drawingCanvas.height;
        const annotationCtx = annotationCanvas.getContext("2d");

        if (annotationCtx) {
          // Draw both annotation layers
          annotationCtx.drawImage(drawingCanvas, 0, 0);
          annotationCtx.drawImage(tempCanvas, 0, 0);

          // Get annotation mask
          const annotationData = annotationCtx.getImageData(
            0,
            0,
            annotationCanvas.width,
            annotationCanvas.height
          );
          const annotationPixels = annotationData.data;

          // Now, modify only the pixels in the export image where annotations exist
          const exportData = exportCtx.getImageData(
            relativeX,
            relativeY,
            annotationCanvas.width,
            annotationCanvas.height
          );
          const exportPixels = exportData.data;

          for (let i = 0; i < annotationPixels.length; i += 4) {
            if (annotationPixels[i + 3] > 0) {
              // If the pixel is part of an annotation, make the corresponding export image pixel fully transparent
              exportPixels[i + 3] = 0;
            }
          }

          // Apply the modified image back to the export canvas at the correct position
          exportCtx.putImageData(exportData, relativeX, relativeY);
          console.log("Annotated regions made transparent.");
        }
      } catch (error) {
        console.error("Error processing annotations:", error);
      }
    } else {
      console.log("No annotations to include");
    }

    // Export the final canvas
    const dataUrl = exportCanvas.toDataURL("image/png");

    validateImage(dataUrl);

    // Log success
    console.log("Export completed, creating download link");

    // Create download link
    const downloadLink = document.createElement("a");
    downloadLink.href = dataUrl;
    downloadLink.download = "comfyui_export.png";
    downloadLink.click();
  };

  return (
    <div className="outpainting-tool">
      <div
        className="canvas-container"
        style={{
          overflow: "hidden",
          margin: "0",
          padding: "0",
          width: "100vw",
          height: "100vh",
          position: "relative",
        }}
      >
        {/* Main canvas for displaying the image and box */}
        <canvas
          ref={canvasRef}
          width={canvasSize.width}
          height={canvasSize.height}
          className="block absolute top-0 left-0 bg-transparent"
          style={{
            cursor: isPenMode
              ? "none" // Hide cursor in pen mode
              : isResizing
              ? "crosshair"
              : isDragging
              ? "grabbing"
              : "default",
            zIndex: isPenMode ? 1 : 2, // Lower z-index in pen mode so react-canvas-draw is on top
          }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseOut={handleMouseOut}
        />

        {/* React Canvas Draw for pen tool - always rendered but with conditional pointer events */}
        <div
          className="absolute top-[50%] left-[50%] -translate-x-[50%] -translate-y-[50%] bg-transparent"
          style={{
            zIndex: 3, // Higher z-index when in pen mode
            // zIndex: isPenMode ? 3 : 1, // Higher z-index when in pen mode
            pointerEvents: isPenMode ? "auto" : "none",
          }}
        >
          <CanvasDraw
            ref={drawCanvasRef}
            brushColor={penColor}
            brushRadius={penWidth}
            lazyRadius={0}
            canvasWidth={canvasDrawSize?.width}
            canvasHeight={canvasDrawSize?.height}
            hideGrid={true}
            onChange={handleDrawingChange}
            style={{
              background: "transparent",
              cursor: "crosshair",
            }}
            disabled={!isPenMode || !originalImage}
          />
        </div>
      </div>

      <div
        className="tools"
        style={{
          position: "absolute",
          top: "20px",
          left: "20px",
          zIndex: 100,
          background: "rgba(0,0,0,0.7)",
          padding: "12px",
          borderRadius: "8px",
        }}
      >
        <div className="upload-section mb-4">
          <input
            type="file"
            id="imageUpload"
            accept="image/png, image/jpeg"
            onChange={handleImageUpload}
            style={{
              padding: "8px",
              borderRadius: "4px",
              color: "white",
              display: "block",
              marginBottom: "10px",
            }}
          />
        </div>

        {isImageLoaded && (
          <>
            <div className="pen-controls" style={{ marginBottom: "10px" }}>
              <button
                onClick={togglePenMode}
                className={`px-3 py-1 ${
                  isPenMode ? "bg-green-600" : "bg-gray-600"
                } text-white rounded mr-2`}
                style={{ marginRight: "8px" }}
              >
                {isPenMode ? "Pen: ON" : "Pen: OFF"}
              </button>

              {hasAnnotations && (
                <button
                  onClick={clearPenStrokes}
                  className="px-3 py-1 bg-red-600 text-white rounded"
                  style={{ marginBottom: "8px" }}
                >
                  Clear Strokes
                </button>
              )}

              {isPenMode && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    marginTop: "8px",
                  }}
                >
                  <label
                    style={{
                      color: "white",
                      marginRight: "8px",
                      fontSize: "14px",
                    }}
                  >
                    Color:
                  </label>
                  <input
                    type="color"
                    value={penColor}
                    onChange={(e) => setPenColor(e.target.value)}
                    style={{ marginRight: "10px" }}
                  />

                  <label
                    style={{
                      color: "white",
                      marginRight: "8px",
                      fontSize: "14px",
                    }}
                  >
                    Width:
                  </label>
                  <input
                    type="range"
                    min="1"
                    max="20"
                    value={penWidth}
                    onChange={(e) => setPenWidth(parseInt(e.target.value))}
                    style={{ width: "80px" }}
                  />
                  <span
                    style={{
                      color: "white",
                      marginLeft: "5px",
                      fontSize: "14px",
                    }}
                  >
                    {penWidth}px
                  </span>
                </div>
              )}
            </div>

            <button
              onClick={exportForComfyUI}
              className="px-4 py-2 bg-purple-600 text-white rounded"
              style={{ display: "block", marginTop: "10px" }}
            >
              Export for ComfyUI
            </button>
          </>
        )}
      </div>

      {!isImageLoaded && (
        <div
          className="instructions"
          style={{
            position: "absolute",
            bottom: "20px",
            left: "20px",
            right: "20px",
            padding: "16px",
            background: "rgba(0,0,0,0.7)",
            color: "white",
            borderRadius: "8px",
            zIndex: 100,
          }}
        >
          <h3 className="font-bold text-lg mb-2">How to use:</h3>
          <ol className="list-decimal pl-5">
            <li>Upload an image</li>
            <li>Drag and resize the blue box to define the outpainting area</li>
            <li>The blue area shows where outpainting will occur</li>
            <li>The box will always maintain a 1:1 aspect ratio</li>
            <li>
              Toggle the pen tool to annotate areas for guided outpainting
            </li>
            <li>Click "Export for ComfyUI" to download the prepared image</li>
            <li>In ComfyUI, the transparent areas will be outpainted</li>
          </ol>
        </div>
      )}
    </div>
  );
};

export default ComfyUIOutpainting;

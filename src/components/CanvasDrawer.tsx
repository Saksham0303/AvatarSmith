import { FC, useState, useRef, useEffect, useCallback } from "react";
import CanvasDraw from "react-canvas-draw";
import { hasAlphaChannel, validateImage } from "./alphaChecker";

interface CanvasDrawerProps {
  uploadedImage: string;
  setMaskImage: (maskDataUrl: string) => void;
  maskImage: string | null;
}

const CanvasDrawer: FC<CanvasDrawerProps> = ({
  uploadedImage,
  setMaskImage,
  maskImage,
}) => {
  const [brushColor, setBrushColor] = useState<string>("#ffffff");
  const [brushRadius, setBrushRadius] = useState<number>(10);
  const canvasDrawRef = useRef<CanvasDraw | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [canvasSize, setCanvasSize] = useState<{
    width: number;
    height: number;
  }>({
    width: 0,
    height: 0,
  });
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [originalImageDimensions, setOriginalImageDimensions] = useState<{
    width: number;
    height: number;
  } | null>(null);

  // Update canvas size when image loads
  const handleImageLoad = useCallback(() => {
    if (imageRef.current) {
      const width = imageRef.current.naturalWidth;
      const height = imageRef.current.naturalHeight;
      setCanvasSize({
        width: imageRef.current.width,
        height: imageRef.current.height,
      });

      // Store the original image dimensions
      setOriginalImageDimensions({ width, height });
    }
  }, []);

  // Load the image and set original dimensions
  useEffect(() => {
    if (uploadedImage) {
      const img = new Image();
      img.onload = () =>
        setOriginalImageDimensions({
          width: img.naturalWidth,
          height: img.naturalHeight,
        });
      img.src = uploadedImage;
    }
  }, [uploadedImage]);

  const stripBase64Prefix = (base64String: string) => {
    return base64String.replace(/^data:image\/(png|jpeg);base64,/, "");
  };

  const handleInpaint = async () => {
    if (!maskImage) {
      setError(
        "No mask has been created. Draw on the image and click 'Save Binary Mask' first."
      );
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      const imageBase64 = stripBase64Prefix(uploadedImage);
      const maskBase64 = stripBase64Prefix(maskImage);

      const requestBody = {
        image: imageBase64,
        mask: maskBase64,
        prompt: "remove the beard",
        steps: 50,
        prompt_upsampling: false,
        seed: 42,
        guidance: 60,
        output_format: "jpeg",
        safety_tolerance: 2,
      };

      const response = await fetch(
        "https://api.us1.bfl.ai/v1/flux-pro-1.0-fill",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Key": "34bf4e8c-0e08-4efb-9d86-f82eb5458752",
          },
          body: JSON.stringify(requestBody),
        }
      );

      const result = await response.json();
      if (result.error) setError(result.error);
      else if (result.image)
        setGeneratedImage(`data:image/jpeg;base64,${result.image}`);

      console.log("Inpainting Result:", result);
    } catch (error) {
      console.error("Error:", error);
      setError("An error occurred during processing. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownloadMergedImage = async () => {
    if (!canvasDrawRef.current) return;
    const { width, height } = canvasSize;

    const offCanvas = document.createElement("canvas");
    const ctx = offCanvas.getContext("2d");

    if (!ctx) return;

    offCanvas.width = width;
    offCanvas.height = height;

    // Load the uploaded image
    const bgImage = new Image();
    bgImage.src = uploadedImage;
    bgImage.crossOrigin = "Anonymous";

    bgImage.onload = async () => {
      // Draw the original image
      ctx.drawImage(bgImage, 0, 0, width, height);

      if (!maskImage) {
        alert("Please save the mask first.");
        return;
      }

      const mask = new Image();
      mask.src = maskImage;
      mask.crossOrigin = "Anonymous";

      mask.onload = () => {
        // Set up mask canvas
        const maskCanvas = document.createElement("canvas");
        const maskCtx = maskCanvas.getContext("2d");
        if (!maskCtx) return;

        maskCanvas.width = width;
        maskCanvas.height = height;
        maskCtx.drawImage(mask, 0, 0, width, height);

        // Get image and mask data
        const imageData = ctx.getImageData(0, 0, width, height);
        const maskData = maskCtx.getImageData(0, 0, width, height).data;

        // Make white annotated areas transparent
        for (let i = 0; i < imageData.data.length; i += 4) {
          // Check if mask pixel is white (or very light)
          const isWhiteAnnotation =
            maskData[i] > 240 && // R value
            maskData[i + 1] > 240 && // G value
            maskData[i + 2] > 240; // B value

          if (isWhiteAnnotation) {
            // Make this pixel transparent in the final image
            imageData.data[i + 3] = 0;
          }
        }

        // Apply the modified image data back to canvas
        ctx.putImageData(imageData, 0, 0);

        // Convert to PNG and download
        const transparentImageUrl = offCanvas.toDataURL("image/png");

        validateImage(transparentImageUrl);

        const link = document.createElement("a");
        link.href = transparentImageUrl;
        link.download = "masked_image.png";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      };
    };
  };
  const handleExportMask = () => {
    if (!canvasDrawRef.current) return;

    const { width, height } = canvasSize;
    const targetWidth = originalImageDimensions?.width || width;
    const targetHeight = originalImageDimensions?.height || height;

    const offCanvas = document.createElement("canvas");
    const ctx = offCanvas.getContext("2d");

    if (ctx) {
      offCanvas.width = targetWidth;
      offCanvas.height = targetHeight;

      // Ensure transparency
      ctx.clearRect(0, 0, targetWidth, targetHeight);

      const drawing = new Image();
      drawing.src = (canvasDrawRef.current as any).getDataURL();

      drawing.onload = () => {
        ctx.drawImage(drawing, 0, 0, targetWidth, targetHeight);

        const maskDataUrl = offCanvas.toDataURL("image/png");
        setMaskImage(maskDataUrl);
        setError(null);
      };
    }
  };

  const handleClear = () => {
    if (canvasDrawRef.current) canvasDrawRef.current.clear();
  };

  return (
    <div className="image-container flex flex-col gap-6">
      <div className="relative">
        <img
          ref={imageRef}
          src={uploadedImage}
          alt="Uploaded"
          className="w-full h-auto"
          onLoad={handleImageLoad}
        />
        {canvasSize.width > 0 && (
          <CanvasDraw
            className="absolute top-0 left-0"
            ref={canvasDrawRef}
            backgroundColor="transparent"
            brushColor={brushColor}
            brushRadius={brushRadius}
            hideGrid
            canvasWidth={canvasSize.width}
            canvasHeight={canvasSize.height}
          />
        )}
      </div>

      <div className="flex flex-wrap gap-4 justify-center">
        <button
          className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded"
          onClick={handleExportMask}
        >
          Save Binary Mask
        </button>

        <button
          className="bg-gray-500 hover:bg-gray-600 text-white px-4 py-2 rounded"
          onClick={handleClear}
        >
          Clear Drawing
        </button>

        <button
          className="bg-gray-500 hover:bg-gray-600 text-white px-4 py-2 rounded"
          onClick={handleDownloadMergedImage}
        >
          Get Masked Image
        </button>

        <button
          className="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded"
          onClick={handleInpaint}
          disabled={isProcessing || !maskImage}
        >
          {isProcessing ? "Processing..." : "Inpaint"}
        </button>
      </div>

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-2 rounded">
          {error}
        </div>
      )}

      {generatedImage && (
        <img
          src={generatedImage}
          alt="Generated Result"
          className="w-full h-auto mt-6"
        />
      )}

      {maskImage && (
        <img src={maskImage} alt="Mask" className="w-full h-auto mt-2" />
      )}
    </div>
  );
};

export default CanvasDrawer;

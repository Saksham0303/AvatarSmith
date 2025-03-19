export function hasAlphaChannel(imageSrc: string) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "Anonymous"; // If loading from a different domain
    img.src = imageSrc;

    img.onload = () => {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      canvas.width = img.width;
      canvas.height = img.height;

      // Draw the image onto the canvas
      ctx?.drawImage(img, 0, 0);

      // Get pixel data
      const imageData = ctx.getImageData(0, 0, img.width, img.height);
      const data = imageData.data; // RGBA array

      // Check alpha values (every 4th value is alpha)
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] !== 255) {
          resolve(true); // Found a non-opaque pixel, so it has an alpha channel
          return;
        }
      }
      resolve(false); // All alpha values are 255, no transparency
    };

    img.onerror = () => resolve(false); // Handle loading errors
  });
}

// Usage in React
export async function validateImage(img: string) {
  const hasAlpha = await hasAlphaChannel(img);
  console.log("Has alpha channel:", hasAlpha);
}

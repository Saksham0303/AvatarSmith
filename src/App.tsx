import React, { useState, FC } from "react";
import CanvasDrawer from "./components/CanvasDrawer";
import "./App.css";
import ComfyUIOutpainting from "./components/Outpainting";

const App: FC = () => {
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [maskImage, setMaskImage] = useState<string | null>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const file: File | undefined = e.target.files
      ? e.target.files[0]
      : undefined;
    const reader: FileReader = new FileReader();
    reader.onloadend = (): void => {
      setUploadedImage(reader.result as string);
    };
    if (file) {
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="App flex flex-col items-center gap-6">
      {/* {uploadedImage && (
        <CanvasDrawer
          maskImage={maskImage}
          uploadedImage={uploadedImage}
          setMaskImage={setMaskImage}
        />
      )} */}
      <ComfyUIOutpainting />
    </div>
  );
};

export default App;

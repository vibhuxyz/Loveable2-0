import { describeUploader } from "../describe";
import { ImageGallery } from "../ui";

export function ImagesPage() {
  return (
    <main className="min-h-svh bg-background">
      <ImageGallery uploader={describeUploader()} />
    </main>
  );
}

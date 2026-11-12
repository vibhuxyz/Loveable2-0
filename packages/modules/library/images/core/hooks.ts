import type { ImageView } from "./types";

export interface ImagesHooks {
  onImageUploaded(image: ImageView): Promise<void> | void;
}

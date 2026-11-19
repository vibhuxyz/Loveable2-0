export { detectAssetSlots, SITE_WIDE_PURPOSES } from "./detect";
export { buildAssetFolder, uploadAsset } from "./cloudinary";
export type { AssetSourceFolder, UploadAssetInput, UploadAssetResult } from "./cloudinary";
export { searchStockImage } from "./stock-search/search-stock-image";
export type { SearchStockImageInput, StockFetch, StockImage, StockSearchError, StockSearchResult } from "./stock-search/search-stock-image";
export { sniffImageMime } from "./stock-search/sniff-image-mime";
export { createPlaceholderImage } from "./placeholder";
export type { PlaceholderImage } from "./placeholder";
export { createUnsplashClient, readUnsplashAccessKey, sharedUnsplashClient } from "./unsplash";
export type {
  UnsplashClient,
  UnsplashError,
  UnsplashErrorCode,
  UnsplashFetch,
  UnsplashResult,
  UnsplashSearchPage,
} from "./unsplash";
export { imageProviderFor } from "./image-provider";
export type {
  GenerateImageInput,
  GeneratedImage,
  ImageGenerationError,
  ImageGenerationErrorCode,
  ImageProvider,
  ImageProviderName,
  Result,
} from "./image-provider";
export {
  extractPdf,
  parsePngDimensions,
  processImageAttachment,
  sniffAttachmentMime,
} from "./attachment";
export type {
  AttachmentSniffResult,
  ExtractedPdfPage,
  ExtractedPdfResult,
  PdfExtractionResult,
  ProcessedImageResult,
} from "./attachment";

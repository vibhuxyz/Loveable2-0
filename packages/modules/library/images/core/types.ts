export interface FocalPoint {
  readonly x: number;
  readonly y: number;
}

export interface ImageView {
  readonly id: string;
  readonly slot: string;
  readonly url: string;
  readonly mimeType: string;
  readonly bytes: number;
  readonly uploadedBy: string;
  readonly createdAt: string;
}

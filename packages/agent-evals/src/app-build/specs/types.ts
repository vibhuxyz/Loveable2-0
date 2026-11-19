export interface AppSpec {
  readonly id: "shop" | "crm" | "booking";
  readonly prompt: string;
  readonly isImageUploadExpected: boolean;
}

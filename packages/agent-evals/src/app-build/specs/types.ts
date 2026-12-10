export type CheckSuite = "modules" | "todo-api" | "todo-ui";

export interface AppSpec {
  readonly id: "shop" | "crm" | "booking" | "todo" | "todo-open";
  readonly prompt: string;
  readonly isImageUploadExpected: boolean;
  readonly checks: CheckSuite;
}

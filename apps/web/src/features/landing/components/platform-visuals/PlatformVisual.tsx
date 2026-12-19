import { AuthVisual } from "./AuthVisual";
import { DatabaseVisual } from "./DatabaseVisual";
import { FunctionsVisual } from "./FunctionsVisual";
import { ObservabilityVisual } from "./ObservabilityVisual";
import { RealtimeVisual } from "./RealtimeVisual";
import { StorageVisual } from "./StorageVisual";

export function PlatformVisual({ tag }: { readonly tag: string }) {
  switch (tag) {
    case "AUTH":
      return <AuthVisual />;
    case "DATA":
      return <DatabaseVisual />;
    case "FILES":
      return <StorageVisual />;
    case "COMPUTE":
      return <FunctionsVisual />;
    case "SOCKETS":
      return <RealtimeVisual />;
    case "OPS":
      return <ObservabilityVisual />;
    default:
      return null;
  }
}

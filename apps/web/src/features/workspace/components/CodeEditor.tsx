import Editor, { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor";
import { languageFromPath } from "@/shared/utils/languageFromPath";
import { useEditor } from "../hooks/useEditor";

// @monaco-editor/react defaults to fetching Monaco from a jsdelivr CDN at
// runtime. We already ship `monaco-editor` as a real dependency (see
// FilesPane's lazy() split) — point the loader at that bundled copy so nothing
// here depends on a third-party CDN being reachable or version-pinned.
loader.config({ monaco });

// Read-only: file contents come from the agent's sandbox, never from a user
// edit here — see D16, edits go through the agent's own tool, not this UI.
export function CodeEditor({ path, content }: { path: string; content: string }) {
  const { handleMount } = useEditor();

  return (
    <Editor
      key={path}
      language={languageFromPath(path)}
      value={content}
      theme="light"
      onMount={handleMount}
      options={{
        readOnly: true,
        minimap: { enabled: false },
        fontSize: 12.5,
        lineHeight: 20,
        padding: { top: 12, bottom: 12 },
        scrollBeyondLastLine: false,
        renderLineHighlight: "none",
        smoothScrolling: true,
        overviewRulerLanes: 0,
        scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
      }}
    />
  );
}

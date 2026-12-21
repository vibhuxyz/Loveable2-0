import { useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ArrowUp, LoaderCircle, Plus, Shuffle } from "lucide-react";
import { pendingPromptStore } from "@/features/agent/pending-prompt";
import { useCreateProject } from "@/features/projects/hooks/useProjects";
import { IntegrationLogo } from "@/shared/components/integration-logo";
import { Dictation } from "./Dictation";
import { IDEAS, MAX_PROMPT_LENGTH, MODES, projectName } from "./ideas";

function Suggestions({ choose }: { choose: (idea: string) => void }) {
  const [group, setGroup] = useState(0);
  return (
    <div className="mx-auto mt-7 max-w-3xl text-center">
      <button type="button" className="inline-flex items-center gap-2 text-xs text-slate-600 hover:text-black"
        onClick={() => setGroup((group + 1) % IDEAS.length)}>
        Not sure where to start? Try these <Shuffle size={14} />
      </button>
      <div className="mt-3 flex flex-wrap justify-center gap-2 sm:gap-3">
        {(IDEAS[group] ?? IDEAS[0]).map((idea) => (
          <button type="button" key={idea} onClick={() => choose(idea)}
            data-idea className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1.5 text-xs shadow-xs hover:bg-white">
            {idea}
          </button>
        ))}
      </div>
    </div>
  );
}

function useStartProject() {
  const create = useCreateProject();
  const navigate = useNavigate();
  const [failure, setFailure] = useState("");
  function start(description: string, prefix: string) {
    const prompt = description.trim();
    if (!prompt || create.isPending || prompt.length + prefix.length > MAX_PROMPT_LENGTH) return;
    setFailure("");
    create.mutate({ name: projectName(prompt), templateId: "nextjs-fullstack", starterId: null, integrations: [] }, {
      onSuccess(project) {
        pendingPromptStore.getState().request({ projectId: project.id, prompt: prefix + prompt });
        void navigate({ to: "/p/$projectId", params: { projectId: project.id }, search: { view: "editor" } })
          .catch(() => setFailure("Project created. Open it from your apps to continue."));
      },
    });
  }
  return { start, isPending: create.isPending, error: create.error?.message ?? failure };
}

export function Composer({ openTools }: { openTools: (prompt: string) => void }) {
  const [mode, setMode] = useState<typeof MODES[number]>(MODES[0]);
  const [description, setDescription] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  const { start, isPending, error } = useStartProject();
  const configure = () => openTools(description.trim() ? mode.prefix + description.trim() : "");
  return (
    <section className="mx-auto w-full max-w-4xl px-4 pb-9 text-center">
      <button type="button" disabled={isPending} onClick={configure}
        className="mt-3 inline-flex items-center gap-2 rounded-full bg-white py-1 pr-1.5 pl-3 text-[11px] font-medium shadow-sm sm:text-xs">
        <span className="flex -space-x-1" aria-hidden="true">
          {["mongodb", "google-oauth", "cloudinary"].map((provider) => (
            <IntegrationLogo key={provider} provider={provider} className="size-5 rounded-full bg-white p-0.5 shadow-xs" />
          ))}
        </span>
        Connect external tools to your website
        <span className="rounded-lg bg-zinc-900 px-2 py-1 text-white">Explore</span>
      </button>
      <h1 className="mt-14 mb-7 text-2xl font-medium tracking-[-0.045em] text-white text-shadow-sm sm:mt-20 sm:text-[clamp(1.5rem,1.7vw,2rem)]">
        Start with one prompt. You can change everything later.
      </h1>
      <form className="mx-auto max-w-3xl text-left" onSubmit={(event) => {
        event.preventDefault();
        start(description, mode.prefix);
      }}>
        <div className="ml-1 flex gap-1 sm:ml-6 sm:gap-1.5">
          {MODES.map((item) => (
            <button key={item.label} type="button" aria-pressed={mode === item} disabled={isPending || description.length + item.prefix.length > MAX_PROMPT_LENGTH} onClick={() => setMode(item)}
              className="flex h-10 items-center justify-center gap-1.5 rounded-t-xl bg-white/40 px-2 text-xs font-semibold whitespace-nowrap text-sky-950 hover:bg-white/65 aria-pressed:bg-sky-50 sm:w-36 sm:text-sm">
              <item.icon className="hidden min-[380px]:block" size={17} />{item.label}
            </button>
          ))}
        </div>
        <div className="rounded-[22px] border-4 border-sky-50 bg-white p-3 shadow-sm focus-within:ring-2 focus-within:ring-white/70">
          <textarea aria-label="Describe your app" ref={field} rows={4} value={description} disabled={isPending}
            maxLength={MAX_PROMPT_LENGTH - mode.prefix.length}
            onChange={(event) => setDescription(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }}
            placeholder="Describe your idea and we’ll bring it to life…"
            className="block h-24 w-full resize-none p-1 text-base outline-none placeholder:text-zinc-400" />
          <div className="flex items-center justify-between">
            <button type="button" aria-label="Choose a starter or connect tools" disabled={isPending} onClick={configure} className="grid size-9 place-items-center rounded-full hover:bg-zinc-100">
              <Plus size={19} />
            </button>
            <div className="mr-1 ml-auto flex items-center gap-2">
              {!isPending && <Dictation append={(words) => setDescription((text) => [text, words].filter(Boolean).join(" ").slice(0, MAX_PROMPT_LENGTH - mode.prefix.length))} />}
            </div>
            <button type="submit" aria-label="Build app" disabled={isPending || !description.trim() || description.length + mode.prefix.length > MAX_PROMPT_LENGTH}
              className="grid h-9 w-12 place-items-center rounded-full bg-zinc-950 text-white disabled:bg-zinc-100 disabled:text-zinc-400">
              {isPending ? <LoaderCircle className="animate-spin motion-reduce:animate-none" /> : <ArrowUp size={21} />}
            </button>
          </div>
          {error && <p role="alert" className="p-2 text-sm text-red-700">{error}</p>}
        </div>
      </form>
      <Suggestions choose={(idea) => { setDescription(idea); field.current?.focus(); }} />
    </section>
  );
}

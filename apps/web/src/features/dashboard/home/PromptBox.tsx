import { ArrowUp, LoaderCircle, Plus } from "lucide-react";
import { Dictation } from "./Dictation";
import { MAX_PROMPT_LENGTH, MODES } from "./ideas";
import type { usePromptBox } from "./use-prompt-box";

interface Props {
  box: ReturnType<typeof usePromptBox>;
  onSubmit: () => void;
  onTools: () => void;
  toolsLabel: string;
  isModeFixed?: boolean;
  isPending?: boolean;
  error?: string;
}

export function PromptBox({ box, onSubmit, onTools, toolsLabel, isModeFixed = false, isPending = false, error }: Props) {
  const { mode, setMode, description, setDescription, field } = box;
  return (
    <form className="mx-auto max-w-3xl text-left" onSubmit={(event) => {
        event.preventDefault();
        if (description.trim() && !isPending) onSubmit();
      }}>
        <div className="ml-1 flex gap-1 sm:ml-6 sm:gap-1.5">
          {isModeFixed ? (
            <span className="flex h-10 w-36 items-center justify-center gap-1.5 rounded-t-xl bg-sky-100 text-sm font-semibold text-sky-950">
              <mode.icon size={17} aria-hidden />{mode.label}
            </span>
          ) : MODES.map((item) => (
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
            <button type="button" aria-label={toolsLabel} disabled={isPending} onClick={onTools} className="grid size-9 place-items-center rounded-full hover:bg-zinc-100">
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
  );
}

import { useState } from "react";
import { User } from "lucide-react";
import type { Msg } from "../schemas/agentSchemas";
import { EditMessageForm, UserMessageActions, type UserMessageControls } from "../message-versions";
import { UserMessageBubble } from "./UserMessageBubble";

interface UserMessageEditing {
  readonly controls: (onEdit: () => void) => UserMessageControls;
  readonly onSubmit: (text: string) => void;
}

export function UserMessageItem({ msg, editing }: { msg: Msg; editing?: UserMessageEditing }) {
  const [isEditing, setIsEditing] = useState(false);

  return (
    <div className="flex max-w-[88%] flex-col items-end gap-1.5 self-end sm:max-w-[80%]">
      <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
        <span className="font-semibold text-[#E3FC18]">You</span>
        <div className="grid size-5.5 place-items-center rounded-full bg-[#E3FC18] text-black shadow-xs">
          <User className="size-3 text-black" />
        </div>
      </div>

      {isEditing && editing ? (
        <EditMessageForm
          initialText={msg.content}
          onCancel={() => setIsEditing(false)}
          onSubmit={(text) => {
            setIsEditing(false);
            editing.onSubmit(text);
          }}
        />
      ) : (
        <UserMessageBubble msg={msg} />
      )}

      {editing && !isEditing && <UserMessageActions content={msg.content} controls={editing.controls(() => setIsEditing(true))} />}
    </div>
  );
}

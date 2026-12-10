import { z } from "zod";

const TodoId = z.union([z.string().min(1), z.number()]).transform(String);

export const TodoShape = z.object({ id: TodoId, title: z.string(), completed: z.boolean() });
export const TodoEnvelope = z.object({ todo: TodoShape });
export const TodoListEnvelope = z.object({ todos: z.array(TodoShape) });
export const SettingsEnvelope = z.object({ settings: z.object({ displayName: z.string().nullable().optional() }) });
export const MeEnvelope = z.object({ user: z.object({ email: z.string() }).nullable() });

export type Todo = z.infer<typeof TodoShape>;

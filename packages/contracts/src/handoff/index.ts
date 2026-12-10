import { z } from "zod";

export const SaveHandoffArgsSchema = z.object({ content: z.string() });

export type SaveHandoffArgs = z.infer<typeof SaveHandoffArgsSchema>;

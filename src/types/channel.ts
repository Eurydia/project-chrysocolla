import { z } from "zod";

export const ChannelSchema = z.object({
  key: z.string().min(1),
  name: z.string().min(1),
  url: z.url(),
});
export type Channel = z.infer<typeof ChannelSchema>;

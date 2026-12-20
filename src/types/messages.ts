import { z } from "zod";
import { ChannelSchema } from "#/types/channel.ts";

export const RequestSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("list") }),
  z.object({
    type: z.literal("block"),
    channels: z.array(ChannelSchema).min(1),
  }),
  z.object({ type: z.literal("unblock"), key: z.string().min(1) }),
]);

export const ChannelsChangedSchema = z.object({
  type: z.literal("channelsChanged"),
});

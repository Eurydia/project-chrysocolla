import { z } from "zod";
import { ChannelSchema } from "#/types/channel.ts";

export const LegacyBlockedChannelSchema = ChannelSchema.extend({
  aliases: z.array(z.string().min(1)),
  blockedAt: z.number().int().nonnegative(),
});
export const BlockedChannelSchema = LegacyBlockedChannelSchema.extend({
  expiresAt: z.number().int().nonnegative(),
});
export type BlockedChannel = z.infer<typeof BlockedChannelSchema>;

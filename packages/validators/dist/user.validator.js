import { z } from "zod";
export const UserSchema = z.object({
    password: z.string().min(8),
    age: z.number().min(18)
});

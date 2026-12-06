import { z } from 'zod';
import { prisma } from '@/lib/db';
import { ok, handleError, readJson, clientIp } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const whiteLabelSchema = z.object({
  brand: z.string().trim().min(2, 'اسم البراند قصير').max(80),
  ownerName: z.string().trim().min(2, 'الاسم قصير').max(80),
  phone: z.string().trim().min(6, 'رقم غير صالح').max(30),
  email: z.string().trim().email('إيميل غير صالح').max(120).optional().or(z.literal('')),
  country: z.string().trim().max(60).optional().or(z.literal('')),
  members: z.string().trim().max(40).optional().or(z.literal('')),
  plan: z.string().trim().max(40).optional().or(z.literal('')),
  message: z.string().trim().max(600).optional().or(z.literal(''))
});

/** Public: a club owner asks about a white-label copy. Stored, nothing charged. */
export async function POST(req: Request) {
  try {
    const ip = clientIp(req);
    await checkRateLimit(`white-label:${ip}`, 5, 3600);
    const body = whiteLabelSchema.parse(await readJson(req));
    const row = await prisma.whiteLabelLead.create({
      data: {
        brand: body.brand,
        ownerName: body.ownerName,
        phone: body.phone,
        email: body.email || null,
        country: body.country || null,
        members: body.members || null,
        plan: body.plan || null,
        message: body.message || null
      }
    });
    return ok({ id: row.id, status: row.status }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

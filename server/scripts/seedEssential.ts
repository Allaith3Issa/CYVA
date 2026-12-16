import bcrypt from 'bcrypt';
import { z } from 'zod';
import { disconnectPrisma, getPrisma, withSqliteRetry } from '../src/prisma.js';
import { emailAddress, password } from '../src/schemas/auth.js';

const admin = z
  .object({
    ADMIN_EMAIL: emailAddress,
    ADMIN_PASSWORD: password,
    ADMIN_FULL_NAME: z.string().trim().min(2).max(100),
  })
  .parse(process.env);
const categories = [
  ['Watches', 'watches'],
  ['Necklaces', 'necklaces'],
  ['Belts', 'belts'],
  ['Prayer Beads', 'prayer-beads'],
] as const;
try {
  const passwordHash = await bcrypt.hash(admin.ADMIN_PASSWORD, 10);
  await withSqliteRetry(() =>
    getPrisma().$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { email: admin.ADMIN_EMAIL } });
      if (user?.role === 'CUSTOMER')
        throw new Error('The seed administrator email belongs to an existing customer.');
      if (!user)
        await tx.user.create({
          data: {
            email: admin.ADMIN_EMAIL,
            fullName: admin.ADMIN_FULL_NAME,
            role: 'ADMIN',
            passwordHash,
          },
        });
      for (const [name, slug] of categories) {
        if (!(await tx.category.findFirst({ where: { OR: [{ name }, { slug }] } }))) {
          await tx.category.create({ data: { name, slug } });
        }
      }
    }),
  );
  console.log('Essential seed complete.');
} finally {
  await disconnectPrisma();
}

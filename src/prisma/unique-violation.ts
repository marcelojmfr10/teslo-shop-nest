import { Prisma } from '../generated/prisma/client';

// Mantiene el mensaje que devolvía Postgres: "Key (campo)=(valor) already exists."
export function uniqueViolationMessage(error: unknown, data: object) {
  if (
    !(error instanceof Prisma.PrismaClientKnownRequestError) ||
    error.code !== 'P2002'
  )
    return null;

  const meta = error.meta as {
    driverAdapterError?: { cause?: { constraint?: { fields?: string[] } } };
  };
  const fields = meta?.driverAdapterError?.cause?.constraint?.fields ?? [];
  const names = fields.map((field) => field.replaceAll('"', ''));
  const values = names.map((name) => (data as Record<string, unknown>)[name]);

  return `Key (${names.join(', ')})=(${values.join(', ')}) already exists.`;
}

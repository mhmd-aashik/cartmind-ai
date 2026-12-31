import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema.js';
import { seedProducts } from './seed-data.js';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('DATABASE_URL is required');
}

const client = postgres(databaseUrl);
const db = drizzle(client, { schema });

async function seed(): Promise<void> {
  const existing = await db
    .select({ name: schema.products.name })
    .from(schema.products);
  const existingNames = new Set(existing.map((product) => product.name));
  const missing = seedProducts.filter(
    (product) => !existingNames.has(product.name),
  );

  if (missing.length === 0) {
    console.log('Products already seeded.');
    return;
  }

  await db.insert(schema.products).values(missing);
  console.log(`Seeded ${missing.length} products.`);
}

try {
  await seed();
} finally {
  await client.end();
}

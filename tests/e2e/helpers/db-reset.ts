import { execFileSync } from 'child_process';
import { Pool } from 'pg';

function esVerdadero(valor: string | undefined): boolean {
  return (valor ?? '').trim().toLowerCase() === 'true';
}

function resolverDatabaseUrl(): string {
  const directa = process.env.DATABASE_URL?.trim();
  if (directa) return directa;

  const host = (process.env.PGHOST || process.env.DB_HOST || '').trim();
  if (!host) return '';

  const port = (process.env.PGPORT || process.env.DB_PORT || '5432').trim();
  const db = (process.env.PGDATABASE || process.env.DB_NAME || 'origen').trim();
  const user = (process.env.PGUSER || process.env.DB_USER || 'postgres').trim();
  const password = encodeURIComponent(process.env.PGPASSWORD || process.env.DB_PASSWORD || '');

  return password
    ? `postgresql://${user}:${password}@${host}:${port}/${db}`
    : `postgresql://${user}@${host}:${port}/${db}`;
}

/**
 * Ejecuta reset + seed antes de cada recorrido E2E.
 * - E2E_SKIP_DB_RESET=true: omite el reset si el stack ya viene limpio desde Docker.
 * - E2E_SEED_CMD: ejecuta un comando personalizado (ej. vía docker compose exec).
 * - DATABASE_URL / DB_* / PG*: resetea y siembra directamente contra Postgres.
 */
export async function resetYSeedBaseDeDatos(): Promise<void> {
  if (esVerdadero(process.env.E2E_SKIP_DB_RESET)) {
    return;
  }

  const seedCmd = process.env.E2E_SEED_CMD?.trim();
  if (seedCmd) {
    execFileSync(seedCmd, {
      shell: true,
      stdio: 'inherit',
      env: process.env,
    });
    return;
  }

  const databaseUrl = resolverDatabaseUrl();
  if (!databaseUrl) {
    throw new Error(
      'Definí DATABASE_URL (o DB_HOST/DB_USER/DB_PASSWORD), E2E_SEED_CMD o E2E_SKIP_DB_RESET=true para ejecutar el reset E2E.',
    );
  }

  const pool = new Pool({ connectionString: databaseUrl });
  try {
    await pool.query(`
      TRUNCATE TABLE
        pedido_items,
        pedidos,
        comentarios,
        productos,
        usuarios
      RESTART IDENTITY CASCADE;
    `);
  } finally {
    await pool.end();
  }

  execFileSync('node --import tsx src/inicializar.ts', {
    shell: true,
    stdio: 'inherit',
    env: {
      ...process.env,
      DATABASE_URL: databaseUrl,
    },
  });
}
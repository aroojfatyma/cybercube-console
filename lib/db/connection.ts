import { Pool } from 'pg';

// Check if connecting to Neon (online database) - requires SSL
const isNeonConnection = process.env.DB_HOST?.includes('neon.tech') || false;

// Validate required environment variables
const requiredEnvVars = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
const missingVars = requiredEnvVars.filter(
  (varName) => !process.env[varName]
);

if (missingVars.length > 0 && process.env.NODE_ENV !== 'test') {
  console.warn(
    `[DB] Warning: Missing environment variables: ${missingVars.join(', ')}. Using defaults.`
  );
}

// Create a connection pool
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'ccit',
  user: process.env.DB_USER || 'postgres',
  password: String(process.env.DB_PASSWORD || ''),
  max: 20, // Maximum number of clients in the pool
  idleTimeoutMillis: 180000, // Close idle clients after 30 seconds
  connectionTimeoutMillis: isNeonConnection ? 10000 : 2000, // Longer timeout for Neon connections
  // SSL is required for Neon connections
  // Note: rejectUnauthorized: false is insecure but may be required for Neon
  // Consider using proper SSL certificates in production
  ...(isNeonConnection && {
    ssl: {
      rejectUnauthorized: false,
    },
  }),
});

// Connection event handlers
pool.on('connect', () => {
  if (process.env.NODE_ENV !== 'test') {
    console.log('[DB] Connected to PostgreSQL database');
  }
});

pool.on('error', (err) => {
  console.error('[DB] Unexpected error on idle client', err);
  // Don't exit the process - let Next.js handle errors gracefully
  // This allows the application to continue running and handle errors at the request level
});

// Graceful shutdown handler
if (typeof process !== 'undefined') {
  const gracefulShutdown = async () => {
    console.log('[DB] Closing database pool...');
    await pool.end();
    console.log('[DB] Database pool closed');
  };

  process.on('SIGINT', gracefulShutdown);
  process.on('SIGTERM', gracefulShutdown);
}

export default pool;


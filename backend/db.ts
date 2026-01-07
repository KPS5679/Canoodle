import { Surreal } from 'surrealdb';

let db: Surreal | null = null;

export async function getDb() {
  if (db) {
    return db;
  }

  const endpoint = process.env.EXPO_PUBLIC_RORK_DB_ENDPOINT;
  const namespace = process.env.EXPO_PUBLIC_RORK_DB_NAMESPACE;
  const token = process.env.EXPO_PUBLIC_RORK_DB_TOKEN;

  if (!endpoint || !namespace || !token) {
    throw new Error('Database configuration missing');
  }

  db = new Surreal();
  
  try {
    await db.connect(endpoint);
    await db.use({ namespace: namespace, database: 'shagmaps' });
    await db.authenticate(token);

    await initializeSchema(db);
    
    console.log('Connected to SurrealDB and initialized schema');
  } catch (error) {
    console.error('Database connection error:', error);
    db = null;
    throw error;
  }
  
  return db;
}

async function initializeSchema(dbInstance: Surreal) {
  try {
    await dbInstance.query(`
      DEFINE TABLE IF NOT EXISTS users SCHEMAFULL;
      DEFINE FIELD IF NOT EXISTS username ON users TYPE string;
      DEFINE FIELD IF NOT EXISTS email ON users TYPE string;
      DEFINE FIELD IF NOT EXISTS password ON users TYPE string;
      DEFINE FIELD IF NOT EXISTS bio ON users TYPE string;
      DEFINE FIELD IF NOT EXISTS profileImage ON users TYPE option<string>;
      DEFINE FIELD IF NOT EXISTS shagsCount ON users TYPE number DEFAULT 0;
      DEFINE FIELD IF NOT EXISTS singlePlayerCount ON users TYPE number DEFAULT 0;
      DEFINE FIELD IF NOT EXISTS starRatings ON users TYPE object;
      DEFINE FIELD IF NOT EXISTS isPrivate ON users TYPE bool DEFAULT false;
      DEFINE INDEX IF NOT EXISTS unique_email ON users COLUMNS email UNIQUE;
      DEFINE INDEX IF NOT EXISTS unique_username ON users COLUMNS username UNIQUE;
    `);
    console.log('Schema initialized');
  } catch (error) {
    console.error('Schema initialization error:', error);
  }
}

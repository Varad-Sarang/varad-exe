import "server-only";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";

type Account = { username: string; email: string; salt: string; password: string };
type PortfolioRecord = { draft?: unknown; published?: unknown };
type Store = {
  accounts: Record<string, Account>;
  sessions: Record<string, string[]>;
  portfolios: Record<string, PortfolioRecord>;
  ownerUsername: string | null;
};
type LegacyStore = { account?: Omit<Account, "username"> & { username?: string }; sessions?: string[]; draft?: unknown; published?: unknown };
type SessionAccount = Pick<Account, "username" | "email">;

const dataDirectory = process.env.PORTFOLIO_DATA_DIR || path.join(process.cwd(), ".data");
const file = path.join(dataDirectory, "portfolio.json");
const reservedUsernames = new Set(["account", "admin", "api", "about", "art", "contact", "projects", "playground", "paid-works", "favicon.ico", "robots.txt", "sitemap.xml"]);
function databaseConnectionString(value: string) {
  try {
    const url = new URL(value);
    const sslmode = url.searchParams.get("sslmode");
    if (["prefer", "require", "verify-ca"].includes(sslmode || "")) {
      url.searchParams.set("sslmode", "verify-full");
      return url.toString();
    }
  } catch {
    // Leave non-URL connection strings untouched for pg to validate.
  }
  return value;
}
const databaseUrl = process.env.DATABASE_URL;
const pool = databaseUrl ? new Pool({ connectionString: databaseConnectionString(databaseUrl), max: 5, idleTimeoutMillis: 30_000 }) : null;
let schemaReady: Promise<void> | null = null;
let queue: Promise<unknown> = Promise.resolve();

async function withTransaction<T>(work: (client: import("pg").PoolClient) => Promise<T>): Promise<T> {
  if (!pool) throw new Error("The shared database is not configured.");
  const client = await pool.connect();
  try { await client.query("BEGIN"); const result = await work(client); await client.query("COMMIT"); return result; }
  catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

async function ensureDatabase() {
  if (!pool) {
    if (process.env.RENDER) throw new Error("Shared portfolio storage is not configured. Set DATABASE_URL to a Render Postgres database, then redeploy.");
    return;
  }
  if (!schemaReady) schemaReady = (async () => {
    await pool.query(`CREATE TABLE IF NOT EXISTS portfolio_accounts (username TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, salt TEXT NOT NULL, password_hash TEXT NOT NULL)`);
    await pool.query(`CREATE TABLE IF NOT EXISTS portfolio_sessions (token_hash TEXT PRIMARY KEY, username TEXT NOT NULL REFERENCES portfolio_accounts(username) ON UPDATE CASCADE ON DELETE CASCADE, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    await pool.query(`CREATE INDEX IF NOT EXISTS portfolio_sessions_username_idx ON portfolio_sessions(username, created_at DESC)`);
    await pool.query(`CREATE TABLE IF NOT EXISTS portfolio_content (username TEXT PRIMARY KEY REFERENCES portfolio_accounts(username) ON UPDATE CASCADE ON DELETE CASCADE, draft JSONB, published JSONB)`);
    await pool.query(`CREATE TABLE IF NOT EXISTS portfolio_media (id TEXT PRIMARY KEY, username TEXT NOT NULL REFERENCES portfolio_accounts(username) ON UPDATE CASCADE ON DELETE CASCADE, content_type TEXT NOT NULL, bytes BYTEA NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    await pool.query(`CREATE TABLE IF NOT EXISTS portfolio_settings (setting TEXT PRIMARY KEY, value TEXT NOT NULL)`);
    const count = await pool.query<{ count: string }>("SELECT count(*)::text AS count FROM portfolio_accounts");
    if (count.rows[0]?.count === "0") {
      const legacy = await read();
      const accounts = Object.values(legacy.accounts);
      if (accounts.length) await withTransaction(async client => {
        for (const account of accounts) {
          await client.query("INSERT INTO portfolio_accounts(username,email,salt,password_hash) VALUES($1,$2,$3,$4) ON CONFLICT(username) DO NOTHING", [account.username, account.email, account.salt, account.password]);
          for (const hash of legacy.sessions[account.username] || []) await client.query("INSERT INTO portfolio_sessions(token_hash,username) VALUES($1,$2) ON CONFLICT DO NOTHING", [hash, account.username]);
          const record = legacy.portfolios[account.username] || {};
          await client.query("INSERT INTO portfolio_content(username,draft,published) VALUES($1,$2::jsonb,$3::jsonb) ON CONFLICT(username) DO NOTHING", [account.username, record.draft == null ? null : JSON.stringify(record.draft), record.published == null ? null : JSON.stringify(record.published)]);
        }
        if (legacy.ownerUsername) await client.query("INSERT INTO portfolio_settings(setting,value) VALUES('owner_username',$1) ON CONFLICT(setting) DO NOTHING", [legacy.ownerUsername]);
      });
    }
  })().catch(error => { schemaReady = null; throw error; });
  await schemaReady;
}

export function normalizeUsername(input: string) {
  return input.trim().toLowerCase();
}

export function validateUsername(input: string) {
  const username = normalizeUsername(input);
  if (!/^[a-z0-9](?:[a-z0-9-]{1,22}[a-z0-9])$/.test(username)) throw new Error("Username must be 3–24 characters using letters, numbers, or single hyphens.");
  if (username.includes("--")) throw new Error("Use a single hyphen at a time in your username.");
  if (reservedUsernames.has(username)) throw new Error("That username is reserved. Please choose another.");
  return username;
}

function emptyStore(): Store { return { accounts: {}, sessions: {}, portfolios: {}, ownerUsername: null }; }

function migrateLegacy(value: LegacyStore): Store {
  if (!value.account) return emptyStore();
  const hintedName = value.account.username || (value.draft as { username?: string; name?: string } | undefined)?.username || (value.draft as { name?: string } | undefined)?.name || value.account.email.split("@")[0];
  const username = normalizeUsername(hintedName).replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24) || "portfolio-owner";
  const account: Account = { ...value.account, username };
  return { accounts: { [username]: account }, sessions: { [username]: value.sessions || [] }, portfolios: { [username]: { draft: value.draft, published: value.published } }, ownerUsername: username };
}

async function read(): Promise<Store> {
  try {
    const value = JSON.parse(await readFile(file, "utf8")) as Store | LegacyStore;
    if ("accounts" in value && value.accounts && typeof value.accounts === "object") return { ...emptyStore(), ...value };
    return migrateLegacy(value as LegacyStore);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return emptyStore();
  }
}

async function write(store: Store) {
  await mkdir(path.dirname(file), { recursive: true });
  const temporary = `${file}.${randomBytes(6).toString("hex")}.tmp`;
  await writeFile(temporary, JSON.stringify(store), { mode: 0o600 });
  await rename(temporary, file);
}

function serialized<T>(fn: () => Promise<T>): Promise<T> {
  const task = queue.then(fn, fn);
  queue = task.then(() => undefined, () => undefined);
  return task;
}

const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");
function checkPassword(password: string, account: Account) {
  const actual = scryptSync(password, account.salt, 64);
  const expected = Buffer.from(account.password, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function newToken() { return randomBytes(32).toString("base64url"); }

export async function register(usernameInput: string, emailInput: string, password: string) {
  const username = validateUsername(usernameInput);
  const email = emailInput.trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("Enter a valid email address.");
  if (password.length < 12) throw new Error("Use a password with at least 12 characters.");
  if (pool) {
    await ensureDatabase();
    const salt = randomBytes(16).toString("hex");
    const hash = scryptSync(password, salt, 64).toString("hex");
    const token = newToken();
    try {
      await withTransaction(async client => {
        await client.query("INSERT INTO portfolio_accounts(username,email,salt,password_hash) VALUES($1,$2,$3,$4)", [username, email, salt, hash]);
        await client.query("INSERT INTO portfolio_content(username) VALUES($1)", [username]);
        await client.query("INSERT INTO portfolio_sessions(token_hash,username) VALUES($1,$2)", [tokenHash(token), username]);
        await client.query("INSERT INTO portfolio_settings(setting,value) VALUES('owner_username',$1) ON CONFLICT(setting) DO NOTHING", [username]);
      });
    } catch (error) {
      if ((error as { code?: string }).code === "23505") {
        const exists = await pool.query("SELECT username,email FROM portfolio_accounts WHERE username=$1 OR email=$2", [username, email]);
        if (exists.rows.some(row => row.username === username)) throw new Error("That username is already taken.");
        if (exists.rows.length) throw new Error("An account already uses that email. Sign in instead.");
      }
      throw error;
    }
    return { token, email, username };
  }
  return serialized(async () => {
    const store = await read();
    if (store.accounts[username]) throw new Error("That username is already taken.");
    if (Object.values(store.accounts).some(account => account.email === email)) throw new Error("An account already uses that email. Sign in instead.");
    const salt = randomBytes(16).toString("hex");
    store.accounts[username] = { username, email, salt, password: scryptSync(password, salt, 64).toString("hex") };
    const token = newToken();
    store.sessions[username] = [tokenHash(token)];
    store.portfolios[username] = {};
    if (!store.ownerUsername) store.ownerUsername = username;
    await write(store);
    return { token, email, username };
  });
}

export async function login(identifierInput: string, password: string) {
  if (pool) {
    await ensureDatabase();
    const identifier = identifierInput.trim().toLowerCase();
    const result = await pool.query<{ username: string; email: string; salt: string; password_hash: string }>("SELECT username,email,salt,password_hash FROM portfolio_accounts WHERE username=$1 OR email=$1 LIMIT 1", [identifier]);
    const row = result.rows[0];
    if (!row || !checkPassword(password, { username: row.username, email: row.email, salt: row.salt, password: row.password_hash })) throw new Error("Username/email or password is incorrect.");
    const token = newToken();
    await pool.query("INSERT INTO portfolio_sessions(token_hash,username) VALUES($1,$2)", [tokenHash(token), row.username]);
    await pool.query("DELETE FROM portfolio_sessions WHERE username=$1 AND token_hash NOT IN (SELECT token_hash FROM portfolio_sessions WHERE username=$1 ORDER BY created_at DESC LIMIT 5)", [row.username]);
    return { token, email: row.email, username: row.username };
  }
  return serialized(async () => {
    const store = await read();
    const identifier = normalizeUsername(identifierInput);
    const account = store.accounts[identifier] || Object.values(store.accounts).find(item => item.email === identifier);
    if (!account || !checkPassword(password, account)) throw new Error("Username/email or password is incorrect.");
    const token = newToken();
    store.sessions[account.username] = [...(store.sessions[account.username] || []), tokenHash(token)].slice(-5);
    await write(store);
    return { token, email: account.email, username: account.username };
  });
}

export async function accountForToken(token?: string): Promise<SessionAccount | null> {
  if (!token) return null;
  if (pool) {
    await ensureDatabase();
    const result = await pool.query<SessionAccount>("SELECT a.username,a.email FROM portfolio_sessions s JOIN portfolio_accounts a USING(username) WHERE s.token_hash=$1 LIMIT 1", [tokenHash(token)]);
    return result.rows[0] || null;
  }
  const store = await read();
  const hash = tokenHash(token);
  for (const [username, tokens] of Object.entries(store.sessions)) {
    if (tokens.includes(hash)) {
      const account = store.accounts[username];
      return account ? { username: account.username, email: account.email } : null;
    }
  }
  return null;
}

export async function logout(token?: string) {
  if (!token) return;
  if (pool) { await ensureDatabase(); await pool.query("DELETE FROM portfolio_sessions WHERE token_hash=$1", [tokenHash(token)]); return; }
  await serialized(async () => {
    const store = await read();
    const hash = tokenHash(token);
    for (const [username, tokens] of Object.entries(store.sessions)) store.sessions[username] = tokens.filter(item => item !== hash);
    await write(store);
  });
}

export async function deleteAccount(token?: string) {
  if (!token) throw new Error("Sign in to delete this account.");
  const hash = tokenHash(token);
  if (pool) {
    await ensureDatabase();
    return withTransaction(async client => {
      const session = await client.query<{ username: string }>("SELECT username FROM portfolio_sessions WHERE token_hash=$1 FOR UPDATE", [hash]);
      const username = session.rows[0]?.username;
      if (!username) throw new Error("Your session has expired. Sign in again.");
      await client.query("DELETE FROM portfolio_accounts WHERE username=$1", [username]);
      const owner = await client.query<{ value: string }>("SELECT value FROM portfolio_settings WHERE setting='owner_username'");
      if (owner.rows[0]?.value === username) {
        const next = await client.query<{ username: string }>("SELECT username FROM portfolio_accounts ORDER BY username LIMIT 1");
        if (next.rows[0]) await client.query("UPDATE portfolio_settings SET value=$1 WHERE setting='owner_username'", [next.rows[0].username]);
        else await client.query("DELETE FROM portfolio_settings WHERE setting='owner_username'");
      }
      return username;
    });
  }
  return serialized(async () => {
    const store = await read();
    const username = Object.entries(store.sessions).find(([, tokens]) => tokens.includes(hash))?.[0];
    if (!username || !store.accounts[username]) throw new Error("Your session has expired. Sign in again.");
    delete store.accounts[username];
    delete store.sessions[username];
    delete store.portfolios[username];
    if (store.ownerUsername === username) store.ownerUsername = Object.keys(store.accounts).sort()[0] || null;
    await write(store);
    return username;
  });
}

export async function defaultUsername() {
  if (pool) { await ensureDatabase(); const result = await pool.query<{ value: string }>("SELECT value FROM portfolio_settings WHERE setting='owner_username'"); return result.rows[0]?.value || null; }
  return (await read()).ownerUsername;
}
export async function accountExists(usernameInput: string) {
  if (pool) { await ensureDatabase(); const result = await pool.query("SELECT 1 FROM portfolio_accounts WHERE username=$1", [normalizeUsername(usernameInput)]); return (result.rowCount ?? 0) > 0; }
  return Boolean((await read()).accounts[normalizeUsername(usernameInput)]);
}
export async function portfolio(usernameInput?: string, publishedOnly = false) {
  if (pool) {
    await ensureDatabase();
    const username = usernameInput ? normalizeUsername(usernameInput) : await defaultUsername();
    if (!username) return null;
    const result = await pool.query<{ username: string; draft: unknown; published: unknown }>("SELECT c.username,c.draft,c.published FROM portfolio_content c JOIN portfolio_accounts a USING(username) WHERE c.username=$1", [username]);
    const record = result.rows[0];
    if (!record) return null;
    return publishedOnly ? record.published ?? null : { draft: record.draft ?? null, published: Boolean(record.published), username };
  }
  const store = await read();
  const username = usernameInput ? normalizeUsername(usernameInput) : store.ownerUsername;
  if (!username || !store.accounts[username]) return null;
  const record = store.portfolios[username] || {};
  return publishedOnly ? record.published ?? null : { draft: record.draft ?? null, published: Boolean(record.published), username };
}

export async function savePortfolio(usernameInput: string, data: unknown, publish: boolean) {
  if (pool) {
    await ensureDatabase();
    const username = normalizeUsername(usernameInput);
    const result = await pool.query("INSERT INTO portfolio_content(username,draft,published) SELECT username,$2::jsonb,CASE WHEN $3 THEN $2::jsonb ELSE NULL END FROM portfolio_accounts WHERE username=$1 ON CONFLICT(username) DO UPDATE SET draft=EXCLUDED.draft,published=CASE WHEN $3 THEN EXCLUDED.draft ELSE portfolio_content.published END", [username, JSON.stringify(data), publish]);
    if (!result.rowCount) throw new Error("Account not found.");
    return;
  }
  return serialized(async () => {
    const store = await read();
    const username = normalizeUsername(usernameInput);
    if (!store.accounts[username]) throw new Error("Account not found.");
    const record = store.portfolios[username] || {};
    record.draft = data;
    if (publish) record.published = data;
    store.portfolios[username] = record;
    await write(store);
  });
}

export async function savePortfolioMedia(usernameInput: string, contentType: string, bytes: Buffer) {
  const username = normalizeUsername(usernameInput);
  const id = randomBytes(18).toString("hex");
  if (pool) {
    await ensureDatabase();
    await pool.query("INSERT INTO portfolio_media(id,username,content_type,bytes) SELECT $1,username,$3,$4 FROM portfolio_accounts WHERE username=$2", [id, username, contentType, bytes]);
    return id;
  }
  const store = await read();
  if (!store.accounts[username]) throw new Error("Account not found.");
  const mediaDirectory = path.join(dataDirectory, "media");
  await mkdir(mediaDirectory, { recursive: true });
  await writeFile(path.join(mediaDirectory, `${id}.bin`), bytes, { mode: 0o600 });
  await writeFile(path.join(mediaDirectory, `${id}.json`), JSON.stringify({ username, contentType }), { mode: 0o600 });
  return id;
}

export async function listPortfolioMedia(usernameInput: string) {
  const username = normalizeUsername(usernameInput);
  if (!pool) return [];
  await ensureDatabase();
  const result = await pool.query<{ id: string; content_type: string; size: string; created_at: Date }>(
    "SELECT id,content_type,octet_length(bytes)::text AS size,created_at FROM portfolio_media WHERE username=$1 ORDER BY created_at DESC LIMIT 500", [username],
  );
  return result.rows.map(row => ({
    id: row.id, title: `Artwork ${row.id.slice(0, 8)}`, size: Number(row.size), date: row.created_at.toISOString(),
    kind: "image" as const, url: `/api/media?username=${encodeURIComponent(username)}&id=${row.id}`,
  }));
}

export async function getPortfolioMedia(usernameInput: string, id: string) {
  const username = normalizeUsername(usernameInput);
  if (!/^[a-f0-9]{36}$/.test(id)) return null;
  if (pool) {
    await ensureDatabase();
    const result = await pool.query<{ content_type: string; bytes: Buffer }>("SELECT content_type,bytes FROM portfolio_media WHERE id=$1 AND username=$2", [id, username]);
    const record = result.rows[0];
    return record ? { contentType: record.content_type, bytes: record.bytes } : null;
  }
  try {
    const mediaDirectory = path.join(dataDirectory, "media");
    const metadata = JSON.parse(await readFile(path.join(mediaDirectory, `${id}.json`), "utf8")) as { username?: string; contentType?: string };
    if (metadata.username !== username || !metadata.contentType) return null;
    return { contentType: metadata.contentType, bytes: await readFile(path.join(mediaDirectory, `${id}.bin`)) };
  } catch { return null; }
}

export async function setAccountUsername(oldUsername: string, newUsernameInput: string) {
  if (pool) {
    await ensureDatabase();
    const old = normalizeUsername(oldUsername);
    const username = validateUsername(newUsernameInput);
    try {
      await withTransaction(async client => {
        const result = await client.query("UPDATE portfolio_accounts SET username=$2 WHERE username=$1", [old, username]);
        if (!result.rowCount) throw new Error("Account not found.");
        await client.query("UPDATE portfolio_settings SET value=$2 WHERE setting='owner_username' AND value=$1", [old, username]);
      });
    } catch (error) {
      if ((error as { code?: string }).code === "23505") throw new Error("That username is already taken.");
      throw error;
    }
    return username;
  }
  return serialized(async () => {
    const store = await read();
    const old = normalizeUsername(oldUsername);
    const username = validateUsername(newUsernameInput);
    if (!store.accounts[old]) throw new Error("Account not found.");
    if (old !== username && store.accounts[username]) throw new Error("That username is already taken.");
    const account = store.accounts[old];
    delete store.accounts[old];
    account.username = username;
    store.accounts[username] = account;
    store.sessions[username] = store.sessions[old] || [];
    delete store.sessions[old];
    store.portfolios[username] = store.portfolios[old] || {};
    delete store.portfolios[old];
    if (store.ownerUsername === old) store.ownerUsername = username;
    await write(store);
    return username;
  });
}

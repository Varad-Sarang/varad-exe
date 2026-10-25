import "server-only";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

type Account = { email: string; salt: string; password: string };
type Store = { account?: Account; sessions: string[]; draft?: unknown; published?: unknown };
const file = path.join(process.cwd(), ".data", "portfolio.json");
let queue: Promise<unknown> = Promise.resolve();

async function read(): Promise<Store> {
  try { return JSON.parse(await readFile(file, "utf8")) as Store; }
  catch { return { sessions: [] }; }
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
export async function register(emailInput: string, password: string) {
  return serialized(async () => {
    const store = await read();
    if (store.account) throw new Error("An account already exists on this site. Sign in instead.");
    const email = emailInput.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("Enter a valid email address.");
    if (password.length < 12) throw new Error("Use a password with at least 12 characters.");
    const salt = randomBytes(16).toString("hex");
    store.account = { email, salt, password: scryptSync(password, salt, 64).toString("hex") };
    const token = randomBytes(32).toString("base64url");
    store.sessions = [tokenHash(token)];
    await write(store);
    return { token, email };
  });
}
export async function login(emailInput: string, password: string) {
  return serialized(async () => {
    const store = await read();
    const account = store.account;
    if (!account || account.email !== emailInput.trim().toLowerCase() || !checkPassword(password, account)) throw new Error("Email or password is incorrect.");
    const token = randomBytes(32).toString("base64url");
    store.sessions = [...store.sessions, tokenHash(token)].slice(-5);
    await write(store);
    return { token, email: account.email };
  });
}
export async function accountForToken(token?: string) {
  if (!token) return null;
  const store = await read();
  return store.sessions.includes(tokenHash(token)) ? store.account?.email ?? null : null;
}
export async function logout(token?: string) {
  if (!token) return;
  await serialized(async () => { const store = await read(); store.sessions = store.sessions.filter(item => item !== tokenHash(token)); await write(store); });
}
export async function portfolio(publishedOnly = false) {
  const store = await read();
  return publishedOnly ? store.published ?? null : { draft: store.draft ?? null, published: Boolean(store.published) };
}
export async function savePortfolio(data: unknown, publish: boolean) {
  return serialized(async () => {
    const store = await read();
    store.draft = data;
    if (publish) store.published = data;
    await write(store);
  });
}

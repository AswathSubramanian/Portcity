/**
 * Row Level Security tests. Runs the real migration in PGlite (Postgres in WASM) inside a
 * Supabase-like setup: an auth schema, anon/authenticated roles, auth.uid() from the JWT
 * claims, and Supabase's default grants (so the migration's revokes are really tested).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const ALICE = '11111111-1111-4111-8111-111111111111';
const BOB = '22222222-2222-4222-8222-222222222222';

const SUPABASE_SHIM = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}'::jsonb);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(coalesce(current_setting('request.jwt.claim.sub', true),
                           (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')), '')::uuid
  $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;

  -- Supabase Storage, reduced to what our policies use.
  create schema storage;
  create table storage.buckets (id text primary key, name text not null, public boolean default false,
    file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets (id),
    name text not null, owner uuid default auth.uid(), unique (bucket_id, name));
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language plpgsql immutable as $$
    declare _parts text[];
    begin
      select string_to_array(name, '/') into _parts;
      return _parts[1:array_length(_parts, 1) - 1];
    end $$;
  grant usage on schema storage to anon, authenticated;
  grant all on storage.objects to anon, authenticated;
  grant select on storage.buckets to anon, authenticated;
`;

let db: PGlite;

/** Run SQL as a signed-in user (uid), as anon (null), or as the superuser ('admin'). */
async function as<T = Record<string, unknown>>(who: string | null | 'admin', sql: string, params: unknown[] = []) {
  if (who === 'admin') return (await db.query<T>(sql, params)).rows;
  await db.exec(who
    ? `set role authenticated; select set_config('request.jwt.claims', '{"sub":"${who}","role":"authenticated"}', false);`
    : `set role anon; select set_config('request.jwt.claims', '', false);`);
  try { return (await db.query<T>(sql, params)).rows; }
  finally { await db.exec(`reset role; select set_config('request.jwt.claims', '', false);`); }
}
const fails = async (p: Promise<unknown>) => { let err: unknown = null; try { await p; } catch (e) { err = e; } return err as { message: string } | null; };

const cfg = (name: string) => JSON.stringify({ version: 1, cityName: name });

beforeAll(async () => {
  db = new PGlite();
  await db.exec(SUPABASE_SHIM);
  const dir = path.resolve(__dirname, '../supabase/migrations');
  for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) await db.exec(readFileSync(path.join(dir, f), 'utf8'));
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'alice@example.com', '{"full_name":"Alice"}'), ($2, 'bob@example.com', '{}')`, [ALICE, BOB]);
  await as(ALICE, `update profiles set handle = 'alice' where id = $1`, [ALICE]);
  await as(ALICE, `insert into cities (owner_id, config) values ($1, $2)`, [ALICE, cfg('Alice town draft')]);
  await as(BOB, `insert into cities (owner_id, config) values ($1, $2)`, [BOB, cfg('Bob town')]);
}, 30_000); // starting Postgres in WASM can be slow on a busy machine

describe('profiles', () => {
  it('creates a profile for each new user', async () => {
    const rows = await as('admin', `select id, display_name from profiles order by display_name`);
    expect(rows).toEqual([{ id: BOB, display_name: '' }, { id: ALICE, display_name: 'Alice' }]);
  });

  it("doesn't let one user edit another user's profile", async () => {
    const rows = await as(BOB, `update profiles set display_name = 'hacked' where id = $1 returning id`, [ALICE]);
    expect(rows).toHaveLength(0);
    expect((await as('admin', `select display_name from profiles where id = $1`, [ALICE]))[0]).toEqual({ display_name: 'Alice' });
  });

  it("doesn't let anyone signed out edit profiles", async () => {
    expect(await fails(as(null, `update profiles set display_name = 'x'`))).toBeTruthy();
  });

  it('rejects reserved, malformed and duplicate handles', async () => {
    for (const h of ['app', 'demo', 'Alice', 'a', '-bob', 'bob-', 'bob_1', 'x'.repeat(31)]) {
      expect(await fails(as(BOB, `update profiles set handle = $1 where id = $2`, [h, BOB])), h).toBeTruthy();
    }
    expect(await fails(as(BOB, `update profiles set handle = 'alice' where id = $1`, [BOB]))).toBeTruthy();
    expect(await fails(as(BOB, `update profiles set handle = 'bob' where id = $1`, [BOB]))).toBeNull();
  });

  it("doesn't let a user change their profile id", async () => {
    expect(await fails(as(BOB, `update profiles set id = $1 where id = $2`, [ALICE, BOB]))).toBeTruthy();
  });
});

describe('cities: one user cannot read or edit another user\'s city', () => {
  it('each owner sees only their own city', async () => {
    expect(await as(ALICE, `select owner_id from cities`)).toEqual([{ owner_id: ALICE }]);
    expect(await as(BOB, `select owner_id from cities`)).toEqual([{ owner_id: BOB }]);
  });

  it("can't update another user's city", async () => {
    const rows = await as(BOB, `update cities set config = $1 where owner_id = $2 returning id`, [cfg('pwned'), ALICE]);
    expect(rows).toHaveLength(0);
    const [c] = await as<{ config: { cityName: string } }>('admin', `select config from cities where owner_id = $1`, [ALICE]);
    expect(c.config.cityName).toBe('Alice town draft');
  });

  it("can't delete another user's city", async () => {
    expect(await as(BOB, `delete from cities where owner_id = $1 returning id`, [ALICE])).toHaveLength(0);
    expect(await as('admin', `select 1 from cities where owner_id = $1`, [ALICE])).toHaveLength(1);
  });

  it("can't create a city owned by someone else", async () => {
    expect(await fails(as(BOB, `insert into cities (owner_id, config) values ($1, '{}')`, [ALICE]))).toBeTruthy();
  });

  it("can't hand their city over to another owner", async () => {
    expect(await fails(as(BOB, `update cities set owner_id = $1 where owner_id = $2`, [ALICE, BOB]))).toBeTruthy();
  });

  it('allows only one city per user', async () => {
    expect(await fails(as(BOB, `insert into cities (owner_id, config) values ($1, '{}')`, [BOB]))).toBeTruthy();
  });

  it("can't write the published copy or status directly", async () => {
    expect(await fails(as(BOB, `update cities set published_config = '{}' where owner_id = $1`, [BOB]))).toBeTruthy();
    expect(await fails(as(BOB, `update cities set status = 'published' where owner_id = $1`, [BOB]))).toBeTruthy();
  });

  it('signed-out visitors cannot read the cities table at all', async () => {
    expect(await fails(as(null, `select * from cities`))).toBeTruthy();
    expect(await fails(as(null, `update cities set config = '{}'`))).toBeTruthy();
  });

  it('rejects configs that are not objects', async () => {
    expect(await fails(as(BOB, `update cities set config = '[]' where owner_id = $1`, [BOB]))).toBeTruthy();
  });
});

describe('publishing', () => {
  const pub = (who: string | null, handle: string) => as<{ c: { cityName: string } | null }>(who, `select get_published_city($1) as c`, [handle]);

  it('keeps drafts private until published', async () => {
    expect((await pub(null, 'alice'))[0].c).toBeNull();
    expect((await pub(BOB, 'alice'))[0].c).toBeNull();
  });

  it('publishes the saved draft and serves it by handle', async () => {
    await as(ALICE, `select publish_city()`);
    expect((await pub(null, 'alice'))[0].c?.cityName).toBe('Alice town draft');
    expect((await pub(null, 'ALICE'))[0].c?.cityName).toBe('Alice town draft');
  });

  it('later edits stay private until the next publish', async () => {
    await as(ALICE, `update cities set config = $1 where owner_id = $2`, [cfg('Alice town v2'), ALICE]);
    expect((await pub(null, 'alice'))[0].c?.cityName).toBe('Alice town draft');
    await as(ALICE, `select publish_city()`);
    expect((await pub(null, 'alice'))[0].c?.cityName).toBe('Alice town v2');
  });

  it('publish_city only ever publishes the caller\'s own city', async () => {
    await as(BOB, `update profiles set handle = 'bobby' where id = $1`, [BOB]);
    await as(BOB, `select publish_city()`);
    expect((await pub(null, 'bobby'))[0].c?.cityName).toBe('Bob town');
    expect((await pub(null, 'alice'))[0].c?.cityName).toBe('Alice town v2');
  });

  it('signed-out visitors cannot publish or unpublish', async () => {
    expect(await fails(as(null, `select publish_city()`))).toBeTruthy();
    expect(await fails(as(null, `select unpublish_city()`))).toBeTruthy();
  });

  it('needs a handle before publishing', async () => {
    const CAROL = '33333333-3333-4333-8333-333333333333';
    await as('admin', `insert into auth.users (id) values ($1)`, [CAROL]);
    await as(CAROL, `insert into cities (owner_id, config) values ($1, '{}')`, [CAROL]);
    expect((await fails(as(CAROL, `select publish_city()`)))?.message).toMatch(/handle/);
  });

  it('unpublishing takes the public copy down', async () => {
    await as(BOB, `select unpublish_city()`);
    expect((await pub(null, 'bobby'))[0].c).toBeNull();
    expect((await pub(null, 'alice'))[0].c?.cityName).toBe('Alice town v2');
  });

  it('nobody can call the signup trigger function directly', async () => {
    expect(await fails(as(BOB, `select handle_new_user()`))).toBeTruthy();
  });
});

describe('theatre photos (storage)', () => {
  const put = (who: string | null, name: string) => as(who, `insert into storage.objects (bucket_id, name) values ('city-media', $1)`, [name]);

  it('creates a public bucket for photos only, with a size limit', async () => {
    const [b] = await as<{ public: boolean; file_size_limit: number; allowed_mime_types: string[] }>('admin', `select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'city-media'`);
    expect(b.public).toBe(true);
    expect(Number(b.file_size_limit)).toBe(5 * 1024 * 1024);
    expect(b.allowed_mime_types).toEqual(['image/jpeg', 'image/png', 'image/webp']);
  });

  it('lets a user upload into their own folder only', async () => {
    expect(await fails(put(ALICE, `${ALICE}/beach.jpg`))).toBeNull();
    expect(await fails(put(BOB, `${ALICE}/sneaky.jpg`))).toBeTruthy();
    expect(await fails(put(BOB, `sneaky.jpg`))).toBeTruthy();
    expect(await fails(put(null, `${ALICE}/anon.jpg`))).toBeTruthy();
  });

  it("doesn't let one user list, replace or delete another user's photos", async () => {
    expect(await as(BOB, `select name from storage.objects`)).toHaveLength(0);
    expect(await as(BOB, `update storage.objects set name = $1 where name = $2 returning id`, [`${BOB}/stolen.jpg`, `${ALICE}/beach.jpg`])).toHaveLength(0);
    expect(await as(BOB, `delete from storage.objects where name = $1 returning id`, [`${ALICE}/beach.jpg`])).toHaveLength(0);
    expect(await as(ALICE, `select name from storage.objects`)).toEqual([{ name: `${ALICE}/beach.jpg` }]);
  });

  it("can't move a photo into someone else's folder", async () => {
    expect(await fails(as(ALICE, `update storage.objects set name = $1 where name = $2`, [`${BOB}/gift.jpg`, `${ALICE}/beach.jpg`]))).toBeTruthy();
  });

  it('lets the owner delete their photo', async () => {
    expect(await as(ALICE, `delete from storage.objects where name = $1 returning id`, [`${ALICE}/beach.jpg`])).toHaveLength(1);
  });
});

describe('résumé import log', () => {
  it('users log and see only their own imports', async () => {
    await as(ALICE, `insert into resume_imports (user_id) values ($1)`, [ALICE]);
    await as(BOB, `insert into resume_imports (user_id) values ($1)`, [BOB]);
    expect(await as(ALICE, `select user_id from resume_imports`)).toEqual([{ user_id: ALICE }]);
  });

  it("can't log an import as someone else, or erase the log", async () => {
    expect(await fails(as(BOB, `insert into resume_imports (user_id) values ($1)`, [ALICE]))).toBeTruthy();
    expect(await fails(as(ALICE, `delete from resume_imports`))).toBeTruthy();
    expect(await fails(as(null, `select * from resume_imports`))).toBeTruthy();
  });
});

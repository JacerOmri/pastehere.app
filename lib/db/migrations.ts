// Schema migrations, applied in order at server start (lib/db/migrate.ts).
// Embedded as strings rather than .sql files so they ship inside the server
// bundle with no file-tracing to get wrong.
//
// Append new entries; never edit one that has shipped.

export interface Migration {
  id: string;
  sql: string;
}

export const MIGRATIONS: Migration[] = [
  {
    id: "0001_init",
    sql: `
      create table rooms (
        id            uuid primary key default gen_random_uuid(),
        created_at    timestamptz not null default now(),
        -- Roll the oldest messages off once the room passes 80% of its quota.
        auto_cleanup  boolean not null default false
      );

      -- One row per paired device. auth_token is the bearer credential the
      -- device presents on every room request.
      create table room_devices (
        room_id             uuid not null references rooms(id) on delete cascade,
        device_id           uuid not null,
        device_type         text not null default 'browser',
        -- Wrapped-key columns: only filled for the device that created the
        -- room; devices added by pairing receive the key in the CPace box.
        public_key          bytea,
        ephemeral_pubkey    bytea,
        wrap_iv             bytea,
        wrapped_room_key    bytea,
        added_at            timestamptz not null default now(),
        added_by_device_id  uuid,
        auth_token          bytea not null,
        primary key (room_id, device_id)
      );

      -- Ciphertext only. Text lives inline; a file is a row pointing at an
      -- encrypted blob in object storage.
      create table messages (
        id                uuid primary key default gen_random_uuid(),
        room_id           uuid not null references rooms(id) on delete cascade,
        kind              text not null check (kind in ('text', 'file')),
        iv                bytea not null,
        ciphertext        bytea,
        blob_ref          text,
        blob_size         bigint,
        filename_iv       bytea,
        filename_ct       bytea,
        sender_device_id  uuid,
        created_at        timestamptz not null default now(),
        constraint messages_payload_xor check (
          (kind = 'text'
            and ciphertext is not null
            and blob_ref is null
            and blob_size is null
            and filename_iv is null
            and filename_ct is null)
          or
          (kind = 'file'
            and blob_ref is not null
            and blob_size is not null
            and ciphertext is null
            and filename_iv is not null
            and filename_ct is not null)
        )
      );
      create index messages_room_created_idx on messages (room_id, created_at desc);

      -- Short-lived CPace pairing handshakes. locator is the public first part
      -- of the pairing code; the secret part never reaches the server.
      create table pair_sessions (
        locator              text primary key
          constraint pair_sessions_locator_format check (locator ~ '^[0-9]{3}$'),
        room_id              uuid not null references rooms(id) on delete cascade,
        initiator_device_id  uuid not null,
        claimed_device_id    uuid,
        sid                  bytea,
        msg_a                bytea,
        msg_b                bytea,
        confirmation_b       bytea,
        box                  bytea,
        box_iv               bytea,
        confirmation_a       bytea,
        expires_at           timestamptz not null
      );
      create index pair_sessions_expiry_idx on pair_sessions (expires_at);

      -- Blobs whose message row is gone but whose object may still be in
      -- storage. Filled by the trigger below, drained by the app after it
      -- deletes the objects.
      create table pending_blob_deletions (
        id          bigint generated always as identity primary key,
        blob_ref    text not null,
        room_id     uuid not null references rooms(id) on delete cascade,
        created_at  timestamptz not null default now()
      );
      create index pending_blob_deletions_created_idx
        on pending_blob_deletions (created_at);

      -- Skips rows removed by a room delete: the room is already gone by then
      -- (the insert would violate its FK) and the destroy handler removes the
      -- blobs itself.
      create function enqueue_blob_deletion() returns trigger
      language plpgsql as $$
      begin
        if old.kind = 'file'
           and old.blob_ref is not null
           and exists (select 1 from rooms where id = old.room_id) then
          insert into pending_blob_deletions (blob_ref, room_id)
          values (old.blob_ref, old.room_id);
        end if;
        return old;
      end;
      $$;

      create trigger messages_enqueue_blob_deletion
        before delete on messages
        for each row execute function enqueue_blob_deletion();

      -- Bytes a room counts against its quota: inline ciphertext plus blobs.
      create function room_storage_used(p_room_id uuid) returns bigint
      language sql stable as $$
        select (coalesce(sum(octet_length(ciphertext)), 0)
              + coalesce(sum(blob_size), 0))::bigint
        from messages
        where room_id = p_room_id;
      $$;

      -- Delete a room's oldest messages until it uses at most p_target_bytes.
      -- Returns what was removed so the app can delete blobs and notify devices.
      create function room_evict_to_fit(p_room_id uuid, p_target_bytes bigint)
      returns table (id uuid, blob_ref text)
      language plpgsql as $$
      declare
        v_used bigint;
        r record;
      begin
        select coalesce(sum(coalesce(octet_length(ciphertext), 0)
                          + coalesce(blob_size, 0)), 0)
          into v_used
          from messages
          where room_id = p_room_id;

        if v_used <= p_target_bytes then
          return;
        end if;

        for r in
          select m.id as mid,
                 m.blob_ref as mref,
                 (coalesce(octet_length(m.ciphertext), 0)
                + coalesce(m.blob_size, 0)) as sz
            from messages m
            where m.room_id = p_room_id
            order by m.created_at asc
        loop
          delete from messages where messages.id = r.mid;
          id := r.mid;
          blob_ref := r.mref;
          return next;
          v_used := v_used - r.sz;
          exit when v_used <= p_target_bytes;
        end loop;
      end;
      $$;
    `,
  },
];

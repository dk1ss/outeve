-- outeve database schema (Supabase / PostgreSQL)
-- Reconstructed from the migrations run during development.

-- Events ---------------------------------------------------------------
create table events (
  id uuid default gen_random_uuid() primary key,
  promoter_id uuid references auth.users(id),
  title text not null,
  description text,
  date timestamptz not null,           -- legacy; per-date data lives in event_dates
  venue_name text,
  location text,
  music_genre text,
  min_age int default 18,
  dresscode boolean default false,
  cover_image_url text,
  featured boolean default false,
  saved_count int default 0,
  status text default 'live',          -- 'live' | 'ended'
  created_at timestamptz default now()
);

-- One event can have several dates (e.g. a weekly party)
create table event_dates (
  id uuid default gen_random_uuid() primary key,
  event_id uuid references events(id) on delete cascade,
  date timestamptz not null,
  venue_name text,
  location text,
  status text default 'live',
  created_at timestamptz default now()
);

create table event_media (
  id uuid default gen_random_uuid() primary key,
  event_id uuid references events(id) on delete cascade,
  type text not null check (type in ('image', 'video')),
  url text not null,
  position int default 0,
  created_at timestamptz default now()
);

-- Tickets & pricing ----------------------------------------------------
create table ticket_types (
  id uuid default gen_random_uuid() primary key,
  event_id uuid references events(id) on delete cascade,
  event_date_id uuid references event_dates(id),
  name text not null,
  price numeric not null,
  total_quantity int not null,
  sold_quantity int default 0,
  max_per_order int default 10,
  hidden boolean default false,        -- only shown after an access promo code
  created_at timestamptz default now()
);

create table promo_codes (
  id uuid default gen_random_uuid() primary key,
  event_id uuid references events(id) on delete cascade,
  code text not null,
  type text not null check (type in ('discount', 'access', 'both')),
  discount_percent int default 0,
  max_uses int default 100,
  used_count int default 0,
  active boolean default true,
  created_at timestamptz default now()
);

-- User data ------------------------------------------------------------
create table saved_events (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade,
  event_id uuid references events(id) on delete cascade,
  created_at timestamptz default now(),
  unique (user_id, event_id)
);

create table orders (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id),
  event_id uuid references events(id),
  ticket_type_id uuid references ticket_types(id),
  quantity int default 1,
  promo_code text,
  stripe_session_id text,
  status text default 'pending',       -- 'pending' | 'paid'
  total_amount numeric not null,
  created_at timestamptz default now()
);

-- One row per admitted person, each with its own QR token
create table tickets (
  id uuid default gen_random_uuid() primary key,
  order_id uuid references orders(id),
  user_id uuid references auth.users(id),
  event_id uuid references events(id),
  ticket_type_id uuid references ticket_types(id),
  qr_code_token text unique default gen_random_uuid()::text,
  used boolean default false,
  created_at timestamptz default now()
);

-- Row Level Security ---------------------------------------------------
alter table events        enable row level security;
alter table event_dates   enable row level security;
alter table event_media   enable row level security;
alter table ticket_types  enable row level security;
alter table promo_codes   enable row level security;
alter table saved_events  enable row level security;
alter table orders        enable row level security;
alter table tickets       enable row level security;

create policy "Events are public"        on events       for select using (true);
create policy "Promoters insert events"  on events       for insert with check (auth.uid() = promoter_id);
create policy "Promoters update events"  on events       for update using (auth.uid() = promoter_id);
create policy "Event dates are public"   on event_dates  for select using (true);
create policy "Event media is public"    on event_media  for select using (true);
create policy "Ticket types are public"  on ticket_types for select using (true);
create policy "Promo codes are readable" on promo_codes  for select using (true);

create policy "Own saved events"   on saved_events for all    using (auth.uid() = user_id);
create policy "Read own orders"    on orders       for select using (auth.uid() = user_id);
create policy "Create own orders"  on orders       for insert with check (auth.uid() = user_id);
create policy "Update own orders"  on orders       for update using (auth.uid() = user_id);
create policy "Read own tickets"   on tickets      for select using (auth.uid() = user_id);
create policy "Create own tickets" on tickets      for insert with check (auth.uid() = user_id);

-- Housekeeping: mark past dates/events as ended -------------------------
create or replace function update_ended_events() returns void as $$
  update event_dates set status = 'ended'
  where status = 'live' and date < now() - interval '4 hours';

  update events set status = 'ended'
  where status = 'live' and id in (
    select event_id from event_dates
    group by event_id
    having count(*) filter (where status != 'ended') = 0
  );
$$ language sql;

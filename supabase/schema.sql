-- Run this in Supabase SQL Editor.
-- Products are stored in XAF as the source currency. The storefront converts for display.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'customer' check (role in ('customer','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  brand text,
  category text not null,
  description text,
  image_url text,
  price_xaf numeric(14,2) not null check (price_xaf >= 0),
  compare_at_xaf numeric(14,2),
  stock integer not null default 0 check (stock >= 0),
  rating numeric(2,1) default 0 check (rating >= 0 and rating <= 5),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references auth.users(id),
  customer_email text not null,
  customer_phone text not null,
  payment_method text not null check (payment_method in ('MTN MoMo','Orange Money','Bank transfer','Eversend')),
  currency text not null,
  subtotal_xaf numeric(14,2) not null check (subtotal_xaf >= 0),
  status text not null default 'pending' check (status in ('pending','confirmed','paid','processing','completed','cancelled')),
  items jsonb not null,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile" on public.profiles
for select to authenticated using (id = auth.uid() or public.is_admin());

drop policy if exists "Admins manage profiles" on public.profiles;
create policy "Admins manage profiles" on public.profiles
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public can view active products" on public.products;
create policy "Public can view active products" on public.products
for select to anon, authenticated using (is_active = true or public.is_admin());

drop policy if exists "Admins manage products" on public.products;
create policy "Admins manage products" on public.products
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Customers can create own orders" on public.orders;
create policy "Customers can create own orders" on public.orders
for insert to anon, authenticated with check (
  customer_id is null or customer_id = auth.uid()
);

drop policy if exists "Customers read own orders" on public.orders;
create policy "Customers read own orders" on public.orders
for select to authenticated using (customer_id = auth.uid() or public.is_admin());

drop policy if exists "Admins update orders" on public.orders;
create policy "Admins update orders" on public.orders
for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Create a profile automatically when a customer signs up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- IMPORTANT: To appoint each of the five admins, first create their accounts,
-- then run this statement for each verified account UUID in Supabase SQL Editor:
-- update public.profiles set role = 'admin' where id = 'AUTH_USER_UUID';
-- Never allow visitors to self-assign the admin role.

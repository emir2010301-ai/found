-- FOUND: схема базы данных. Выполнить один раз в Supabase → SQL Editor.

create type item_type   as enum ('lost','found');
create type item_status as enum ('pending','active','returning','returned','closed','rejected');
create type claim_status as enum ('pending','approved','rejected');

-- Пароли хранит только Supabase Auth; здесь лишь профиль.
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 80),
  role text not null default 'user' check (role in ('user','admin')),
  is_blocked boolean not null default false,
  created_at timestamptz not null default now()
);

create table categories (
  id bigint generated always as identity primary key,
  name text not null unique check (char_length(trim(name)) between 2 and 50),
  icon text not null default '📦',
  hide_photo boolean not null default false,  -- фото видят только автор и админ
  sort int not null default 100
);
insert into categories (name, icon, hide_photo, sort) values
 ('Электроника','💻',false,1), ('Документы','🪪',true,2), ('Одежда','🧥',false,3),
 ('Сумки и рюкзаки','🎒',false,4), ('Ключи','🔑',false,5), ('Аксессуары','⌚',false,6),
 ('Учебные принадлежности','📚',false,7), ('Другое','📦',false,100);

create sequence item_code_seq;
create table items (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  owner_id uuid not null references profiles on delete cascade,
  type item_type not null,
  title text not null check (char_length(trim(title)) between 3 and 100),
  category_id bigint not null references categories,
  description text not null check (char_length(trim(description)) between 10 and 1500),
  event_date date not null check (event_date >= date '2020-01-01'),
  location text not null check (char_length(trim(location)) between 2 and 120),
  photo_path text,
  status item_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on items (type, status, created_at desc);
create index on items (owner_id);

-- Контакты и скрытые приметы: только автор и администратор.
create table item_private (
  item_id uuid primary key references items on delete cascade,
  contact text not null check (char_length(trim(contact)) between 5 and 120),
  secret_details text check (char_length(secret_details) <= 1000)
);

create table claims (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references items on delete cascade,
  claimant_id uuid not null default auth.uid() references profiles on delete cascade,
  reason text not null check (char_length(trim(reason)) between 20 and 1500),
  extra text check (char_length(extra) <= 1000),
  contact text not null check (char_length(trim(contact)) between 5 and 120),
  status claim_status not null default 'pending',
  admin_note text check (char_length(admin_note) <= 500),
  created_at timestamptz not null default now()
);
create unique index one_pending_claim on claims (item_id, claimant_id) where status = 'pending';

create table notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references profiles on delete cascade,
  message text not null,
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table favorites (
  user_id uuid not null default auth.uid() references profiles on delete cascade,
  item_id uuid not null references items on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

create table search_history (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references profiles on delete cascade,
  query text not null check (char_length(query) between 1 and 100),
  created_at timestamptz not null default now()
);

create table contact_messages (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references profiles on delete cascade,
  message text not null check (char_length(trim(message)) between 10 and 1500),
  created_at timestamptz not null default now()
);

-- ---------- функции ----------
create function is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and role = 'admin' and not is_blocked) $$;

create function is_active_user() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and not is_blocked) $$;

create function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare n text := trim(coalesce(new.raw_user_meta_data->>'full_name',''));
begin
  if char_length(n) < 2 then n := 'Пользователь'; end if;
  insert into profiles (id, full_name) values (new.id, left(n, 80));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- Маскирует e-mail и длинные номера (телефоны, документы) в публичном тексте.
create function mask_private(t text) returns text language sql immutable as $$
  select regexp_replace(
           regexp_replace(t, '[[:alnum:]._%+-]+@[[:alnum:].-]+\.[a-zA-Z]{2,}', '[скрыто]', 'g'),
           '\+?\d([ ()-]*\d){4,}', '[номер скрыт]', 'g')
$$;

create function guard_item() returns trigger language plpgsql security definer set search_path = public as $$
declare content_changed boolean;
begin
  new.title := mask_private(new.title);
  new.description := mask_private(new.description);
  new.location := mask_private(new.location);
  new.updated_at := now();
  if new.event_date > current_date + 1 then raise exception 'Дата не может быть в будущем'; end if;

  if tg_op = 'INSERT' then
    new.code := (case when new.type = 'found' then 'FND-' else 'LST-' end) || lpad(nextval('item_code_seq')::text, 5, '0');
    if auth.uid() is not null and not is_admin() then new.status := 'pending'; end if;
  else
    new.code := old.code; new.owner_id := old.owner_id; new.type := old.type; new.created_at := old.created_at;
  end if;

  -- нельзя сослаться на чужой файл
  if new.photo_path is not null and (tg_op = 'INSERT' or new.photo_path is distinct from old.photo_path)
     and new.photo_path not like auth.uid()::text || '/%' then
    raise exception 'Недопустимый путь к фотографии';
  end if;

  if tg_op = 'UPDATE' and auth.uid() is not null and not is_admin() then
    content_changed := (new.title, new.description, new.category_id, new.event_date, new.location, new.photo_path)
       is distinct from (old.title, old.description, old.category_id, old.event_date, old.location, old.photo_path);
    if old.status in ('returning','returned') and (content_changed or new.status <> old.status) then
      raise exception 'Объявление в процессе возврата изменяет только администратор';
    end if;
    if new.status <> old.status and not (
         new.status = 'closed'
         or (new.status = 'pending' and old.status in ('closed','rejected'))
         or (new.status = 'returned' and old.type = 'lost' and old.status = 'active')) then
      raise exception 'Такое изменение статуса доступно только администратору';
    end if;
    if content_changed then
      if new.status = 'returned' then raise exception 'Нельзя одновременно менять текст и статус'; end if;
      if new.status <> 'closed' then new.status := 'pending'; end if;
    end if;
  end if;
  return new;
end $$;
create trigger items_guard before insert or update on items for each row execute function guard_item();


create function status_ru(s item_status) returns text language sql immutable as $$
  select case s when 'pending' then 'На проверке' when 'active' then 'Активно' when 'returning' then 'В процессе возврата'
    when 'returned' then 'Возвращено владельцу' when 'closed' then 'Закрыто' else 'Отклонено' end
$$;

create function notify_item() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.status <> old.status then
    insert into notifications (user_id, message, link)
    values (new.owner_id, format('«%s» (%s): статус «%s»', new.title, new.code, status_ru(new.status)), '/items/' || new.id);
  end if;
  if new.status = 'pending' and (tg_op = 'INSERT' or old.status <> 'pending') then
    insert into notifications (user_id, message, link)
    select id, format('Новое объявление на проверку: %s', new.code), '/admin' from profiles where role = 'admin';
  end if;
  return null;
end $$;
create trigger items_notify after insert or update on items for each row execute function notify_item();

create function guard_claim() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.claimant_id := auth.uid(); new.status := 'pending'; new.admin_note := null; new.created_at := now();
  if not exists (select 1 from items where id = new.item_id and status = 'active' and owner_id <> auth.uid()) then
    raise exception 'Заявку на это объявление подать нельзя';
  end if;
  return new;
end $$;
create trigger claims_guard before insert on claims for each row execute function guard_claim();

create function notify_claim() returns trigger language plpgsql security definer set search_path = public as $$
declare c text;
begin
  select code into c from items where id = new.item_id;
  if tg_op = 'INSERT' then
    insert into notifications (user_id, message, link)
    select id, format('Новая заявка по %s', c), '/admin' from profiles where role = 'admin';
  elsif new.status <> old.status then
    insert into notifications (user_id, message, link) values (new.claimant_id,
      format('Ваша заявка по %s %s%s', c, case new.status when 'approved' then 'подтверждена' else 'отклонена' end,
             coalesce('. ' || nullif(new.admin_note,''), '')), '/dashboard?tab=claims');
  end if;
  return null;
end $$;
create trigger claims_notify after insert or update on claims for each row execute function notify_claim();

create function decide_claim(p_claim uuid, p_approve boolean, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare c claims;
begin
  if not is_admin() then raise exception 'Только для администратора'; end if;
  select * into c from claims where id = p_claim and status = 'pending' for update;
  if not found then raise exception 'Заявка уже обработана'; end if;
  if p_approve then
    update items set status = 'returning' where id = c.item_id and status = 'active';
    if not found then raise exception 'Объявление уже не активно'; end if;
    update claims set status = 'rejected', admin_note = 'Подтверждена другая заявка'
      where item_id = c.item_id and id <> c.id and status = 'pending';
  end if;
  update claims set status = case when p_approve then 'approved'::claim_status else 'rejected' end, admin_note = p_note where id = c.id;
end $$;

-- Атомарное создание/редактирование объявления вместе с закрытыми данными (права проверяет RLS).
create function save_item(p_id uuid, p_type item_type, p_title text, p_category bigint, p_description text,
  p_date date, p_location text, p_photo text, p_contact text, p_secret text)
returns uuid language plpgsql security invoker set search_path = public as $$
declare v uuid := p_id;
begin
  if v is null then
    insert into items (code, owner_id, type, title, category_id, description, event_date, location, photo_path)
    values ('', auth.uid(), p_type, p_title, p_category, p_description, p_date, p_location, p_photo) returning id into v;
  else
    update items set title = p_title, category_id = p_category, description = p_description,
      event_date = p_date, location = p_location, photo_path = p_photo where id = v;
    if not found then raise exception 'Нет доступа к объявлению'; end if;
  end if;
  insert into item_private (item_id, contact, secret_details) values (v, p_contact, p_secret)
  on conflict (item_id) do update set contact = excluded.contact, secret_details = excluded.secret_details;
  return v;
end $$;

create function public_stats() returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'found',    count(*) filter (where type = 'found' and status in ('active','returning','returned')),
    'returned', count(*) filter (where status = 'returned'),
    'waiting',  count(*) filter (where type = 'found' and status in ('active','returning')))
  from items
$$;

create function admin_users() returns table (id uuid, full_name text, email text, role text, is_blocked boolean, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Только для администратора'; end if;
  return query select p.id, p.full_name, u.email::text, p.role, p.is_blocked, p.created_at
    from profiles p join auth.users u on u.id = p.id order by p.created_at desc;
end $$;

create function guard_profile() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    if (new.role, new.is_blocked) is distinct from (old.role, old.is_blocked) then
      if not is_admin() then raise exception 'Недостаточно прав'; end if;
      if old.id = auth.uid() then raise exception 'Нельзя изменить собственную роль или блокировку'; end if;
    end if;
  end if;
  new.id := old.id;
  return new;
end $$;
create trigger profiles_guard before update on profiles for each row execute function guard_profile();

-- ---------- Row Level Security ----------
alter table profiles enable row level security;
alter table categories enable row level security;
alter table items enable row level security;
alter table item_private enable row level security;
alter table claims enable row level security;
alter table notifications enable row level security;
alter table favorites enable row level security;
alter table search_history enable row level security;
alter table contact_messages enable row level security;

create policy p_read on profiles for select using (id = auth.uid() or is_admin());
create policy p_upd  on profiles for update using (id = auth.uid() or is_admin());

create policy c_read  on categories for select using (true);
create policy c_admin on categories for all using (is_admin()) with check (is_admin());

create policy i_read on items for select using (status in ('active','returning','returned') or owner_id = auth.uid() or is_admin());
create policy i_ins  on items for insert with check (owner_id = auth.uid() and is_active_user());
create policy i_upd  on items for update using ((owner_id = auth.uid() and is_active_user()) or is_admin());
create policy i_del  on items for delete using ((owner_id = auth.uid() and status <> 'returning' and is_active_user()) or is_admin());

create policy ip_all on item_private for all
  using (exists (select 1 from items i where i.id = item_id and (i.owner_id = auth.uid() or is_admin())))
  with check (exists (select 1 from items i where i.id = item_id and ((i.owner_id = auth.uid() and is_active_user()) or is_admin())));

create policy cl_read on claims for select using (claimant_id = auth.uid() or is_admin());
create policy cl_ins  on claims for insert with check (claimant_id = auth.uid() and is_active_user());
create policy cl_del  on claims for delete using ((claimant_id = auth.uid() and status = 'pending') or is_admin());

create policy n_read on notifications for select using (user_id = auth.uid());
create policy n_upd  on notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy n_del  on notifications for delete using (user_id = auth.uid());

create policy f_all on favorites for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy s_all on search_history for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy m_ins  on contact_messages for insert with check (user_id = auth.uid() and is_active_user());
create policy m_read on contact_messages for select using (is_admin());
create policy m_del  on contact_messages for delete using (is_admin());

-- ---------- хранилище фотографий (приватное) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('item-photos','item-photos', false, 5242880, array['image/jpeg','image/png','image/webp']);

create policy ph_read on storage.objects for select using (
  bucket_id = 'item-photos' and (
    (storage.foldername(name))[1] = auth.uid()::text or public.is_admin()
    or exists (select 1 from public.items i join public.categories c on c.id = i.category_id
               where i.photo_path = storage.objects.name and not c.hide_photo and i.status in ('active','returning','returned'))));
create policy ph_ins on storage.objects for insert with check (
  bucket_id = 'item-photos' and (storage.foldername(name))[1] = auth.uid()::text and public.is_active_user());
create policy ph_del on storage.objects for delete using (
  bucket_id = 'item-photos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- уведомления в реальном времени
alter publication supabase_realtime add table notifications;

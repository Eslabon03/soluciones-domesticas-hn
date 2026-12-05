-- Esquema SQL para Supabase (Soluciones Domésticas y más - Honduras)
-- Ejecuta este archivo en el SQL Editor de tu proyecto en Supabase (https://supabase.com)

create table if not exists public.candidates (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  name text not null,
  city text not null default 'San Pedro Sula',
  skills text[] not null default '{}',
  mode text not null default 'Dormida adentro',
  pay text not null default 'L. 8,000 - 9,500',
  phone text not null,
  voice_note_text text,
  audio_url text,
  photo_url text,
  dni_photo_url text,
  reference_contact text,
  has_antecedentes boolean default false,
  is_verified boolean default false
);

create table if not exists public.employers (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  name text not null,
  phone text not null,
  city text not null default 'San Pedro Sula',
  colonia text not null,
  house_type text not null,
  rooms text not null,
  people integer not null default 4,
  household text[] default '{}',
  tasks text[] not null default '{}',
  mode text not null,
  salary integer not null default 8500,
  require_verified boolean default true,
  notes text
);

-- Habilitar acceso público controlado para registro (RLS)
alter table public.candidates enable row level security;
alter table public.employers enable row level security;

create policy "Permitir lectura de candidatas" on public.candidates for select using (true);
create policy "Permitir registro de candidatas" on public.candidates for insert with check (true);
create policy "Permitir actualizar verificacion" on public.candidates for update using (true);

create policy "Permitir lectura de empleadores" on public.employers for select using (true);
create policy "Permitir registro de empleadores" on public.employers for insert with check (true);

-- Bucket de Storage para fotos, DNI y notas de voz:
-- Crea en Supabase Storage un bucket llamado "archivos-agencia" con acceso público.

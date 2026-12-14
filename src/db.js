import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const AGENCY_WHATSAPP = import.meta.env.VITE_AGENCY_WHATSAPP || '50495042730';
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

const supabase = isSupabaseConfigured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

const STORAGE_KEY_CAND = 'sdm_candidates_v2';
const STORAGE_KEY_EMP = 'sdm_employers_v2';

export let activeBackend = isSupabaseConfigured ? 'supabase' : 'local';

export const seedCandidates = [
  {
    id: 'c1',
    name: 'Rosa Elena Martínez',
    city: 'San Pedro Sula',
    skills: ['Cocinar', 'Limpiar', 'Lavar y Planchar'],
    mode: 'Dormida adentro',
    pay: 'L. 8,000 - 9,500',
    phone: '9745-2210',
    voice_note_text: 'Hola, me llamo Rosa, tengo 6 años de experiencia cocinando comida típica y limpiando casas en San Pedro Sula.',
    audio_url: null,
    photo_url: null,
    dni_photo_url: 'demo-dni',
    reference_contact: '9812-3301 (Sra. Carmen, ex-jefa)',
    has_antecedentes: true,
    is_verified: true,
    created_at: 'Hoy'
  },
  {
    id: 'c2',
    name: 'Keyla Yamileth Pineda',
    city: 'San Pedro Sula',
    skills: ['Cuidar Niños', 'Limpiar', 'Cocinar'],
    mode: 'Dormida afuera',
    pay: 'L. 8,000 - 9,500',
    phone: '8834-1904',
    voice_note_text: 'Buenos días, soy Keyla, vivo en Choloma y puedo ir y venir a San Pedro Sula. Tengo experiencia cuidando bebés y niños.',
    audio_url: null,
    photo_url: null,
    dni_photo_url: 'demo-dni',
    reference_contact: '9940-1122 (Hermana)',
    has_antecedentes: false,
    is_verified: true,
    created_at: 'Ayer'
  },
  {
    id: 'c3',
    name: 'Miriam Suyapa Gómez',
    city: 'Todo Honduras',
    skills: ['Adultos Mayores', 'Cocinar', 'Limpiar'],
    mode: 'Dormida adentro',
    pay: 'L. 10,000+',
    phone: '3312-8840',
    voice_note_text: 'Soy Miriam, de Lempira, puedo viajar a San Pedro Sula o Tegucigalpa. He cuidado abuelitos con paciencia y cariño.',
    audio_url: null,
    photo_url: null,
    dni_photo_url: null,
    reference_contact: '3210-4455',
    has_antecedentes: true,
    is_verified: false,
    created_at: 'Hace 2 días'
  }
];

export const seedEmployers = [
  {
    id: 'e1',
    name: 'Familia Rivera Mejía',
    phone: '9912-4500',
    city: 'San Pedro Sula',
    colonia: 'Los Álamos',
    house_type: 'Casa 2+ plantas',
    rooms: '3-4 habitaciones',
    people: 4,
    household: ['👶 Niños'],
    tasks: ['Limpiar', 'Cocinar', 'Cuidar Niños'],
    mode: 'Dormida adentro',
    salary: 9000,
    require_verified: true,
    notes: '2 niños en edad escolar, buscamos persona honesta y cariñosa.'
  }
];

export async function detectBackend() {
  try {
    const res = await fetch('/api/candidates.php', { method: 'GET' });
    if (res.ok) {
      const json = await res.json();
      if (json && json.configured === true) {
        activeBackend = 'hostinger';
        return { backend: 'hostinger', initialCandidates: json.data || [] };
      }
    }
  } catch {
    // No PHP API available (dev or local mode)
  }
  return { backend: activeBackend, initialCandidates: null };
}

export async function uploadFileToStorage(fileOrBlob, folder = 'fotos') {
  if (!fileOrBlob) return null;

  if (activeBackend === 'hostinger') {
    const form = new FormData();
    const ext = fileOrBlob.type?.includes('audio') ? 'webm' : 'jpg';
    const filename = fileOrBlob.name || `archivo_${Date.now()}.${ext}`;
    form.append('file', fileOrBlob, filename);
    form.append('folder', folder);
    try {
      const res = await fetch('/api/upload.php', { method: 'POST', body: form });
      if (res.ok) {
        const json = await res.json();
        if (json.url) return json.url;
      }
    } catch {
      // fallback below
    }
  }

  if (activeBackend === 'supabase' && supabase) {
    const ext = fileOrBlob.type?.includes('audio') ? 'webm' : 'png';
    const fileName = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
    const { data, error } = await supabase.storage
      .from('archivos-agencia')
      .upload(fileName, fileOrBlob, { upsert: false });
    if (!error && data) {
      const { data: pub } = supabase.storage.from('archivos-agencia').getPublicUrl(data.path);
      return pub?.publicUrl || null;
    }
  }

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(fileOrBlob);
  });
}

export async function fetchCandidates() {
  if (activeBackend === 'hostinger') {
    try {
      const res = await fetch('/api/candidates.php');
      if (res.ok) {
        const json = await res.json();
        if (json.configured && Array.isArray(json.data)) return json.data;
      }
    } catch { /* fallback */ }
  }
  if (activeBackend === 'supabase' && supabase) {
    const { data, error } = await supabase
      .from('candidates')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error && data) return data;
  }
  return JSON.parse(localStorage.getItem(STORAGE_KEY_CAND)) || seedCandidates;
}

export async function saveCandidate(candidate) {
  if (activeBackend === 'hostinger') {
    const res = await fetch('/api/candidates.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(candidate)
    });
    if (res.ok) {
      const json = await res.json();
      if (json.data) return json.data;
    }
  }
  if (activeBackend === 'supabase' && supabase) {
    const { data, error } = await supabase.from('candidates').insert([candidate]).select().single();
    if (!error && data) return data;
  }
  const current = await fetchCandidates();
  const item = { ...candidate, id: 'c' + Date.now(), created_at: 'Recién registrada' };
  const updated = [item, ...current];
  localStorage.setItem(STORAGE_KEY_CAND, JSON.stringify(updated));
  return item;
}

export async function toggleCandidateVerification(id, field, value) {
  if (activeBackend === 'hostinger') {
    await fetch('/api/candidates.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'verify', id, field, value })
    });
    return fetchCandidates();
  }
  if (activeBackend === 'supabase' && supabase) {
    await supabase.from('candidates').update({ [field]: value }).eq('id', id);
  }
  const current = await fetchCandidates();
  const updated = current.map(c => (c.id === id ? { ...c, [field]: value } : c));
  localStorage.setItem(STORAGE_KEY_CAND, JSON.stringify(updated));
  return updated;
}

export async function fetchEmployers() {
  if (activeBackend === 'hostinger') {
    try {
      const res = await fetch('/api/employers.php');
      if (res.ok) {
        const json = await res.json();
        if (json.configured && Array.isArray(json.data)) return json.data;
      }
    } catch { /* fallback */ }
  }
  if (activeBackend === 'supabase' && supabase) {
    const { data, error } = await supabase
      .from('employers')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error && data) return data;
  }
  return JSON.parse(localStorage.getItem(STORAGE_KEY_EMP)) || seedEmployers;
}

export async function saveEmployer(employer) {
  if (activeBackend === 'hostinger') {
    const res = await fetch('/api/employers.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(employer)
    });
    if (res.ok) {
      const json = await res.json();
      if (json.data) return json.data;
    }
  }
  if (activeBackend === 'supabase' && supabase) {
    const { data, error } = await supabase.from('employers').insert([employer]).select().single();
    if (!error && data) return data;
  }
  const current = await fetchEmployers();
  const item = { ...employer, id: 'e' + Date.now(), created_at: 'Hoy' };
  const updated = [item, ...current];
  localStorage.setItem(STORAGE_KEY_EMP, JSON.stringify(updated));
  return item;
}

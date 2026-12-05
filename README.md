# Soluciones Domésticas y más — App Web de Colocación de Personal (Honduras)

Aplicación web enfocada en San Pedro Sula y cobertura en toda Honduras (Marcala, Lempira, Intibucá, Copán, Tegucigalpa y Valle de Sula).

## Módulos incluidos
1. **👩‍🍳 Busco Trabajo (Voz y Dibujos):** Registro guiado por audio en español e ilustraciones grandes pensado para candidatas que no saben leer ni escribir. Permite grabar nota de voz, subir foto de rostro, foto de **Identidad (DNI)**, contacto de referencia y marcar celular con teclado numérico grande.
2. **🏠 Quiero Contratar:** Formulario para familias con características de la vivienda, tareas requeridas, presupuesto en **Lempiras (L.)**, filtro de candidatas verificadas y **Garantía de Reemplazo de 30 días**.
3. **📋 Panel Agencia:** Control de verificación (**DNI**, **Antecedentes**, **Verificada**), reproducción de notas de voz y contacto directo por WhatsApp `+504`.
4. **🖼️ Crear Ficha Rápida:** Cambia la foto, rellena los espacios y descarga al instante una imagen PNG lista para Estados de WhatsApp o Facebook.

## Cómo publicarla en Internet (Gratis en 5 minutos)

### 1. Crear base de datos en Supabase
1. Crea una cuenta gratis en [supabase.com](https://supabase.com) y abre un nuevo proyecto.
2. Ve a **SQL Editor**, pega el contenido de `supabase/schema.sql` y dale a **Run**.
3. Ve a **Storage**, crea un bucket llamado `archivos-agencia` y márcalo como **Public**.
4. En **Project Settings → API**, copia tu `Project URL` y `anon public key`.

### 2. Configurar variables de entorno
Copia `.env.example` a `.env` (o agrégalas en Vercel/Netlify):
```env
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=tu-anon-key
VITE_AGENCY_WHATSAPP=50495042730
```
*(Si no agregas las llaves todavía, la app funciona automáticamente en **Modo Local** usando el almacenamiento del navegador).*

### 3. Correr o publicar
```bash
npm install
npm run dev      # Probar en desarrollo
npm run build    # Generar carpeta dist/ para subir a Vercel, Netlify o Cloudflare Pages
```

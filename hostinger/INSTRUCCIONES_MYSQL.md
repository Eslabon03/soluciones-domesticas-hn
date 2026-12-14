# Cómo activar la base de datos MySQL en tu Hostinger (solucionesdomesticasymas.com)

## Paso 1: Crear la base de datos en hPanel
1. Entra a tu **hPanel de Hostinger** → **Sitios web** → **Administrar** (`solucionesdomesticasymas.com`).
2. En el menú izquierdo ve a **Bases de datos** → **Gestión**.
3. Crea una nueva base de datos MySQL (anota el **Nombre de la BD**, **Usuario** y **Contraseña**).

## Paso 2: Crear las tablas en phpMyAdmin
1. Ahí mismo en **Bases de datos**, haz clic en **Entrar a phpMyAdmin** junto a tu nueva base de datos.
2. Arriba ve a la pestaña **SQL** (o **Importar**), pega el contenido de `hostinger/mysql_schema.sql` y haz clic en **Continuar**.
3. Verás que se crean las tablas `candidates` y `employers`.

## Paso 3: Subir el nuevo ZIP y conectar `config.php`
1. Sube y extrae el nuevo `soluciones-domesticas-hostinger.zip` dentro de `public_html` (reemplazando los archivos anteriores).
2. En el **Administrador de archivos** de Hostinger, entra a `public_html/api/`.
3. Renombra `config.example.php` a **`config.php`**, ábrelo y coloca tu **Nombre de BD**, **Usuario** y **Contraseña** del Paso 1.
4. ¡Listo! Al recargar `https://solucionesdomesticasymas.com`, arriba dirá **🗄️ Hostinger MySQL** en verde y todas las candidatas, fotos, DNI, audios y familias se guardarán en tu servidor.

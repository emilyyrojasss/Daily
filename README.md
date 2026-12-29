# My Daily

Bitácora de trabajo personal: qué hiciste, en qué proyecto y a qué hora, con pendientes, cronómetro, reportes y un chat con Claude. Se sincroniza entre computadoras con Supabase.

## Probarla ya

```bash
npm install
npm run dev
```

Sin claves de Supabase abre en **modo de prueba**: todo funciona menos el chat y el recordatorio, y los datos quedan solo en ese navegador.

Para revisar el código: `npm test`, `npm run tipos` y `npm run build`.

## 1. Supabase

1. Creá un proyecto en [supabase.com](https://supabase.com).
2. En **Authentication > Sign In / Providers**, dejá activo Email y **desactivá el registro** de usuarios nuevos.
3. En **Authentication > Users > Add user**, creá tu usuario con correo y contraseña, y marcá *Auto Confirm User*.
4. Conectá la carpeta y creá las tablas:

   ```bash
   supabase login
   supabase link --project-ref TU_PROYECTO
   supabase db push
   ```

5. Abrí `supabase/datos_iniciales.sql`, copialo en el **SQL Editor**, cambiá el correo y corrélo una sola vez.
6. Copiá `.env.example` como `.env.local` y llená `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` (**Project Settings > API Keys**). Reiniciá `npm run dev` y entrá con tu usuario.

Nunca pongás la *secret key* ni la contraseña de la base de datos en este proyecto.

## 2. Chat con Claude

1. Creá una clave en la [consola de Anthropic](https://platform.claude.com) y cargale saldo. Conviene ponerle un límite de gasto mensual.
2. Guardala como secreto en Supabase, desde **Edge Functions > Secrets**, con el nombre `ANTHROPIC_API_KEY`. Así no queda en el historial de la terminal.
3. Desplegá la función:

   ```bash
   supabase functions deploy chat --use-api
   ```

Usa el modelo `claude-opus-5-6`, que requiere que Anthropic retenga los datos 30 días. Para cambiarlo, agregá el secreto `ANTHROPIC_MODEL`. Si el modelo rechaza un mensaje por error, otro modelo de Claude lo retoma automáticamente.

Con cada mensaje se envían a Claude tus proyectos, tus pendientes (hasta 200) y tus últimas 150 actividades del espacio que tengás abierto (Trabajo, La U o Personal).

## 3. Publicarla

Sirve cualquier hosting de sitios estáticos con HTTPS. En Cloudflare Pages o similar:

- Comando: `npm run build`. Carpeta: `dist`.
- Variables: las tres `VITE_` de `.env.example`.

Después:

1. En **Adobe Fonts**, agregá el dominio al kit `lbt4amb`. Si no, la app usa Passion One y Figtree.
2. En Supabase, **Authentication > URL Configuration**, poné el dominio como *Site URL*.
3. Para tenerla en el Dock: en Safari, **Archivo > Agregar al Dock**; en Chrome, el ícono de instalar en la barra de direcciones.

## 4. Recordatorio de las 5:05 p. m.

1. Generá las claves con `npx web-push generate-vapid-keys`.
2. Poné la pública como `VITE_VAPID_PUBLIC_KEY` en el hosting y volvé a publicar.
3. En **Edge Functions > Secrets**, guardá:

   | Nombre | Valor |
   |---|---|
   | `VAPID_PUBLIC_KEY` | la clave pública |
   | `VAPID_PRIVATE_KEY` | la clave privada |
   | `VAPID_SUBJECT` | `mailto:` y tu correo |
   | `RECORDATORIO_SECRETO` | un texto largo al azar (`openssl rand -hex 32`) |

4. Desplegá la función: `supabase functions deploy recordatorio --use-api`.
5. Copiá `supabase/recordatorio_programado.sql` en el **SQL Editor**, cambiá los dos valores marcados y corrélo.
6. En la app publicada, abajo en el menú, tocá **Recordatorio** (la campana). Hacelo en cada computadora.

## Cómo está armada

| Carpeta | Qué tiene |
|---|---|
| `src/secciones` | Cada parte de la pantalla |
| `src/lib` | Cálculos sin interfaz: horas, traslapes, cronómetro, reporte y PDF |
| `src/datos` | Supabase, modo de prueba y notificaciones |
| `supabase/functions/_shared` | Fechas, validaciones y chat, compartidos por la app y las funciones |
| `supabase/migrations` | Tablas, validaciones y seguridad (RLS) |
| `pruebas` | Pruebas automáticas; las de la base corren la migración real en memoria |

Todo lo que se guarda pasa por la función `aplicar_cambios` de la base: o entra completo o no entra nada, y por eso «Deshacer» puede revertir varios cambios juntos.

El PDF usa Passion One y Figtree porque Adobe Fonts no entrega los archivos de sus fuentes. Las dos tienen licencia libre (OFL).

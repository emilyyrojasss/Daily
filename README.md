# My Daily

Bitácora de trabajo personal: qué hiciste, en qué proyecto y a qué hora, con pendientes, cronómetro, reportes y un chat con Claude. Se sincroniza entre computadoras con Supabase.

## Probarla ya

```bash
npm install
npm run dev
```

Sin claves de Supabase abre en **modo de prueba**: todo funciona menos el chat con Claude y el recordatorio, y los datos quedan solo en ese navegador. Ese modo existe solo con `npm run dev`: **la web publicada nunca abre sin cuenta**. Para ver la pantalla de entrada sin Supabase, abrí `http://localhost:5173/?entrada`.

Para revisar el código: `npm test`, `npm run tipos` y `npm run build`.

## 1. Supabase

1. Creá un proyecto en [supabase.com](https://supabase.com).
2. En **Authentication > Sign In / Providers**, dejá activo Email, permití el registro (*Allow new users to sign up*) y apagá *Confirm email*. La base de datos solo acepta **una cuenta**: después de la primera rechaza las demás.
3. Abrí la app y creá tu cuenta ahí mismo. Cuando ya existe, la opción de crear cuenta desaparece.
4. Conectá la carpeta y creá las tablas:

   ```bash
   supabase login
   supabase link --project-ref TU_PROYECTO
   supabase db push
   ```

5. Abrí `supabase/datos_iniciales.sql`, copialo en el **SQL Editor**, cambiá el correo y corrélo una sola vez.
6. Copiá `.env.example` como `.env.local` y llená `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` (**Project Settings > API Keys**). Reiniciá `npm run dev` y entrá con tu usuario.

Nunca pongás la *secret key* ni la contraseña de la base de datos en este proyecto.

### Entrar con Google

1. En [Google Cloud](https://console.cloud.google.com/auth/clients) creá un cliente OAuth de tipo **Web application**. En **Authorized redirect URIs** poné `https://TU-PROYECTO.supabase.co/auth/v1/callback`.
2. En Supabase, **Authentication > Sign In / Providers > Google**: activalo y pegá ahí el Client ID y el Client Secret. El secreto nunca va en el código.
3. Google también sirve para crear la cuenta, si todavía no hay. Después solo entra la cuenta de Google con ese mismo correo. El botón aparece solo en la web cuando Google queda activado.

Después de esto no corrás `supabase config push` sin revisar: `config.toml` no incluye Google y lo podría apagar.

## 2. Chat con Claude (opcional)

El botón del micrófono ya sirve sin esto: pasa la voz a texto con el navegador y divide el texto en tareas dentro de la app, sin IA ni costo. En Chrome, el audio pasa por el servicio de voz de Google. El chat con Claude lo reemplaza si ponés `VITE_CHAT=si` en `.env.local` y en el hosting, además de estos pasos:

1. Creá una clave en la [consola de Anthropic](https://platform.claude.com) y cargale saldo. Conviene ponerle un límite de gasto mensual.
2. Guardala como secreto en Supabase, desde **Edge Functions > Secrets**, con el nombre `ANTHROPIC_API_KEY`. Así no queda en el historial de la terminal.
3. Desplegá la función:

   ```bash
   supabase functions deploy chat --use-api
   ```

Usa el modelo `claude-opus-5-6`, que requiere que Anthropic retenga los datos 30 días. Para cambiarlo, agregá el secreto `ANTHROPIC_MODEL`. Si el modelo rechaza un mensaje por error, otro modelo de Claude lo retoma automáticamente.

Con cada mensaje se envían a Claude tus proyectos, tus pendientes (hasta 200) y tus últimas 150 actividades del espacio que tengás abierto (por ejemplo, Trabajo).

## 3. Publicarla

Sirve cualquier hosting de sitios estáticos con HTTPS. En Cloudflare Pages o similar:

- Comando: `npm run build`. Carpeta: `dist`.
- Variables: las tres `VITE_` de `.env.example`.

Después:

1. En **Adobe Fonts**, agregá el dominio al kit `lbt4amb`. Si no, la app usa Passion One y Figtree.
2. En Supabase, **Authentication > URL Configuration**, poné el dominio como *Site URL*. También lo usa el enlace de «Olvidé mi contraseña».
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

## Mi horario

**Agenda > Calendario** muestra lo agendado, los pendientes con fecha y lo hecho. **Bitácora > Calendario** es el mismo, pero solo con lo hecho.

En **Agenda > Mi semana** está el horario semanal: lo que se repite todas las semanas, de los tres espacios juntos. Es un plan, así que no suma horas en la bitácora ni en los reportes. Se guarda en la tabla `horario`.

## Mi perfil

Trae una frase distinta cada día. Están en `src/lib/animo.ts`: no usan IA y se pueden cambiar ahí.

## Finanzas

La sección es para metas, no para anotar cada gasto. Cada 4 del mes se exportan los movimientos (CSV, o copiados y pegados) y se suben en **Finanzas > Subir movimientos**. Se leen en el navegador, se ordenan por categoría y se comparan con los topes. No guardés esos archivos dentro del repositorio: `.gitignore` excluye `*.csv`, `*.xls` y `*.xlsx` por seguridad.

# Zona Gol en Coolify

Despliegue en un VPS con Coolify (Hostinger: plantilla "Ubuntu 24.04 with Coolify"). Usa [`docker-compose.coolify.yml`](../docker-compose.coolify.yml), el mismo stack que [`compose.yml`](compose.yml) adaptado a Coolify:

- **Puertos y HTTPS:** el proxy de Coolify (Traefik) tiene el certificado y reenvía el tráfico al servicio `web` en el puerto 80. Ningún servicio publica puertos en el host.
- **Variables:** se definen en el panel de Coolify, no en un archivo `.env`.
- **IP de los visitantes:** Caddy confía en la cabecera `X-Forwarded-For` del proxy (`TRUSTED_PROXIES`). Así la API ve la IP de cada visitante y los límites de intentos de inicio de sesión no se comparten entre todos.
- **MCP:** el servicio MCP no se incluye.

## 1. DNS

En la zona DNS del dominio:

| Tipo | Nombre | Valor |
| --- | --- | --- |
| A | `@` | IP del VPS |
| CNAME | `www` | el dominio |

Espera a que resuelva (`dig +short tu-dominio` debe devolver la IP del VPS) antes de desplegar. Si no resuelve, Coolify no podrá obtener el certificado.

## 2. Crear el recurso

En Coolify (`http://IP-del-VPS:8000`):

1. **Projects → + Add** (por ejemplo "Zona Gol") → entorno **production** → **+ New → Private Repository (with GitHub App)**.
   - La primera vez, Coolify te pide instalar su GitHub App. Dale acceso solo al repositorio `zona-app`.
2. Elige el repositorio y la rama **`main`**.
3. **Build Pack: Docker Compose**.
   - **Base Directory:** `/`
   - **Docker Compose Location:** `/docker-compose.coolify.yml`
4. **Continue**. Coolify lee el compose y muestra los servicios `db`, `api` y `web`.

## 3. Dominio

En el servicio **`web`**, en el campo **Domains**, escribe:

```
https://tu-dominio,https://www.tu-dominio
```

Solo `web` lleva dominio. `api` y `db` quedan accesibles solo dentro de la red interna.

## 4. Variables de entorno

En **Environment Variables** del recurso:

| Variable | Valor |
| --- | --- |
| `POSTGRES_PASSWORD` | aleatoria: `openssl rand -hex 24` |
| `JWT_SECRET` | aleatoria, al menos 32 caracteres: `openssl rand -hex 32` |
| `APP_URL` | `https://tu-dominio` (sin `/` al final) |
| `SMTP_HOST` | servidor SMTP, o `smtp.invalid` mientras no haya correo |
| `SMTP_FROM` | por ejemplo `no-reply@tu-dominio` |
| `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD` | las del servicio de correo, cuando lo haya |

Déjalas como variables normales: **no** marques "Build Variable". Coolify solo las necesita al arrancar los contenedores, y los secretos no deben quedar dentro del proceso de construcción de las imágenes. Si falta alguna, la API no arranca e indica en su log cuál es, y Postgres tampoco se inicializa sin `POSTGRES_PASSWORD`.

**Sin servicio de correo:** con `SMTP_HOST=smtp.invalid` la API arranca normalmente y se puede iniciar sesión, pero la recuperación de contraseña no envía nada. El envío falla en silencio, para no revelar si una cuenta existe, y el enlace nunca se escribe en los logs. Mientras tanto, el super admin restablece contraseñas desde el panel. Cuando tengas correo (por ejemplo Hostinger Email en `smtp.hostinger.com`, o Resend), cambia estas variables y vuelve a desplegar. El servidor SMTP debe aceptar STARTTLS.

**Respaldo de secretos:** guarda `POSTGRES_PASSWORD` y `JWT_SECRET` en un gestor de contraseñas.
- Si cambias `POSTGRES_PASSWORD` después del primer despliegue, la API ya no podrá conectarse a la base existente.
- Si cambias `JWT_SECRET`, se cierran todas las sesiones abiertas.

## 5. Desplegar

Pulsa **Deploy**. En los logs:

- `api` aplica las migraciones y muestra `listening` en `:8080`, junto con `module disabled: play`.
- `web` (Caddy) arranca sin errores.

Abre `https://tu-dominio`. Debe cargar la portada de Zona Gol con candado HTTPS.

## 6. Crear el super admin

La imagen de la API no trae una terminal (es *distroless*), así que la terminal web de Coolify no sirve. Hazlo por SSH en el VPS:

```sh
ssh root@IP-del-VPS
docker ps --format '{{.Names}}' | grep api          # nombre del contenedor de la API
API=<nombre-del-contenedor-api>
read -rp 'Correo: ' EMAIL; read -rp 'Nombre: ' NAME; read -rsp 'Contraseña (10-72): ' PW; echo
docker exec -e ADMIN_EMAIL="$EMAIL" -e ADMIN_NAME="$NAME" -e ADMIN_PASSWORD="$PW" "$API" /createadmin
unset PW
```

`read -s` evita que la contraseña quede en el historial de la terminal. Después inicia sesión en `https://tu-dominio/login`.

El seed de datos demo (`/seed`) se niega a correr en producción. El servidor arranca vacío y las ligas reales se dan de alta desde el panel.

### Liga de demostración (vitrina)

Para enseñar Zona Gol a prospectos con un enlace, crea una liga pública con datos ficticios en `https://tu-dominio/liga/demo`. Incluye 6 equipos con escudos, plantillas, resultados, tabla y una jornada hoy.

```sh
API=$(docker ps --format '{{.Names}}' | grep '^api-' | head -1)
docker exec "$API" /seed -showcase
```

- **Sin cuentas nuevas:** no crea usuarios ni contraseñas. La liga y sus equipos quedan a nombre del primer super admin, así que nadie más puede modificarla.
- **Fechas al día:** `-refresh` reconstruye la liga para que siempre esté a mitad de torneo. Prográmalo cada semana:

  ```sh
  # Lunes 9:00 UTC (3:00 en la Ciudad de México)
  (crontab -l 2>/dev/null | grep -v 'seed -showcase'; echo '0 9 * * 1 docker exec $(docker ps --format "{{.Names}}" | grep "^api-" | head -1) /seed -showcase -refresh >> /var/log/zona-showcase.log 2>&1') | crontab -
  ```

- **Seguridad:** `-refresh` solo borra la liga con slug `demo` si conserva la descripción de la vitrina. Si una liga real usa ese slug, el comando se detiene sin tocarla.
- **Directorio público:** la vitrina aparece en la portada junto a las ligas reales. Para retirarla, quita el cron (si no, `-refresh` la vuelve a crear activa) y desactívala desde el panel de super admin.

## Actualizaciones

Con la GitHub App, cada push a `main` despliega automáticamente. También puedes desplegar a mano con **Redeploy**.

- Las migraciones se aplican al arrancar la API.
- La base de datos y los archivos subidos viven en volúmenes (`pgdata`, `media_public` y `media_private`) y se conservan entre despliegues.

## Copias de seguridad

Coolify no respalda esta base de datos ni los archivos subidos, porque viven dentro del compose. [`coolify-backup.sh`](coolify-backup.sh) guarda cada día en `/root/backups/<fecha-hora>/` lo mismo que `make backup`:
- `db.dump`
- `media_public.tar.gz`: logos y fotos
- `media_private.tar.gz`: documentos de identidad
- `SHA256SUMS`

Con ese formato, [`restore.sh`](restore.sh) puede restaurarlo.

El repositorio no está en el VPS, así que copia el script desde tu equipo:

```sh
scp deploy/coolify-backup.sh root@IP-del-VPS:/root/zona-backup.sh
ssh root@IP-del-VPS 'chmod 700 /root/zona-backup.sh && /root/zona-backup.sh'
```

La primera ejecución debe terminar con `ok /root/backups/<fecha-hora> <tamaño>`. Después prográmalo con cron. Este comando se puede repetir sin duplicar la tarea:

```sh
# El VPS usa UTC: 9:30 UTC son las 3:30 en la Ciudad de México (UTC−6, sin horario de verano).
(crontab -l 2>/dev/null | grep -v zona-backup.sh; echo '30 9 * * * /root/zona-backup.sh >> /var/log/zona-backup.log 2>&1') | crontab -
```

- **Qué respalda:** el script se detiene si no encuentra exactamente un contenedor `db-` y un volumen de cada tipo. Así nunca toma la base propia de Coolify (`coolify-db`).
- **Si algo falla:** borra el respaldo incompleto. El volcado se comprueba con `pg_restore --list`.
- **Revisión:** en `/var/log/zona-backup.log` cada noche debe aparecer una línea `ok`, y nunca `backup FAILED`.
- **Retención:** se conservan 14 días (variable `KEEP_DAYS`). Las carpetas usan la hora UTC.
- **A mano:** ejecuta `/root/zona-backup.sh` antes de cada redeploy y de cada jornada.
- **Fuera del VPS:** el respaldo local se pierde junto con el servidor. Configura la copia cifrada de la sección siguiente.
- **Restauración:** la restauración y el simulacro están en [`docs/operations/OPERACION_Y_SOPORTE.md`](../docs/operations/OPERACION_Y_SOPORTE.md).

## Copia fuera del VPS

[`coolify-offsite.sh`](coolify-offsite.sh) sube cada respaldo correcto a un bucket externo, **cifrado** con rclone. Si el VPS se pierde, los datos se recuperan desde ahí con el simulacro de [`OPERACION_Y_SOPORTE.md` §4.2](../docs/operations/OPERACION_Y_SOPORTE.md).

Qué hace el script:
- Comprueba las sumas `SHA256SUMS` del respaldo antes de subirlo.
- Lo sube a `<remoto>:<fecha-hora>/` sin sobrescribir nada que ya exista fuera (`--immutable`).
- Verifica la copia cifrada contra los archivos locales (`rclone cryptcheck`).
- Se niega a usar un remoto que no sea de tipo `crypt`: los respaldos incluyen documentos de identidad.
- **Nunca borra** copias externas. La retención la aplica el bucket. La clave del VPS no tiene `deleteFiles`: como mucho puede **ocultar** archivos, y lo oculto se conserva 30 días. Así una clave robada del VPS no puede borrar el historial antes de que alguien lo note.

### 1. Bucket y clave (Backblaze B2 u otro S3 compatible)

1. Crea un bucket **privado**, por ejemplo `zona-respaldos-<algo-único>`.
2. En **Lifecycle Settings**, elige una regla personalizada: ocultar archivos 35 días después de subirlos (**Days Till Hide = 35**) y borrarlos 30 días después de ocultarlos (**Days Till Delete = 30**). Cada copia queda disponible 35 días y, oculta, 30 más. **No uses 1 día** en el borrado: rclone y una clave sin `deleteFiles` pueden *ocultar* archivos, y con 1 día una clave robada del VPS bastaría para que B2 los borrara al día siguiente. Un archivo oculto se recupera desde la web de B2 con la cuenta principal.
3. Crea una **Application Key** limitada a ese bucket **sin `deleteFiles`**. La opción "Read and Write" de la web lo incluye, así que créala con la CLI de B2 (`b2 account authorize` con la clave maestra):

   ```sh
   b2 key create --bucket <bucket> zona-vps-offsite listBuckets,listFiles,readFiles,writeFiles
   b2 key create --bucket <bucket> zona-drill-readonly listBuckets,listFiles,readFiles   # para el simulacro
   ```

   Anota `keyID` y `applicationKey` de cada una en el gestor de contraseñas. La `applicationKey` solo se muestra una vez.
4. Comprobación en el VPS, tras configurar rclone (paso 2), con un archivo **recién subido** (uno oculto no sirve: rclone ya no lo ve y responde "doesn't exist"):

   ```sh
   rclone touch zona-b2:<bucket>/prueba-borrado.txt
   rclone deletefile --b2-hard-delete zona-b2:<bucket>/prueba-borrado.txt   # debe fallar con 401
   ```

   Sin `--b2-hard-delete`, rclone solo oculta el archivo y no da error.

### 2. rclone en el VPS

```sh
ssh root@IP-del-VPS
```

Instala rclone **desde su sitio oficial**, no con `apt`. El de Ubuntu 24.04 (v1.60) se autentica con la API v1 de B2, que rechaza las claves limitadas a un bucket creadas con la CLI actual (`400 bad_request: not currently supported on API version number 1`).

```sh
cd /tmp
ARCH=$(dpkg --print-architecture)
V=$(curl -fsS https://downloads.rclone.org/version.txt | awk '{print $2}')
curl -fsSLO "https://downloads.rclone.org/$V/rclone-$V-linux-$ARCH.deb"
curl -fsSL "https://downloads.rclone.org/$V/SHA256SUMS" | grep " rclone-$V-linux-$ARCH.deb\$" | sha256sum -c -   # debe decir OK
dpkg -i "rclone-$V-linux-$ARCH.deb" && rm "rclone-$V-linux-$ARCH.deb"
rclone version
rclone config
```

En el asistente interactivo (así las claves no quedan en el historial de la terminal):

1. **n** (nuevo remoto) → nombre `zona-b2` → tipo `b2` → `account` = keyID **de `zona-vps-offsite`**, `key` = su applicationKey. El resto por defecto. **Nunca uses aquí la clave maestra** (su keyID es el ID de la cuenta, de 12 caracteres): puede borrar todo. `rclone config show zona-b2 | grep '^account'` debe mostrar el keyID de `zona-vps-offsite`.
2. **n** → nombre `zona-offsite` → tipo `crypt` → `remote` = `zona-b2:<bucket>/zona` → `filename_encryption` = `standard` → `directory_name_encryption` = `true` → contraseña: **g** (generar, 256 bits) → segunda contraseña (salt): **g** también.
3. **Guarda las dos contraseñas generadas en el gestor de contraseñas** junto con la clave de B2. Sin ellas los respaldos externos **no se pueden descifrar**. El simulacro se hace configurando rclone desde el gestor, no copiando el archivo del VPS: así se comprueba que esas contraseñas sirven.

```sh
chmod 600 /root/.config/rclone/rclone.conf
rclone config show zona-offsite | grep type    # type = crypt
```

### 3. Script y cron

Desde tu equipo:

```sh
scp deploy/coolify-offsite.sh root@IP-del-VPS:/root/zona-offsite.sh
ssh root@IP-del-VPS 'chmod 700 /root/zona-offsite.sh && /root/zona-offsite.sh'
```

Debe terminar con `offsite ok <fecha-hora> <tamaño>`. Después cambia la tarea de cron del respaldo para que la copia externa corra solo si el respaldo terminó bien:

```sh
(crontab -l 2>/dev/null | grep -v zona-backup.sh; echo '30 9 * * * { /root/zona-backup.sh && /root/zona-offsite.sh; } >> /var/log/zona-backup.log 2>&1') | crontab -
```

- **Revisión:** en `/var/log/zona-backup.log` cada noche deben aparecer una línea `ok` y una `offsite ok`, y nunca `FAILED`. Las alertas automáticas se configuran en #113.
- **Variables opcionales:** `OFFSITE_REMOTE` (por defecto `zona-offsite:`), `BACKUPS` y `RCLONE`.
- **Un respaldo concreto:** `/root/zona-offsite.sh /root/backups/<fecha-hora>`.

## Monitoreo y alertas

Tres señales, todas vigiladas **desde fuera del VPS**: un monitor dentro del servidor no avisa si el servidor se cae.

| Señal | Servicio | Qué detecta |
| --- | --- | --- |
| Disponibilidad | UptimeRobot (plan gratis, sin tarjeta, cada 5 min) | Sitio caído, API o base caídas (`/healthz`) |
| Respaldo nocturno | Healthchecks.io (plan gratis) | Respaldo o copia externa fallidos, o que no corrieron |
| Disco | Healthchecks.io | Disco al 80 % o más. Además, que el VPS dejó de reportar |

`/healthz` responde `{"status":"ok"}` cuando la API y la base contestan. Da `503` si la base no responde y `502` si la API está caída. Antes de esta ruta, `/healthz` devolvía la página de la web con `200` aunque la API estuviera detenida. Hay que **redesplegar** el servicio `web` para que la ruta exista, porque el `Caddyfile` va dentro de su imagen.

### 1. Disponibilidad (UptimeRobot)

Crea dos monitores, con alerta por correo y por la app móvil de UptimeRobot de quien atiende (*Integrations & Team → Alert contacts*):

| Monitor | Tipo | URL | Condición |
| --- | --- | --- | --- |
| Zona · Web | HTTP(s) | `https://<dominio>/` | Responde 2xx |
| Zona · API y base | Keyword | `https://<dominio>/healthz` | Alerta si `"status":"ok"` **no existe** en la respuesta |

- **Intervalo:** 5 minutos, el mínimo del plan gratis. Una caída se detecta en 5 minutos o menos. Confírmalo con la prueba de caída (paso 4). Si el aviso tarda más, pasa a un servicio con revisión cada minuto, como HetrixTools.
- **Better Stack** revisa cada 3 minutos, pero pide tarjeta incluso en el plan gratis.
- **Certificado:** el aviso de vencimiento del certificado es de pago en UptimeRobot. Coolify lo renueva solo. Si la renovación falla, el monitor Web avisa cuando el sitio deja de abrir.

### 2. Checks de Healthchecks.io

Crea un proyecto "Zona Gol", agrega la integración de correo (y Telegram si se usa) y dos checks:

| Check | Calendario (*Cron*, zona `UTC`) | Gracia |
| --- | --- | --- |
| `zona · respaldo nocturno` | `30 9 * * *` | 1 h |
| `zona · disco` | `*/30 * * * *` | 30 min |

- **Respaldo nocturno:** avisa en cuanto el respaldo o la copia externa fallan (el script envía el código de salida y las últimas líneas del log). También avisa si a las 10:30 UTC no llegó el aviso de éxito, por ejemplo porque el cron no corrió.
- **Disco:** avisa si el uso llega al límite o si deja de reportar, por ejemplo porque el VPS está apagado.

Cada check tiene una **URL de ping**. Trátala como secreta: con ella cualquiera puede silenciar o falsear el check.

### 3. Script y cron en el VPS

[`coolify-monitor.sh`](coolify-monitor.sh) envuelve el respaldo y la copia externa (`nightly`) y mide el disco (`disk`). Cópialo como los otros scripts:

```sh
scp deploy/coolify-monitor.sh root@IP-del-VPS:/root/zona-monitor.sh
ssh root@IP-del-VPS 'chmod 700 /root/zona-monitor.sh && sha256sum /root/zona-monitor.sh'
```

Compara el hash con `shasum -a 256 deploy/coolify-monitor.sh` en tu equipo.

En el VPS, escribe las URLs con un editor, para que no queden en el historial de la terminal:

```sh
nano /root/zona-monitor.env
```

```sh
HC_NIGHTLY_URL=https://hc-ping.com/<uuid-del-respaldo>
HC_DISK_URL=https://hc-ping.com/<uuid-del-disco>
# DISK_LIMIT=80
# DISK_PATHS="/ /var/lib/docker"
```

```sh
chmod 600 /root/zona-monitor.env
```

Reemplaza la tarea del respaldo, que ahora corre dentro de `nightly`, y agrega la del disco. La tarea de la vitrina no se toca:

```sh
(crontab -l 2>/dev/null | grep -v -e zona-backup.sh -e zona-monitor.sh
 echo '30 9 * * * /root/zona-monitor.sh nightly 2>> /var/log/zona-backup.log'
 echo '*/30 * * * * /root/zona-monitor.sh disk 2>> /var/log/zona-monitor.log') | crontab -
crontab -l
```

`nightly` sigue escribiendo en `/var/log/zona-backup.log` las mismas líneas `ok` y `offsite ok`. Si un aviso no se puede enviar, lo anota en el log y no cambia el resultado del respaldo.

### 4. Probar las alertas

Hazlo **fuera de horario de jornada**. Anota en [`OPERACION_Y_SOPORTE.md` §5.6](../docs/operations/OPERACION_Y_SOPORTE.md) cuándo llegó cada aviso y quién lo atendió.

| Prueba | Cómo | Resultado esperado |
| --- | --- | --- |
| Caída | En Coolify, **Stop** del servicio `web` durante 6 minutos y luego **Start** | Aviso de "Web" y de "API y base" en 5 minutos o menos, y aviso de recuperación |
| Respaldo fallido | `ZONA_OFFSITE=/bin/false /root/zona-monitor.sh nightly` | Aviso inmediato de `zona · respaldo nocturno` con código 1 |
| Recuperación del respaldo | `/root/zona-monitor.sh nightly` | El check vuelve a verde. Deja un respaldo y una copia externa nuevos |
| Disco | `DISK_LIMIT=1 /root/zona-monitor.sh disk` y luego `/root/zona-monitor.sh disk` | Aviso de `zona · disco` y luego recuperación |

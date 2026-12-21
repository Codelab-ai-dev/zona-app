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

## Actualizaciones

Con la GitHub App, cada push a `main` despliega automáticamente. También puedes desplegar a mano con **Redeploy**.

- Las migraciones se aplican al arrancar la API.
- La base de datos y los archivos subidos viven en volúmenes (`pgdata`, `media_public` y `media_private`) y se conservan entre despliegues.

## Copias de seguridad

Coolify no respalda esta base de datos por sí solo, porque vive dentro del compose. Programa un volcado diario en el VPS:

```sh
# crontab -e  (como root): cada día a las 3:30
30 3 * * * docker exec $(docker ps -qf name='^db-') pg_dump -U zona -Fc zona > /root/backups/zona-$(date +\%F).dump && find /root/backups -name 'zona-*.dump' -mtime +14 -delete
```

Crea antes el directorio con `mkdir -p /root/backups && chmod 700 /root/backups`.
- Comprueba antes que `docker ps -qf name='^db-'` devuelve **un solo** contenedor, el de Zona Gol. Coolify tiene su propia base (`coolify-db`) y el filtro no debe tomarla.
- Este volcado solo cubre la base de datos. Los archivos subidos están en el volumen `media_public` (y `media_private` para los documentos de identidad).
- Copia los respaldos fuera del VPS.
- La restauración y el simulacro están en [`docs/operations/OPERACION_Y_SOPORTE.md`](../docs/operations/OPERACION_Y_SOPORTE.md).

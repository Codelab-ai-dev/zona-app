# Zona Gol en Docker

Todo el sistema corre en contenedores:

| Servicio | Qué hace |
| --- | --- |
| `web` | Caddy: sirve la web (React), las imágenes públicas en `/media` y hace de proxy de `/api` hacia la API. |
| `api` | API en Go. Aplica las migraciones al arrancar. |
| `db` | PostgreSQL 16 con pgvector. |

Los datos viven en volúmenes de Docker: `pgdata` (base de datos), `media_public` (logos y fotos) y `media_private` (documentos de identidad; Caddy no lo monta, solo se descargan con enlaces firmados de la API).

## Arrancar

```sh
make up                                  # la primera vez crea deploy/.env con secretos aleatorios
make admin EMAIL=tu@correo.com NAME="Tu nombre"   # crea el super admin (pide la contraseña)
```

Abre http://localhost:8088 e inicia sesión.

### Datos de demostración (opcional)

```sh
make seed
```

Crea dos ligas independientes con jugadores y partidos, y una jornada programada para hoy en cada una: la Liga Demo Zona Gol (6 equipos; cuentas `liga@zonagol.local` y `equipo@zonagol.local`) y la Liga Ensayo B (4 equipos; cuentas `liga-b@zonagol.local` y `equipo-b@zonagol.local`), más `superadmin@zonagol.local`. Todas usan la contraseña `SEED_PASSWORD` de `deploy/.env`. Si una liga ya existe la deja como está, así que en una instalación previa solo agrega la Liga Ensayo B. El ensayo de jornada que usa estos datos está en [`docs/operations/ENSAYO_JORNADA.md`](../docs/operations/ENSAYO_JORNADA.md).

## Comandos

| Comando | Para qué |
| --- | --- |
| `make up` | Compila y arranca (o actualiza tras cambios en el código). |
| `make logs` | Logs de la API y de Caddy. Los correos de recuperación de contraseña aparecen aquí mientras no haya SMTP. |
| `make ps` | Estado de los contenedores. |
| `make down` | Detiene todo (los datos se conservan). |
| `make backup` | Copia la base de datos y los archivos subidos en `backups/<fecha>/`. |
| `make restore FROM=backups/<fecha>` | **Reemplaza** los datos actuales por una copia (pide confirmación y verifica que no esté dañada). |
| `make drill` | Simulacro: descarga la copia cifrada externa más reciente y la restaura en un stack aislado (`zona-drill`), sin tocar el de `make up`. Ver `docs/operations/OPERACION_Y_SOPORTE.md` §4.2. |
| `make reset` | Detiene todo y **borra** la base de datos y los archivos. |
| `make mcp-up` / `make mcp-down` / `make mcp-logs` | Servidor MCP para clientes de IA (#50). Apagado por defecto: requiere `MCP_PUBLIC=true` en `deploy/.env`. |

## Copias de seguridad

`make backup` guarda en `backups/<fecha>/` un volcado de la base (`db.dump`), los archivos públicos y los privados (`.tar.gz`) y sus sumas SHA-256. Contienen datos personales (incluidos documentos de identidad): se crean con permisos solo para tu usuario, `backups/` no se sube a git, y conviene guardar una copia fuera de esta máquina. La rutina de respaldo, el simulacro de restauración y el procedimiento de soporte están en [`docs/operations/OPERACION_Y_SOPORTE.md`](../docs/operations/OPERACION_Y_SOPORTE.md).

## Integraciones opcionales

Se activan añadiendo sus variables a `deploy/.env` (lista completa en `backend/.env.example`): `SMTP_*` (correo), `KAPSO_*` (WhatsApp), `MUX_*` (video), `LLM_*` y `OPENAI_API_KEY` (asistente IA). Sin ellas, esas funciones quedan desactivadas y el resto funciona.

**Zona Play está diferido y apagado por defecto.** Sin `PLAY_ENABLED=true`, la API no monta `/api/v1/play/*`: todas esas rutas responden 404, incluido el webhook de Mux, y el arranque lo indica en el log con `module disabled: play`. La web tampoco muestra Play, salvo que se compile con `VITE_PLAY_ENABLED=true` (argumento de build de `web/Dockerfile`). No los actives hasta resolver #38, #39 y #40. Las tablas de Play no se tocan.

## Servidor MCP (clientes de IA)

El servicio `mcp` da acceso de solo lectura a los datos públicos de Zona Gol a clientes de IA compatibles con MCP. **Está apagado**: `make up` no lo arranca y Caddy responde 404 en `/mcp` mientras `MCP_PUBLIC` no sea `true`. Activarlo, desactivarlo, monitorearlo y el checklist de seguridad están en [`docs/architecture/ZONA_MCP.md`](../docs/architecture/ZONA_MCP.md).

## Más adelante: VPS

Con Coolify (por ejemplo el VPS de Hostinger con Coolify preinstalado), sigue [`COOLIFY.md`](COOLIFY.md). Sin Coolify:

El mismo stack sirve en producción. En `deploy/.env`: `APP_ENV=production`, `APP_URL=https://tu-dominio`, `SITE_ADDRESS=tu-dominio`, `HTTP_BIND=0.0.0.0:80`, `CORS_ALLOWED_ORIGINS=https://tu-dominio`, `SMTP_*`, y añade `"443:443"` a `web.ports`. Caddy obtiene el certificado TLS solo. Programa `make backup` (por ejemplo con cron) y copia `backups/` fuera del servidor.

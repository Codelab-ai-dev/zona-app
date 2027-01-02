# Operación y soporte de Zona Gol

Procedimientos para operar las ligas desde enero de 2027 (issue #41): cómo corregir los errores más comunes de una jornada, cómo respaldar y restaurar los datos, y cómo atender una incidencia. **Zona Play no forma parte de la operación de enero.**

Los comandos `make` se ejecutan en la raíz del repositorio, en el servidor donde corre el stack de `deploy/` (ver `deploy/README.md`).

## 1. Responsables

Llenar antes del primer ensayo con las ligas:

| Función | Persona | Contacto | Horario |
|---|---|---|---|
| Soporte técnico (primer contacto) | | | Días de jornada: desde 1 h antes del primer partido hasta 2 h después del último |
| Respaldo técnico (accede al servidor) | | | |
| Recibe las alertas automáticas (5.6) | | | Todos los días |
| Responsable Liga A | | | |
| Responsable Liga B | | | |

## 2. Antes de cada jornada

- [ ] `curl -fsS https://<dominio>/healthz` responde `{"status":"ok"}`. Si responde HTML, falta la ruta `/healthz` de Caddy: redespliega `web`.
- [ ] Los monitores de 5.6 están en verde y no hay alertas abiertas.
- [ ] `make ps`: `db`, `api` y `web` aparecen `running (healthy)`.
- [ ] `make backup` del día, con una copia fuera del servidor (ver 4.1).
- [ ] La jornada está **publicada** (en **Calendario**) y los partidos tienen fecha, hora y cancha.
- [ ] Quien opera el escáner en cada cancha puede iniciar sesión en la app móvil.
- [ ] Espacio en disco suficiente: `df -h` (los respaldos crecen con fotos y documentos).

## 3. Errores operativos y cómo corregirlos

Primero corrige desde la web o la app. Los procedimientos SQL de la sección 3.2 son solo para el respaldo técnico, siempre después de un `make backup`.

### 3.1 Desde la web o la app

| Situación | Qué hacer | Qué pasa después |
|---|---|---|
| **Resultado mal capturado** (marcador, goleador o tarjeta) | Vuelve a capturar el resultado completo del mismo partido: web **Resultados** o app **Registrar Resultado**. | Se reemplazan goles, tarjetas e incidentes del partido, y se recalculan la tabla del torneo y las estadísticas de jugadores. Las suspensiones automáticas por roja que **aún no se cumplieron** se rehacen; las que ya llevan partidos cumplidos se conservan y deben revisarse en **Suspensiones**. |
| **Partido pospuesto** | En **Calendario**, cambia la fecha u hora del partido. | Sigue programado en la nueva fecha. |
| **Resultado capturado en el partido equivocado** (o partido finalizado por error) | Web: **Calendario** → **Más acciones** (⋯) del partido finalizado → **Reabrir partido**. Escribe el motivo y marca la casilla de confirmación. Después captura el resultado en el partido correcto. | El partido vuelve a "Programado" 0-0. Se borran sus goles, tarjetas e incidentes y se recalculan la tabla y las estadísticas. Las suspensiones por roja aún no cumplidas se borran y las ya en cumplimiento se conservan. Las multas automáticas sin pagar se cancelan y las pagadas se conservan (la web avisa cuántas). La asistencia y el acta se conservan. Queda registrado quién, cuándo y por qué (consulta en 3.2). Solo en la web; la app no tiene este botón. |
| **Partido cancelado** | Web: **Calendario** → **Más acciones** (⋯) del partido → **Cancelar partido**. App: detalle del partido → **Cancelar partido**. Para deshacerlo, **Reactivar partido** en el mismo lugar. | El partido queda "Cancelado" sin borrarse; al reactivarlo vuelve a "Programado" con su fecha y hora. Un partido **finalizado** no se puede cancelar ni reactivar (la web muestra el motivo); si se finalizó por error, **Reabrir partido**. |
| **Fixture mal generado** | En **Calendario**, **Eliminar jornada** (una jornada) o **Eliminar Calendario** (todo el torneo). Después, vuelve a generarlo en **Jornadas**, revisando primero la vista previa. | Se borran también los partidos ya finalizados de esa jornada o calendario, y la tabla se recalcula. Antes, haz `make backup`. |
| **Equipo con puntos que no cuadran por una sanción administrativa** | **Posiciones** → ajuste manual del equipo, con un motivo. | El ajuste queda registrado con su motivo y se muestra en la tabla. |
| **Liguilla: empate en eliminatoria** | Al capturar el resultado, llena **Penales** (web). A partido único, si el marcador quedó empatado; a ida y vuelta, en la vuelta si el global quedó empatado. Sin gol de visitante. | El ganador pasa solo a la siguiente ronda: el partido se crea cuando se definen los dos cruces que lo alimentan, y los perdedores de semifinal van al tercer lugar. Si la siguiente ronda ya se jugó, no se puede cambiar al ganador (primero corrige o reabre ese partido). La app móvil todavía no captura penales. |
| **Suspensión por acumulación de amarillas** | Apagada por defecto. Web: **Suspensiones** → **Reglas de suspensión automática** → elige el torneo, activa la regla y define cada cuántas amarillas y cuántos partidos. | Al capturar un resultado, el jugador que llega a 2N, 3N… amarillas en el torneo recibe la suspensión. No cuentan las amarillas de un partido en el que el mismo jugador fue expulsado. La regla aplica a los resultados capturados desde que se activa. |
| **Suspensión: ¿cuándo se cumple?** | Nada: se cumple sola. Cada partido **finalizado** del equipo del jugador posterior al partido de la sanción (del mismo torneo, si la suspensión es de un torneo) cuenta un partido; al llegar al total pasa a "cumplida". | Si ese partido se reabre o se borra, el partido se descuenta y la suspensión vuelve a estar activa. Una suspensión que el admin dio por cumplida a mano no se reactiva. |
| **Suspensión incorrecta** | **Suspensiones** → cancelar o dar por cumplida. | Deja de impedir que el jugador juegue. |
| **Jugador en el equipo equivocado o dado de baja** | Desactiva al jugador y regístralo en el equipo correcto. | Su historial queda en el equipo original. |
| **Escaneo duplicado** | Nada: la app avisa que ya tiene asistencia y no se duplica. | |
| **Asistencia registrada a un jugador equivocado** | Web: **Calendario** → **Más acciones** (⋯) → **Asistencia** → botón de borrar junto al jugador. Escribe el motivo y confirma. | Se quitan sus registros QR y facial de ese partido y deja de contar como presente. Solo en partidos no finalizados: si ya finalizó, reábrelo primero. Queda registrado (consulta en 3.2). |
| **No deja registrar asistencia: "partido cerrado"** | El partido ya está finalizado o cancelado. Si está cancelado por error, **Reactivar partido** (fila "Partido cancelado"). Si está finalizado por error, **Reabrir partido** (fila "Resultado capturado en el partido equivocado"). | |
| **Usuario no puede entrar: "Demasiadas solicitudes"** | Esperar un minuto. Tras 5 intentos fallidos seguidos se admite un intento cada 12 segundos por dispositivo y correo. | El límite se reinicia al entrar bien. |
| **Usuario olvidó su contraseña** | Pantalla de inicio de sesión → **¿Olvidaste tu contraseña?** | Llega un enlace válido por 1 hora. Requiere SMTP configurado; en desarrollo el enlace solo queda en los logs. Para un super admin, `make admin EMAIL=...` también fija una contraseña nueva. |
| **Cuenta desactivada** | Super admin, web: **Usuarios** → botón **Reactivar usuario** de la cuenta inactiva. | La cuenta vuelve a entrar con su contraseña de siempre. |
| **App móvil: "Tu sesión expiró"** | Volver a iniciar sesión. | La sesión dura 30 días sin uso o hasta cerrar sesión. |
| **App móvil no carga datos** | Revisa `/healthz` y que el teléfono tenga internet. | Si `/healthz` falla, es incidencia S1 (sección 5). |

### 3.2 Procedimientos SQL (solo respaldo técnico)

Reglas para cualquier cambio directo en la base:

1. `make backup` antes de cualquier cambio.
2. Dos personas: una ejecuta y otra revisa los IDs.
3. Primero, `SELECT` para confirmar que los IDs son los correctos.
4. Registra el cambio en el issue de la incidencia.

Para abrir la consola de la base:

```sh
docker-compose -f deploy/compose.yml --env-file deploy/.env exec db psql -U zona -d zona
```

En hosts con Docker Compose v2 usa `docker compose` (con espacio).

Las correcciones frecuentes de jornada ya tienen botón (3.1). Si aun así hace falta SQL para un caso no previsto, sigue las reglas de arriba y deja el motivo en el issue.

**Consultar las correcciones registradas** (reabrir partido y borrar asistencia), solo lectura:

```sql
SELECT a.created_at, a.action, a.reason, u.email AS quien, a.match_id, a.details
FROM public.match_audit_log a
LEFT JOIN public.users u ON u.id = a.actor_id
WHERE a.league_id = '<LEAGUE_ID>'
ORDER BY a.created_at DESC
LIMIT 50;
```

`details` guarda el resultado anterior (marcador, goles, tarjetas e incidentes) en el caso de reabrir, y los registros borrados en el de asistencia.

Si un `DELETE` o un `UPDATE` afecta un número de filas distinto del esperado, ejecuta `ROLLBACK;` en lugar de `COMMIT;`.

## 4. Respaldo y restauración

### 4.1 Rutina de respaldo

`make backup` guarda en `backups/<fecha-hora>/`:

- `db.dump`: base completa en formato `pg_dump` custom.
- `media_public.tar.gz`: logos y fotos.
- `media_private.tar.gz`: documentos de identidad (sensibles).
- `SHA256SUMS`: sumas de verificación.

Contienen datos personales. Los permisos son solo para el usuario y `backups/` no se sube a git.

| Cuándo | Qué |
|---|---|
| Diario, de madrugada | `make backup` por cron. |
| Antes de cada jornada | `make backup` manual (sección 2). |
| Antes de cada despliegue o cambio de versión | `make backup`: es el punto de retorno si la versión nueva falla (ver 5.4). |
| Después de cada respaldo | Copia cifrada fuera del servidor, automática en producción (`coolify-offsite.sh`, ver [`deploy/COOLIFY.md`](../../deploy/COOLIFY.md#copia-fuera-del-vps)). Se conserva al menos 30 días fuera y 14 en el servidor. |

Ejemplo de cron. Ajusta la ruta y el usuario; `make` debe encontrar `docker` en el `PATH`:

```cron
30 3 * * * cd /srv/zona-app && make backup >> /var/log/zona-backup.log 2>&1
```

### 4.2 Simulacro de restauración

Hazlo **antes de la primera jornada oficial** y luego cada mes, siempre **desde la copia externa**: es la que queda si se pierde el servidor. **Nunca en producción.** Usa tu equipo o una VM con Docker y este repositorio.

El simulacro mide dos cosas:
- **Tiempo de restauración (RTO observado):** cuánto tarda volver a tener el servicio con los datos.
- **Antigüedad de la copia (RPO observado):** cuántas horas de datos se perderían si se restaurara esa copia.

1. **rclone desde el gestor de contraseñas.** En el equipo de simulacro, configura los remotos `zona-b2` y `zona-offsite` como en [`deploy/COOLIFY.md`](../../deploy/COOLIFY.md#copia-fuera-del-vps), escribiendo las contraseñas guardadas en el gestor. **No copies `rclone.conf` del VPS:** así compruebas que esas contraseñas descifran los respaldos. Usa una clave de B2 de solo lectura para el simulacro.
2. **Restauración:** `make env` (si no existe `deploy/.env`) y luego:

   ```sh
   deploy/restore-drill.sh                    # la copia más reciente
   deploy/restore-drill.sh 20270105-093000    # una copia concreta
   ```

   El script descarga y descifra la copia, verifica las sumas y la restaura en un stack aislado (`zona-drill`, web en `http://127.0.0.1:18088`, API en `127.0.0.1:18080`). **No toca** el stack de `make up`. Se niega a correr si `deploy/.env` dice `APP_ENV=production`.
3. **Comprobaciones automáticas** (el script las imprime con ✓/✗): `/healthz`, número de ligas, usuarios y partidos finalizados, versión de migraciones, archivos públicos y privados, y que la web sirva un logo.
4. **Comprobaciones manuales** en `http://127.0.0.1:18088`:
   - [ ] Un admin de cada liga inicia sesión en la web.
   - [ ] La tabla, los goleadores y la última jornada coinciden con producción a la hora del respaldo.
   - [ ] Se ven el logo de una liga y la foto de un jugador (archivos públicos).
   - [ ] Un documento de identidad se puede abrir desde **Verificación** (archivos privados).
   - [ ] La app móvil, apuntando al equipo de simulacro, inicia sesión y ve la jornada.
5. **Registro:** copia la fila que imprime el script, completa la verificación manual y el responsable. No anotes datos personales.
6. **Limpieza:** ejecuta el comando que imprime el script al final. Borra el stack del simulacro y la copia descargada, que contiene datos personales.

| Fecha | Respaldo usado | Tamaño | Antigüedad de la copia | Tiempo de restauración | Verificación | Responsable |
|---|---|---|---|---|---|---|
| 2026-12-31 | El más reciente de B2 (`20261231-211112`) | 3.4 MB | < 1 h | No registrado | Automática 5/5 y manual completa, según lo reportado; cifras exactas no capturadas. rclone configurado desde el gestor con la clave de solo lectura. | Responsable de operación |
| | | | | | | |

Si falla el descifrado (`Skipping undecryptable dir name` o "no backups found"), las contraseñas del gestor no coinciden con las del VPS: **corrígelo antes de la siguiente jornada**, porque significa que hoy no hay copia externa recuperable.

**Comprobado durante la preparación de esta guía:** un `pg_dump --format=custom --no-owner` de una base con las dos ligas de ensayo, restaurado con `pg_restore --no-owner --exit-on-error` en una base vacía de PostgreSQL 16 con pgvector, conservó cuentas, ligas, equipos, jugadores, partidos, estadísticas y la versión de migraciones. El recorrido completo de `restore-drill.sh` (copia cifrada → descarga → restauración aislada → comprobaciones) se probó con un remoto cifrado local. El 2026-12-31 se hizo el primer simulacro con el bucket real y un respaldo de producción (fila de la tabla). En el siguiente, copia la fila que imprime el script para dejar el tiempo y la antigüedad exactos.

## 5. Procedimiento de soporte

### 5.1 Recibir la incidencia

Pide siempre:

- Liga, cuenta (correo) y dispositivo (web o app; modelo de teléfono).
- Qué intentaba hacer, a qué hora y en qué pantalla.
- El mensaje que vio y una captura. Si el mensaje termina en **"(Código: …)"**, pide ese código: es el `request_id` de la petición que falló (sección 5.3).
- El partido, equipo o jugador afectado.

### 5.2 Severidad

| Nivel | Ejemplo | Respuesta |
|---|---|---|
| **S1: jornada detenida** | Nadie puede entrar, `/healthz` falla, no se registran resultados ni asistencia en ninguna cancha. | Inmediata. Avisar a los responsables de liga y aplicar el plan B (5.5). |
| **S2: una liga o cancha afectada** | Un admin no puede capturar resultados; el escáner falla en un teléfono. | Durante la jornada. |
| **S3: dato incorrecto o molestia** | Un goleador mal asignado; un nombre mal escrito. | Corregir con la sección 3 después de la jornada. |
| **Seguridad** | Alguien ve o modifica datos de otra liga; se expone un documento. | Tratar como S1: cambiar contraseñas afectadas, revisar logs y abrir un issue privado. |

### 5.3 Diagnóstico

1. `curl -fsS https://<dominio>/healthz` y `make ps`.
2. `make logs`. Cada petición deja una línea `http request` con método, ruta, estado, duración y `request_id`, y los errores 5xx dejan además una línea `request failed` con la causa y el **mismo** `request_id`.
   - **Con código** (los errores 5xx en la web y la app terminan en "(Código: k7m2p9x4qa)"): búscalo directamente.

     ```sh
     docker-compose -f deploy/compose.yml --env-file deploy/.env logs --no-color api | grep k7m2p9x4qa
     ```

     Salen las dos líneas: la del acceso (ruta, estado, duración) y la de la causa.
   - **Sin código** (errores 4xx, o una captura sin el mensaje completo): busca por la hora y la ruta que reportó el usuario.
   - Cada respuesta de la API trae el código en el encabezado `X-Request-Id`, y las de error también en `error.request_id`. Lo genera el servidor: los 10 caracteres no incluyen `0`, `o`, `1`, `l` ni `i`, para que se puedan dictar. El servidor ignora el que mande un cliente.
3. Reproduce en un entorno local con `make seed` (ver `docs/operations/ENSAYO_JORNADA.md`) antes de tocar producción.
4. Corrige desde la web o la app (sección 3.1). SQL solo con la sección 3.2.
5. Abre un issue en GitHub con la información de 5.1, la causa y lo que se hizo. Sin contraseñas, tokens ni documentos.

### 5.4 Revertir un despliegue

1. Vuelve a desplegar el commit o la imagen anterior (`git checkout <commit-anterior>` y `make up`).
2. Las migraciones **no se revierten solas.** Si la versión fallida aplicó una migración que rompe la anterior, restaura el respaldo previo al despliegue con `make restore`. Se pierde lo capturado desde ese respaldo: anótalo para volver a capturarlo.
3. Desde ~21 de diciembre no se despliegan cambios estructurales de alto riesgo (`docs/roadmap/ZONA_OS_2027.md`).

### 5.5 Plan B en cancha

Si el sistema no está disponible durante una jornada:

- Asistencia y resultado en papel: cédula arbitral con los mismos datos que pide la app (jugadores presentes, goles con minuto, tarjetas).
- Al volver el servicio, capturar los resultados desde la web. La asistencia QR no se puede registrar después de finalizar el partido; anota en las observaciones del resultado quiénes asistieron.
- Avisar a los responsables de liga cuando el servicio vuelva.

### 5.6 Alertas automáticas

Configuración en [`deploy/COOLIFY.md`](../../deploy/COOLIFY.md#monitoreo-y-alertas). Las recibe la persona de la sección 1.

| Alerta | Qué significa | Qué hacer |
|---|---|---|
| **Web** caída | El sitio no responde | Tratar como S1 en día de jornada (5.2). Revisa el estado del VPS y de los servicios en Coolify, y el log de `web`. |
| **API y base** caída (`/healthz` 502 o 503) | 502: la API no responde. 503: la base no responde | Log de `api` y `db` en Coolify (5.3). Si es tras un despliegue, revertir (5.4). |
| **Respaldo nocturno** fallido | El respaldo o la copia externa terminaron con error. El aviso trae las últimas líneas | `tail -20 /var/log/zona-backup.log` en el VPS. Corrige y ejecuta `/root/zona-monitor.sh nightly` a mano. |
| **Respaldo nocturno** sin aviso | El cron no corrió o el VPS estaba apagado a las 9:30 UTC | `crontab -l` y `systemctl status cron`. Ejecuta `nightly` a mano. |
| **Disco** al límite | `/` o el directorio de Docker al 80 % o más | `df -h`, `du -sh /root/backups`, `docker system df`. Si los respaldos locales ocupan demasiado, baja `KEEP_DAYS`: la copia externa conserva el historial. |
| **Disco** sin aviso | El VPS no reporta desde hace más de una hora | Revisa si el VPS está encendido (panel de Hostinger) y si responde por SSH. |

Registro de pruebas y alertas reales:

| Fecha | Alerta | Prueba o real | Recibida (hora, canal) | Atendió | Notas |
|---|---|---|---|---|---|
| 2027-01-02 | Respaldo nocturno fallido (Healthchecks.io) | Prueba: `ZONA_OFFSITE=/bin/false … nightly`, 01:21 UTC | Sí, correo | Responsable de operación | `exit=1`; hora exacta de llegada no anotada |
| 2027-01-02 | Respaldo nocturno recuperado | Prueba: `nightly`, 01:22 UTC | Sí, correo | Responsable de operación | `offsite ok 20270102-012215` |
| 2027-01-02 | Disco al límite | Prueba: `DISK_LIMIT=1 … disk`, 01:23 UTC | Sí, correo | Responsable de operación | `exit=1`; la siguiente corrida recuperó el check |
| 2027-01-02 | Disco recuperado | Prueba: `disk`, 01:23 UTC | Sí, correo | Responsable de operación | |
| 2027-01-02 | Sitio caído (UptimeRobot) | Prueba: **Stop** de la aplicación en Coolify a las 19:25 (hora de México) y luego **Start** | Sí: caída registrada a las 19:26, **alrededor de 1 minuto** después; aviso de recuperación también recibido | Responsable de operación | Cumple el objetivo de 5 minutos o menos |
| | | | | | |


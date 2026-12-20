/**
 * Printable player / staff credential, shared by the team owner's single
 * credential and the league admin's "Imprimir Credenciales" of a whole team.
 * Same design as the on-screen card (344 x 217 px), zoomed to the real CR80
 * size: 85.6 x 53.98 mm = 323.5 px at 96 dpi.
 */

export interface CredentialCardData {
  id: string
  name: string
  position: string
  /** Omitted for coaching staff. */
  jerseyNumber?: number | string
  photo?: string
  teamName: string
  teamLogo?: string
  /** Serialized QR <svg>. */
  qrSvg: string
  /** Line under the team name; coaching staff use "CUERPO TÉCNICO". */
  badge?: string
}

export function escapeHtml(value: string | number): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

/** Only http(s), root-relative and data images may be printed. */
function safeUrl(url: string | undefined): string {
  return url && /^(https?:|data:image\/|\/)/i.test(url) ? escapeHtml(url) : ''
}

export const CREDENTIAL_CSS = `
* { box-sizing: border-box; }
body {
  margin: 0;
  padding: 20px;
  font-family: Inter, Arial, sans-serif;
  background: white;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.sheet { display: flex; flex-wrap: wrap; justify-content: center; gap: 4mm; }
.credential {
  zoom: 0.9404;
  position: relative;
  width: 344px;
  height: 217px;
  border-radius: 14px;
  overflow: hidden;
  background: #0B1220;
  color: #ffffff;
  display: flex;
  flex-direction: column;
  break-inside: avoid;
  page-break-inside: avoid;
}
.stripes {
  position: absolute;
  inset: 0;
  background: linear-gradient(115deg, transparent 58%, rgba(163,255,18,0.10) 58%, rgba(163,255,18,0.10) 64%, transparent 64%, transparent 69%, rgba(163,255,18,0.06) 69%, rgba(163,255,18,0.06) 75%, transparent 75%);
}
.display { font-family: Montserrat, Inter, Arial, sans-serif; font-weight: 800; }
.header { position: relative; display: flex; align-items: center; gap: 10px; padding: 12px 12px 0; }
.crest {
  width: 36px; height: 36px; flex-shrink: 0; padding: 3px; border-radius: 8px;
  background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12);
  display: flex; align-items: center; justify-content: center; overflow: hidden;
}
.crest img { width: 100%; height: 100%; object-fit: contain; }
.crest span { font-size: 11px; color: #A3FF12; }
.team { min-width: 0; flex: 1; }
.team-name { margin: 0; font-size: 13px; line-height: 1.2; letter-spacing: 0.03em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.badge { margin: 0; font-size: 8.5px; font-weight: 700; letter-spacing: 0.18em; color: #A3FF12; }
.brand { height: 24px; width: auto; flex-shrink: 0; }
.content { position: relative; flex: 1; display: flex; align-items: center; gap: 12px; padding: 0 12px; }
.player-photo {
  width: 62px; height: 78px; flex-shrink: 0; border-radius: 6px; overflow: hidden;
  background: #1E293B; border: 1px solid rgba(255,255,255,0.15);
  display: flex; align-items: center; justify-content: center;
}
.player-photo img { width: 100%; height: 100%; object-fit: cover; }
.player-photo span { font-size: 14px; color: #CBD5E1; }
.player-info { min-width: 0; flex: 1; }
.player-name {
  margin: 0; font-size: 14px; line-height: 1.2;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}
.player-position { margin: 2px 0 0; font-size: 11px; font-weight: 500; color: rgba(255,255,255,0.65); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.jersey { margin: 6px 0 0; display: flex; align-items: baseline; gap: 4px; }
.jersey small { font-size: 9px; font-weight: 700; letter-spacing: 0.05em; color: rgba(255,255,255,0.5); }
.jersey-number { font-size: 26px; line-height: 1; color: #A3FF12; }
.qr-container { flex-shrink: 0; background: white; border-radius: 6px; padding: 6px; width: 96px; height: 96px; }
.qr-container svg { width: 84px; height: 84px; display: block; }
.footer {
  position: relative; margin-top: 8px; height: 22px; padding: 0 12px;
  display: flex; align-items: center; justify-content: space-between;
  background: #A3FF12; color: #0B1220;
  font-size: 9px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase;
}
@media print {
  @page { margin: 10mm; }
  body { padding: 0; }
}
`

export function credentialCardHtml(card: CredentialCardData): string {
  const name = escapeHtml(card.name)
  const photo = safeUrl(card.photo)
  const logo = safeUrl(card.teamLogo)
  const photoHtml = photo ? `<img src="${photo}" alt="${name}" />` : `<span class="display">${escapeHtml(initialsOf(card.name))}</span>`
  const logoHtml = logo
    ? `<img src="${logo}" alt="Logo ${escapeHtml(card.teamName)}" />`
    : `<span class="display">${escapeHtml(initialsOf(card.teamName))}</span>`
  const jersey =
    card.jerseyNumber === undefined
      ? ''
      : `<p class="jersey"><small>NO.</small><span class="jersey-number display">${escapeHtml(card.jerseyNumber)}</span></p>`
  const brand = `${window.location.origin}/brand/zona-gol-simbolo.svg`

  return `<div class="credential">
  <div class="stripes"></div>
  <div class="header">
    <div class="crest">${logoHtml}</div>
    <div class="team">
      <h3 class="team-name display">${escapeHtml(card.teamName.toUpperCase())}</h3>
      <p class="badge">${escapeHtml(card.badge ?? 'CREDENCIAL OFICIAL')}</p>
    </div>
    <img class="brand" src="${brand}" alt="Zona Gol" />
  </div>
  <div class="content">
    <div class="player-photo">${photoHtml}</div>
    <div class="player-info">
      <h4 class="player-name display">${name}</h4>
      <p class="player-position">${escapeHtml(card.position)}</p>
      ${jersey}
    </div>
    <div class="qr-container">${card.qrSvg}</div>
  </div>
  <div class="footer">
    <span>ID: ${escapeHtml(card.id.slice(-8).toUpperCase())}</span>
    <span>ZONA GOL</span>
  </div>
</div>`
}

/** Full print document with one or more cards. */
export function credentialsDocument(title: string, cards: CredentialCardData[]): string {
  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(title)}</title>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400..700&family=Montserrat:wght@600..800&display=block" />
    <style>${CREDENTIAL_CSS}</style>
  </head>
  <body><div class="sheet">${cards.map(credentialCardHtml).join('')}</div></body>
</html>`
}

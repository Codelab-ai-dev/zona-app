import { credentialsDocument } from '@/lib/credential-card'

import type { CoachingStaff, Player, Team, TeamPlayerStats } from '../types'

/** Escape every user-provided string before it goes into print HTML. */
export function escapeHtml(value: string | number): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function initialsOf(name: string): string {
  return name.split(/\s+/).filter(Boolean).map((w) => w[0]).join('').toUpperCase().slice(0, 2)
}

/** Only http(s) and data images may be printed. */
function safeUrl(url: string | undefined): string {
  return url && /^(https?:|data:image\/|\/)/i.test(url) ? escapeHtml(url) : ''
}

const cell = 'padding:7px 8px;border-bottom:1px solid #E2E8F0;text-align:center;font-size:12px;'

function avatar(name: string, photo: string | undefined): string {
  const src = safeUrl(photo)
  const base = 'width:30px;height:30px;border-radius:50%;flex-shrink:0;'
  return src
    ? `<img src="${src}" alt="${escapeHtml(name)}" style="${base}object-fit:cover;border:1px solid #E2E8F0;" />`
    : `<div style="${base}background:#F1F5F9;border:1px solid #E2E8F0;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;color:#475569;">${escapeHtml(initialsOf(name))}</div>`
}

// White page for printing; Zona Gol only in the type, the dark brand plate
// and the #A3FF12 accent bars (never as text color: it has no contrast on white).
const ROSTER_CSS = `
@page { size: A4; margin: 14mm; }
* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: Inter, Arial, sans-serif; background: white; color: #0B1220; padding: 20px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.display { font-family: Montserrat, Inter, Arial, sans-serif; font-weight: 800; }
.header { display: flex; align-items: center; gap: 14px; padding-bottom: 14px; }
.crest { width: 56px; height: 56px; flex-shrink: 0; border-radius: 12px; border: 1px solid #E2E8F0; padding: 5px; display: flex; align-items: center; justify-content: center; }
.crest img { width: 100%; height: 100%; object-fit: contain; }
.crest span { font-size: 18px; color: #0B1220; }
.title { flex: 1; min-width: 0; }
.eyebrow { font-size: 10px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; color: #64748B; }
.title h1 { font-size: 24px; line-height: 1.15; margin-top: 2px; }
.title p { font-size: 12px; color: #64748B; margin-top: 3px; }
.brand { flex-shrink: 0; background: #0B1220; border-radius: 10px; padding: 8px 12px; display: flex; align-items: center; }
.brand img { height: 22px; width: auto; display: block; }
.accent { height: 4px; border-radius: 2px; background: linear-gradient(90deg, #A3FF12 0%, #A3FF12 30%, #0B1220 30%); margin-bottom: 20px; }
.stats { display: flex; gap: 8px; margin-bottom: 20px; }
.stat { flex: 1; border: 1px solid #E2E8F0; border-radius: 10px; padding: 8px 10px; }
.stat b { display: block; font-family: Montserrat, Inter, Arial, sans-serif; font-weight: 800; font-size: 18px; line-height: 1.1; }
.stat span { font-size: 9.5px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: #64748B; }
.section { margin-bottom: 22px; }
.section-title { display: flex; align-items: center; gap: 8px; font-size: 14px; margin-bottom: 8px; }
.section-title::before { content: ''; width: 4px; height: 16px; border-radius: 2px; background: #A3FF12; }
.section-title small { font-family: Inter, Arial, sans-serif; font-size: 11px; font-weight: 600; color: #64748B; }
table { width: 100%; border-collapse: collapse; }
th { padding: 7px 8px; text-align: center; font-size: 10px; font-weight: 700; letter-spacing: 0.06em; color: #64748B; text-transform: uppercase; border-bottom: 2px solid #0B1220; }
th.left { text-align: left; }
tbody tr:nth-child(even) td { background: #F8FAFC; }
.num { display: inline-flex; min-width: 26px; height: 22px; padding: 0 6px; border-radius: 6px; background: #0B1220; color: #ffffff; align-items: center; justify-content: center; font-family: Montserrat, Inter, Arial, sans-serif; font-weight: 800; font-size: 11px; }
.card { display: inline-block; width: 8px; height: 11px; border-radius: 2px; margin-right: 4px; vertical-align: -1px; }
.footer { margin-top: 28px; padding-top: 10px; border-top: 1px solid #E2E8F0; display: flex; justify-content: space-between; font-size: 10px; color: #94A3B8; }
@media print { body { padding: 0; } .section { break-inside: avoid; } }
`

/** Printable roster: players with stats and coaching staff. */
export function buildRosterHtml(opts: {
  team: Team
  players: TeamPlayerStats[]
  staff: CoachingStaff[]
  date?: Date
}): string {
  const { team, players, staff } = opts
  const date = (opts.date ?? new Date()).toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' })
  const logo = safeUrl(team.logo)
  const sum = (key: 'goals' | 'assists' | 'yellow_cards' | 'red_cards') => players.reduce((t, p) => t + p[key], 0)
  const brand = `${window.location.origin}/brand/zona-gol-logo.svg`

  const playerRows = players
    .map(
      (p, i) => `<tr>
<td style="${cell}color:#94A3B8;">${i + 1}</td>
<td style="${cell}text-align:left;"><div style="display:flex;align-items:center;gap:8px;">${avatar(p.name, p.photo)}<span style="font-size:13px;font-weight:600;">${escapeHtml(p.name)}</span></div></td>
<td style="${cell}"><span class="num">${escapeHtml(p.jersey_number)}</span></td>
<td style="${cell}color:#475569;">${escapeHtml(p.position || '-')}</td>
<td style="${cell}">${p.matches_played}</td>
<td style="${cell}font-weight:700;">${p.goals}</td>
<td style="${cell}">${p.assists}</td>
<td style="${cell}"><span class="card" style="background:#EAB308;"></span>${p.yellow_cards}</td>
<td style="${cell}"><span class="card" style="background:#DC2626;"></span>${p.red_cards}</td>
</tr>`,
    )
    .join('')

  const staffRows = staff
    .map(
      (s, i) => `<tr>
<td style="${cell}color:#94A3B8;">${i + 1}</td>
<td style="${cell}text-align:left;"><div style="display:flex;align-items:center;gap:8px;">${avatar(s.name, s.photo)}<span style="font-size:13px;font-weight:600;">${escapeHtml(s.name)}</span></div></td>
<td style="${cell}text-align:left;color:#475569;">${escapeHtml(s.role || 'Staff')}</td>
</tr>`,
    )
    .join('')

  const stat = (value: number, label: string) => `<div class="stat"><b>${value}</b><span>${label}</span></div>`
  const stats = players.length
    ? `<div class="stats">${stat(players.length, 'Jugadores')}${stat(sum('goals'), 'Goles')}${stat(sum('assists'), 'Asistencias')}${stat(sum('yellow_cards'), 'Amarillas')}${stat(sum('red_cards'), 'Rojas')}</div>`
    : ''

  const playersSection = players.length
    ? `<div class="section"><h2 class="section-title display">Jugadores <small>${players.length}</small></h2>
<table><thead><tr><th style="width:30px;">#</th><th class="left">Jugador</th><th style="width:50px;">No.</th><th style="width:90px;">Posición</th><th style="width:40px;">PJ</th><th style="width:40px;">G</th><th style="width:40px;">A</th><th style="width:48px;">TA</th><th style="width:48px;">TR</th></tr></thead><tbody>${playerRows}</tbody></table></div>`
    : ''
  const staffSection = staff.length
    ? `<div class="section"><h2 class="section-title display">Cuerpo Técnico <small>${staff.length}</small></h2>
<table><thead><tr><th style="width:30px;">#</th><th class="left">Nombre</th><th class="left">Cargo</th></tr></thead><tbody>${staffRows}</tbody></table></div>`
    : ''

  const crest = logo
    ? `<img src="${logo}" alt="Logo ${escapeHtml(team.name)}" />`
    : `<span class="display">${escapeHtml(initialsOf(team.name))}</span>`

  return `<!DOCTYPE html><html><head><meta charset="utf-8" /><title>Plantilla - ${escapeHtml(team.name)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400..700&family=Montserrat:wght@600..800&display=block" />
<style>${ROSTER_CSS}</style></head><body>
<div class="header"><div class="crest">${crest}</div>
<div class="title"><p class="eyebrow">Plantilla oficial</p><h1 class="display">${escapeHtml(team.name)}</h1><p>Plantilla de equipo - ${escapeHtml(date)}</p></div>
<div class="brand"><img src="${brand}" alt="Zona Gol" /></div></div>
<div class="accent"></div>
${stats}${playersSection}${staffSection}
<div class="footer"><span>Zona Gol · Tu liga, siempre al día</span><span>${escapeHtml(date)}</span></div></body></html>`
}

/** Uppercase and strip accents, like the mobile apps' credential screen. */
function normalizeQrName(name: string): string {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
}

/** Same JSON the mobile apps generate and parse for player verification. */
export function buildPlayerQrPayload(player: Player, leagueId: string | undefined, now: Date = new Date()): string {
  return JSON.stringify({
    type: 'player_verification',
    player_id: player.id,
    player_name: normalizeQrName(player.name),
    team_id: player.team_id,
    jersey_number: player.jersey_number,
    ...(leagueId ? { league_id: leagueId } : {}),
    timestamp: now.toISOString(),
    version: '1.0',
  })
}

/** One printable document with every player's credential. `qrSvgs` is parallel to `players`. */
export function buildCredentialsHtml(opts: { team: Team; players: Player[]; qrSvgs: string[] }): string {
  const { team, players, qrSvgs } = opts
  return credentialsDocument(
    `Credenciales - ${team.name}`,
    players.map((p, i) => ({
      id: p.id,
      name: p.name,
      position: p.position,
      jerseyNumber: p.jersey_number,
      photo: p.photo,
      teamName: team.name,
      teamLogo: team.logo,
      qrSvg: qrSvgs[i] ?? '',
    })),
  )
}

/** Opens a print window with `html` and prints once loaded. Returns false if blocked. */
export function printHtml(html: string): boolean {
  const w = window.open('', '_blank')
  if (!w) return false
  w.document.write(html)
  w.document.close()
  w.onload = () => {
    w.print()
    w.close()
  }
  return true
}

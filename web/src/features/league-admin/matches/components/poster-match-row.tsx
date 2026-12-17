import type { MatchWithRelations } from '../types'

export const FONT_TITLE = "Impact, 'Arial Black', Gadget, sans-serif"
export const FONT_BODY = 'Verdana, Geneva, Tahoma, sans-serif'

function getTeamInitials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 3)
}

export function formatTime(time: string | undefined): string {
  if (!time) return '00:00'
  return time.substring(0, 5)
}

/** Crest stacked above the team name, so long names never push the crest out of line. */
function PosterTeam({ name, logo }: { name: string; logo?: string }) {
  return (
    <td style={{ width: '330px', verticalAlign: 'top', textAlign: 'center', padding: '16px 12px' }}>
      <div
        style={{
          width: '56px',
          height: '56px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxSizing: 'border-box',
          borderRadius: '50%',
          margin: '0 auto',
          overflow: 'hidden',
          background: 'rgba(197,155,44,0.15)',
          border: '2px solid rgba(197,155,44,0.35)',
          fontFamily: FONT_BODY,
          fontSize: '14px',
          fontWeight: 'bold',
          color: '#C59B2C',
        }}
      >
        {logo ? (
          <img
            src={logo}
            alt=""
            crossOrigin="anonymous"
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        ) : (
          getTeamInitials(name)
        )}
      </div>
      <div
        style={{
          marginTop: '10px',
          fontFamily: FONT_BODY,
          fontSize: '14px',
          fontWeight: 'bold',
          color: '#FFFFFF',
          lineHeight: '20px',
          letterSpacing: '0.5px',
          textTransform: 'uppercase',
          wordBreak: 'break-word',
        }}
      >
        {name}
      </div>
    </td>
  )
}

/** One match row of the poster (rendered to an image, so inline styles on purpose). */
export function PosterMatchRow({ match, index }: { match: MatchWithRelations; index: number }) {
  return (
    <table
      cellPadding="0"
      cellSpacing="0"
      style={{
        width: '100%',
        borderCollapse: 'collapse',
        marginBottom: '6px',
        background: index % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.06)',
        borderRadius: '10px',
        tableLayout: 'fixed',
        overflow: 'hidden',
      }}
    >
      <tbody>
        <tr>
          <PosterTeam name={match.home_team_name} logo={match.home_team_logo} />

          <td style={{ width: '160px', verticalAlign: 'middle', textAlign: 'center', padding: '10px 4px' }}>
            <div
              style={{
                fontFamily: FONT_BODY,
                fontSize: '11px',
                fontWeight: 'bold',
                color: '#0B0F1A',
                background: '#C59B2C',
                borderRadius: '12px',
                height: '24px',
                lineHeight: '24px',
                padding: '0 12px',
                display: 'inline-block',
                letterSpacing: '0.5px',
                textAlign: 'center',
              }}
            >
              {formatTime(match.match_time)}
            </div>
            <div
              style={{
                fontFamily: FONT_TITLE,
                fontSize: '20px',
                color: '#FFFFFF',
                lineHeight: '28px',
                marginTop: '2px',
                letterSpacing: '2px',
                opacity: '0.4',
              }}
            >
              VS
            </div>
            <div
              style={{
                fontFamily: FONT_BODY,
                fontSize: '10px',
                color: 'rgba(255,255,255,0.35)',
                lineHeight: '16px',
                letterSpacing: '1px',
              }}
            >
              CAMPO {match.field_number || '-'}
            </div>
          </td>

          <PosterTeam name={match.away_team_name} logo={match.away_team_logo} />
        </tr>
      </tbody>
    </table>
  )
}

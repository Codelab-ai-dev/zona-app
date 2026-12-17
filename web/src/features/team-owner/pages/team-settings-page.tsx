import { Check, KeyRound, LogOut, Mail, Phone, Shield, Timer, UserRound } from 'lucide-react'
import { useId, type ReactNode } from 'react'

import { IDLE_TIMEOUT_MS } from '@/app/layouts/use-idle-timeout'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { ChangePasswordDialog } from '@/features/auth/change-password-dialog'
import { useAuth } from '@/lib/auth/auth-context'

import { useMyTeams } from '../api'
import { pageSubtitle, pageTitle } from '../glass'
import { formatDate, initials } from '../utils'

const tips = [
  'Usa una contraseña única que no uses en otros sitios',
  'Cambia tu contraseña periódicamente',
  'No compartas tu contraseña con nadie',
  'Usa un administrador de contraseñas si es posible',
]

const outlineButton = 'h-10 border-white/20 bg-white/5 text-white hover:bg-white/10'

function Section({ title, description, icon, children }: { title: string; description: string; icon: ReactNode; children: ReactNode }) {
  const titleId = useId()
  return (
    <section aria-labelledby={titleId} className="rounded-2xl border border-white/15 bg-white/5">
      <header className="flex items-start gap-3 border-b border-white/10 p-4 sm:p-5">
        <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white/80" aria-hidden="true">
          {icon}
        </span>
        <div>
          <h3 id={titleId} className="text-base font-semibold text-white">
            {title}
          </h3>
          <p className="text-sm text-white/60">{description}</p>
        </div>
      </header>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  )
}

function Field({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 text-white/50" aria-hidden="true">
        {icon}
      </span>
      <div className="min-w-0">
        <dt className="text-xs text-white/60">{label}</dt>
        <dd className="truncate text-sm font-medium text-white">{children}</dd>
      </div>
    </div>
  )
}

/** Configuración section: the owner's account, password and session. */
export function TeamSettingsPage() {
  const { profile, signOut } = useAuth()
  const teams = useMyTeams().data?.data ?? []

  return (
    <div className="space-y-6">
      <div>
        <h2 className={pageTitle}>Configuración</h2>
        <p className={pageSubtitle}>Tu cuenta, tu contraseña y tu sesión</p>
      </div>

      <div className="grid items-start gap-4 md:gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Section title="Mi cuenta" description="Datos con los que entras a Zona Gol" icon={<UserRound className="size-5" />}>
          {profile && (
            <div className="space-y-5">
              <div className="flex items-center gap-4">
                <Avatar className="size-14 border border-white/15">
                  <AvatarFallback className="bg-slate-800 text-base font-bold text-gol-300">{initials(profile.name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate text-lg font-semibold text-white">{profile.name}</p>
                  <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-xs font-medium text-white/80">
                    <Shield className="size-3" aria-hidden="true" />
                    Dueño de equipo
                  </span>
                </div>
              </div>
              <dl className="grid gap-4 sm:grid-cols-2">
                <Field icon={<Mail className="size-4" />} label="Correo">
                  {profile.email}
                </Field>
                {profile.phone && (
                  <Field icon={<Phone className="size-4" />} label="Teléfono">
                    {profile.phone}
                  </Field>
                )}
                {profile.created_at && (
                  <Field icon={<UserRound className="size-4" />} label="Cuenta creada">
                    {formatDate(profile.created_at)}
                  </Field>
                )}
              </dl>
              {teams.length > 0 && (
                <div>
                  <p className="mb-2 text-xs text-white/60">{teams.length === 1 ? 'Equipo que administras' : 'Equipos que administras'}</p>
                  <ul className="flex flex-wrap gap-2">
                    {teams.map((t) => (
                      <li key={t.id} className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-sm text-white">
                        {t.name}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </Section>

        <div className="space-y-4 md:space-y-6">
          <Section title="Seguridad" description="Protege el acceso a tu equipo" icon={<KeyRound className="size-5" />}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium text-white">Contraseña</p>
                <p className="text-xs text-white/60">Cámbiala si crees que alguien más la conoce</p>
              </div>
              <ChangePasswordDialog
                trigger={
                  <Button variant="outline" className={outlineButton}>
                    <KeyRound className="mr-2 size-4" aria-hidden="true" />
                    Cambiar Contraseña
                  </Button>
                }
              />
            </div>
            <ul className="mt-4 space-y-1.5 border-t border-white/10 pt-4 text-xs text-white/70" aria-label="Consejos de seguridad">
              {tips.map((tip) => (
                <li key={tip} className="flex items-start gap-2">
                  <Check className="mt-0.5 size-3.5 shrink-0 text-gol-300" aria-hidden="true" />
                  {tip}
                </li>
              ))}
            </ul>
          </Section>

          <Section title="Sesión" description="Cómo se mantiene abierta tu sesión" icon={<Timer className="size-5" />}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-white/60">
                Por seguridad, la sesión se cierra sola tras {Math.round(IDLE_TIMEOUT_MS / 60_000)} minutos sin actividad.
              </p>
              <Button variant="outline" onClick={() => void signOut()} className="h-10 shrink-0 border-red-300/30 bg-red-500/10 text-red-200 hover:bg-red-500/20">
                <LogOut className="mr-2 size-4" aria-hidden="true" />
                Cerrar Sesión
              </Button>
            </div>
          </Section>
        </div>
      </div>
    </div>
  )
}

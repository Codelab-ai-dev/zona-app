import { useMutation } from '@tanstack/react-query'
import { CheckCircle, Eye, EyeOff, Loader2, Lock, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ApiError, api } from '@/lib/api/client'
import { useAuth } from '@/lib/auth/auth-context'

/** Same checks as the original, with the server's minimum length (10) instead of 8. */
export const passwordRequirements: { label: string; test: (password: string) => boolean }[] = [
  { label: 'Al menos 10 caracteres', test: (p) => Array.from(p).length >= 10 },
  { label: 'Al menos una letra mayúscula', test: (p) => /[A-Z]/.test(p) },
  { label: 'Al menos una letra minúscula', test: (p) => /[a-z]/.test(p) },
  { label: 'Al menos un número', test: (p) => /\d/.test(p) },
  { label: 'Al menos un carácter especial', test: (p) => /[!@#$%^&*(),.?":{}|<>]/.test(p) },
]

const inputClass =
  'h-10 rounded-lg border-white/15 bg-white/[0.04] pr-10 text-white placeholder:text-white/35 focus-visible:border-gol-400/60 focus-visible:ring-gol-400/25 md:h-10 md:text-sm'

function PasswordField({
  id,
  label,
  placeholder,
  value,
  onChange,
  autoComplete,
}: {
  id: string
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
  autoComplete: string
}) {
  const [shown, setShown] = useState(false)
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs font-medium text-white/70">{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={shown ? 'text' : 'password'}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={inputClass}
        />
        <Button
          type="button"
          size="sm"
          aria-label={shown ? `Ocultar ${label.toLowerCase()}` : `Mostrar ${label.toLowerCase()}`}
          variant="ghost"
          className="absolute right-1 top-1 h-8 w-8 p-0 text-white/50 hover:bg-white/10 hover:text-white"
          onClick={() => setShown(!shown)}
        >
          {shown ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
        </Button>
      </div>
    </div>
  )
}

/**
 * Original inline "Cambiar Contraseña" form. The server revokes every session
 * on success, so the user is signed out and sent to the login.
 */
export function PasswordForm() {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const change = useMutation({
    mutationFn: (body: { current_password: string; new_password: string }) => api.post('/auth/password/change', body),
    onSuccess: async () => {
      toast.success('Contraseña cambiada exitosamente. Inicia sesión de nuevo.')
      setCurrent('')
      setNext('')
      setConfirm('')
      await signOut()
      navigate('/login', { replace: true })
    },
    onError: (err) => {
      const wrongCurrent = err instanceof ApiError && Boolean(err.fields.current_password)
      setMessage({
        type: 'error',
        text: wrongCurrent
          ? 'La contraseña actual es incorrecta'
          : `Error al cambiar contraseña: ${err instanceof Error ? err.message : 'Error desconocido'}`,
      })
    },
  })

  const passwordValid = passwordRequirements.every((r) => r.test(next))
  const canSubmit = Boolean(current && next && confirm) && next === confirm && passwordValid

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    setMessage(null)
    if (!current || !next || !confirm) return setMessage({ type: 'error', text: 'Todos los campos son requeridos' })
    if (next !== confirm) return setMessage({ type: 'error', text: 'Las contraseñas nuevas no coinciden' })
    if (!passwordValid) return setMessage({ type: 'error', text: 'La nueva contraseña no cumple con los requisitos de seguridad' })
    if (current === next) return setMessage({ type: 'error', text: 'La nueva contraseña debe ser diferente a la actual' })
    change.mutate({ current_password: current, new_password: next })
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {message && (
        <Alert
          className={message.type === 'success' ? 'border-gol-400/30 bg-gol-400/10' : 'border-red-500/30 bg-red-500/10'}
        >
          <AlertDescription className={message.type === 'success' ? 'text-gol-200' : 'text-red-200'}>{message.text}</AlertDescription>
        </Alert>
      )}
      <PasswordField id="current-password" label="Contraseña Actual" placeholder="Ingresa tu contraseña actual" value={current} onChange={setCurrent} autoComplete="current-password" />
      <div>
        <PasswordField id="new-password" label="Nueva Contraseña" placeholder="Ingresa tu nueva contraseña" value={next} onChange={setNext} autoComplete="new-password" />
        {next && (
          <div className="mt-2 rounded-lg border border-white/10 bg-white/[0.02] p-3">
            <p className="text-xs font-medium text-white/70">Requisitos de contraseña:</p>
            <ul className="mt-2 space-y-1">
              {passwordRequirements.map((req) => {
                const passed = req.test(next)
                return (
                  <li key={req.label} className="flex items-center gap-2 text-xs">
                    {passed ? (
                      <CheckCircle className="size-3.5 shrink-0 text-emerald-300" aria-hidden="true" />
                    ) : (
                      <X className="size-3.5 shrink-0 text-red-300" aria-hidden="true" />
                    )}
                    <span className={passed ? 'text-emerald-300' : 'text-red-300'}>{req.label}</span>
                    <span className="sr-only">{passed ? '(cumplido)' : '(pendiente)'}</span>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </div>
      <div>
        <PasswordField id="confirm-password" label="Confirmar Nueva Contraseña" placeholder="Confirma tu nueva contraseña" value={confirm} onChange={setConfirm} autoComplete="new-password" />
        {confirm && next !== confirm && <p className="mt-1 text-xs text-red-300">Las contraseñas no coinciden</p>}
      </div>
      <Button
        type="submit"
        disabled={change.isPending || !canSubmit}
        className="h-10 w-full bg-gol-400 font-semibold text-slate-950 hover:bg-gol-300"
      >
        {change.isPending ? (
          <>
            <Loader2 className="mr-2 size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            Cambiando Contraseña…
          </>
        ) : (
          <>
            <Lock className="w-4 h-4 mr-2" aria-hidden="true" />
            Cambiar Contraseña
          </>
        )}
      </Button>
    </form>
  )
}

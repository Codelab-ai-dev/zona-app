import { useEffect } from 'react'
import { useLocation } from 'react-router'

const BASE = 'Zona OS'
const AUTH = /^\/(login|recuperar-contrasena|reset-password)/

/** Titles by path prefix (most specific first). */
const titles: [RegExp, string][] = [
  [/^\/play\/admin/, 'Zona Play Admin'],
  [/^\/play/, 'Zona Play - Revive cada jugada'],
  [/^\/liga\/[^/]+\/torneo\//, 'Torneo'],
  [/^\/liga\//, 'Liga'],
  [/^\/ligas/, 'Ligas'],
  [/^\/equipos\//, 'Equipo'],
  [/^\/login/, 'Iniciar sesión'],
  [/^\/recuperar-contrasena/, 'Recuperar contraseña'],
  [/^\/reset-password/, 'Nueva contraseña'],
  [/^\/admin/, 'Administración'],
  [/^\/liga-admin/, 'Mi liga'],
  [/^\/mi-equipo/, 'Mi equipo'],
]

/** Keeps document.title in sync with the route (the SPA has one index.html). */
export function DocumentTitle() {
  const { pathname } = useLocation()
  useEffect(() => {
    const match = titles.find(([re]) => re.test(pathname))
    // Auth screens are Zona Gol only, without the Zona OS umbrella.
    const base = AUTH.test(pathname) ? 'Zona Gol' : BASE
    document.title = match ? `${match[1]} · ${base}` : `${BASE} · Zona Gol`
  }, [pathname])
  return null
}

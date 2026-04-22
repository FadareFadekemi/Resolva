import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined)

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      const session = data.session
      if (!session) {
        setUser(null)
        return
      }

      // If access token is already expired, refresh it now
      const now = Math.floor(Date.now() / 1000)
      if (session.expires_at && session.expires_at < now) {
        const { data: refreshed, error } = await supabase.auth.refreshSession()
        if (error || !refreshed?.session) {
          await supabase.auth.signOut()
          setUser(null)
        } else {
          setUser(refreshed.session.user)
        }
      } else {
        setUser(session.user)
      }
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })
    return () => subscription.unsubscribe()
  }, [])

  const signOut = () => supabase.auth.signOut()

  return (
    <AuthContext.Provider value={{ user, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)

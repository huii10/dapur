import { createClient } from '@/lib/supabase/client'
import { redirect } from 'next/navigation'

// ==========================================
// REGISTER
// ==========================================
export async function signUp(email: string, password: string, name: string) {
  const supabase = createClient()

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { name: name.trim() },
    },
  })

  if (error) {
    throw new Error(error.message)
  }

  return data
}

// ==========================================
// LOGIN
// ==========================================
export async function signIn(email: string, password: string) {
  const supabase = createClient()

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (error) {
    throw new Error(error.message)
  }

  return data
}

// ==========================================
// QUICK LOGIN / AUTO REGISTER
// ==========================================
export async function quickSignIn() {
  try {
    return await signIn('123@gmail.com', '123456')
  } catch {
    return await signUp('123@gmail.com', '123456', 'Demo cook')
  }
}

// ==========================================
// LOGOUT
// ==========================================
export async function signOut() {
  const supabase = createClient()

  const { error } = await supabase.auth.signOut()

  if (error) {
    throw new Error(error.message)
  }

  return true
}

// ==========================================
// GET CURRENT USER
// ==========================================
export async function getCurrentUser() {
  const supabase = createClient()

  const { data, error } = await supabase.auth.getUser()

  if (error) {
    throw new Error(error.message)
  }

  return data.user
}

// ==========================================
// GET SESSION
// ==========================================
export async function getSession() {
  const supabase = createClient()

  const { data, error } = await supabase.auth.getSession()

  if (error) {
    throw new Error(error.message)
  }

  return data.session
}

// ==========================================
// RESET PASSWORD
// ==========================================
export async function resetPassword(email: string) {
  const supabase = createClient()

  const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  })

  if (error) {
    throw new Error(error.message)
  }

  return data
}

// ==========================================
// UPDATE PASSWORD
// ==========================================
export async function updatePassword(password: string) {
  const supabase = createClient()

  const { data, error } = await supabase.auth.updateUser({
    password,
  })

  if (error) {
    throw new Error(error.message)
  }

  return data
}

// ==========================================
// GOOGLE LOGIN
// ==========================================
// export async function signInWithGoogle() {
//   const supabase = createClient()

//   const { data, error } = await supabase.auth.signInWithOAuth({
//     provider: 'google',
//     options: {
//       redirectTo: `${window.location.origin}/auth/callback`,
//     },
//   })

//   if (error) {
//     throw new Error(error.message)
//   }

//   return data
// }

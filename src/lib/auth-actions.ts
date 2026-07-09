'use server';

import { redirect } from 'next/navigation';
import { login, signup, logout } from './auth';

export interface AuthState {
  error?: string;
}

export async function loginAction(_prevState: AuthState, formData: FormData): Promise<AuthState> {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;

  if (!email || !password) {
    return { error: 'Please enter both email and password.' };
  }

  try {
    await login(email, password);
  } catch (error: any) {
    return { error: error.message || 'Could not sign in. Please check your credentials.' };
  }

  redirect('/host');
}

export async function signupAction(_prevState: AuthState, formData: FormData): Promise<AuthState> {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;

  if (!email || !password) {
    return { error: 'Please enter both email and password.' };
  }
  if (password.length < 8) {
    return { error: 'Password must be at least 8 characters.' };
  }

  try {
    await signup(email, password);
  } catch (error: any) {
    return { error: error.message || 'Could not create account.' };
  }

  redirect('/host');
}

export async function logoutAction(): Promise<void> {
  await logout();
  redirect('/login');
}

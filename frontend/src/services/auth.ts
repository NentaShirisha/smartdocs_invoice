import { client } from './api'

export interface User {
  id: number
  name: string
  email: string
}

interface Session {
  token: string
  user: User
}

export const authApi = {
  async register(name: string, email: string, password: string): Promise<Session> {
    return (await client.post<Session>('/auth/register/', { name, email, password })).data
  },
  async login(email: string, password: string): Promise<Session> {
    return (await client.post<Session>('/auth/login/', { email, password })).data
  },
  async me(): Promise<User> {
    return (await client.get<User>('/auth/me/')).data
  },
  async logout(): Promise<void> {
    await client.post('/auth/logout/')
  },
}

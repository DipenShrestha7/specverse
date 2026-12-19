import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api',
  withCredentials: true,
})

export function getApiErrorMessage(error: unknown, fallback = 'Something went wrong') {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { error?: unknown } | undefined
    if (typeof data?.error === 'string' && data.error) {
      return data.error
    }
  }
  return fallback
}

export default api

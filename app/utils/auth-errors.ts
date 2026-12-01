export function getAuthErrorStatus(error: unknown) {
  if (!error || typeof error !== 'object') return null
  if ('statusCode' in error && typeof error.statusCode === 'number') return error.statusCode
  if ('status' in error && typeof error.status === 'number') return error.status
  return null
}

export function getAuthErrorCode(error: unknown) {
  if (!error || typeof error !== 'object' || !('data' in error)) return ''
  const data = error.data
  if (!data || typeof data !== 'object') return ''
  if ('data' in data && data.data && typeof data.data === 'object' && 'code' in data.data && typeof data.data.code === 'string') return data.data.code
  if ('code' in data && typeof data.code === 'string') return data.code
  return ''
}

export function authFailureDestination(error: unknown) {
  if (getAuthErrorStatus(error) === 403 && getAuthErrorCode(error) === 'INTERNAL_ROLE_REQUIRED') return '/boas-vindas'
  return '/acesso-negado'
}

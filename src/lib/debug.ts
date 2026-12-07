
const DEBUG = process.env.DEBUG_API === 'true'

export function debugLog(
  requestId: string,
  stage: string,
  data?: unknown,
) {
  if (!DEBUG) return

  console.log(
    `[DEBUG][${requestId}][${new Date().toISOString()}] ${stage}`,
    data !== undefined
      ? JSON.stringify(data, null, 2)
      : '',
  )
}

export function debugError(
  requestId: string,
  stage: string,
  error: unknown,
) {
  if (!DEBUG) return

  console.error(
    `[DEBUG][${requestId}][${new Date().toISOString()}] ${stage}`,
    error instanceof Error
      ? {
          name: error.name,
          message: error.message,
          stack: error.stack,
          cause: error.cause,
        }
      : error,
  )
}

export function debugTime(
  requestId: string,
  stage: string,
  startTime: number,
) {
  if (!DEBUG) return

  debugLog(requestId, stage, {
    durationMs: Number(
      (performance.now() - startTime).toFixed(2),
    ),
  })
}

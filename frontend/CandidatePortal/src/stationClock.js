// Anchor the server duration to a monotonic clock, not the device's date/time.
// The request-start anchor conservatively includes network transit time.
export function createStationDeadline(seconds, requestStarted) {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0 || !Number.isFinite(requestStarted)) return null
  return requestStarted + seconds * 1000
}
export function stationSecondsLeft(deadline, now) {
  return Math.max(0, Math.ceil((deadline - now) / 1000))
}

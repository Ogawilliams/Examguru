import { useEffect, useState } from 'react'

export function useExamPause(token, kind, sessionId) {
  const [state, setState] = useState(null)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    setState(null)
    if (!sessionId) return
    const controller = new AbortController()
    let timeout
    const load = async () => {
      const started = performance.now()
      try {
        const response = await fetch(`/api/exam-pause/${kind}/sessions/${sessionId}`, { headers: { Authorization: `Bearer ${token}` }, cache:'no-store', signal:controller.signal })
        if (!response.ok) throw new Error('Unable to verify examination status')
        const data = await response.json()
        if (!controller.signal.aborted) setState({ ...data, sessionId, anchor:started, unavailable:false })
      } catch {
        if (!controller.signal.aborted) setState(current => ({ ...current, sessionId, unavailable:true }))
      } finally { if (!controller.signal.aborted) timeout = setTimeout(load, 3000) }
    }
    load()
    const clock = setInterval(() => setTick(performance.now()), 500)
    return () => { controller.abort(); clearTimeout(timeout); clearInterval(clock) }
  }, [token, kind, sessionId])
  const ready = state?.sessionId === sessionId && Number.isFinite(state?.remainingSeconds)
  const paused = Boolean(sessionId) && (!ready || state.unavailable || state.paused)
  const seconds = ready ? Math.max(0, Math.ceil(state.remainingSeconds - (paused ? 0 : Math.max(0, tick - state.anchor) / 1000))) : 0
  return { paused, seconds, ready, unavailable:state?.unavailable, checking:!ready }
}

export function PauseNotice({ state }) {
  if (!state.paused) return null
  return <div role="alert" style={{ position:'fixed', inset:0, zIndex:10000, background:'#edf3f9f5', display:'grid', placeItems:'center', padding:24 }}><div style={{ maxWidth:520, background:'white', padding:32, borderRadius:16, boxShadow:'0 8px 30px #1233', textAlign:'center' }}>
    <h2>{state.unavailable ? 'Reconnecting to the examination' : state.checking ? 'Checking examination status…' : 'Examination paused'}</h2>
    <p>{state.unavailable ? 'Please wait while we reconnect. Your saved work is retained.' : state.checking ? 'Please wait.' : 'The administrator has paused this examination. Your remaining time is preserved. This screen will continue automatically when the examination is activated again.'}</p>
  </div></div>
}

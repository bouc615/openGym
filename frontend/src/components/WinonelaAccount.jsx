import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t } from '../lib/i18n.js'
import { MOBILE } from '../lib/mobile.js'
import { completeAccountRecovery, deleteWinonelaAccount, getWinonelaAccount, normalizeAccountEmail, registerAccount, requestAccountRecovery, resolveAccountEmail, setLegacyAccountPassword, supabase } from '../lib/winonela-account.js'
import { winonelaApi } from '../lib/winonela-api.js'
import { Button, Row, Section } from './ui.jsx'
import { WinonelaLegalModal } from './WinonelaLegal.jsx'

const toast = value => useUI.getState().toast(value)
let authSnapshot = { ready: false, session: null }
const authSubscribers = new Set()
const publishAuth = session => {
  authSnapshot = { ready: true, session }
  authSubscribers.forEach(listener => listener())
}
const subscribeAuth = listener => { authSubscribers.add(listener); return () => authSubscribers.delete(listener) }
export function useWinonelaAuth() { return useSyncExternalStore(subscribeAuth, () => authSnapshot, () => authSnapshot) }

export function WinonelaLoginPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState('email')
  const [email, setEmail] = useState('')
  const [nickname, setNickname] = useState('')
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [legalPolicy, setLegalPolicy] = useState(null)
  const submit = async event => {
    event.preventDefault()
    if (busy) return
    setBusy(true); setError(''); setNotice('')
    try {
      if (!agreed) throw new Error('Please agree to the Terms of Service and Privacy Policy to continue.')
      if (step === 'email') {
        const normalized = normalizeAccountEmail(email)
        setEmail(normalized)
        const intent = event.nativeEvent?.submitter?.value || 'signin'
        if (intent === 'create') {
          const result = await resolveAccountEmail(normalized)
          if (result.kind === 'new') setStep('register')
          else if (result.kind === 'legacy-password') setStep('legacy-password')
          else setError('An account already exists for this email. Sign in or reset your password.')
        } else {
          if (!password) throw new Error('Enter your password to sign in.')
          const login = await supabase.auth.signInWithPassword({ email: normalized, password })
          if (!login.error) navigate('/home', { replace: true })
          else {
            const knownCredentialFailure = ['invalid_credentials', 'invalid_login_credentials', 'user_not_found'].includes(login.error.code) || /invalid login credentials/i.test(login.error.message)
            if (!knownCredentialFailure) throw login.error
            setError('Email or password incorrect. If you forgot your password, you can reset it by email.')
          }
        }
      } else if (step === 'recover') {
        await requestAccountRecovery(email)
        setNotice('If this email belongs to an account, a password reset link has been sent.')
      } else {
        if (password.length < 10) throw new Error('Use at least 10 characters for your password.')
        if (password !== again) throw new Error('The passwords do not match.')
        if (step === 'register' && !nickname.trim()) throw new Error('Enter a nickname.')
        const result = step === 'register'
          ? await registerAccount({ email, password, nickname })
          : await setLegacyAccountPassword({ email, password })
        if (result.error) throw result.error
        navigate('/home', { replace: true })
      }
    } catch (cause) { setError(cause?.message || 'Could not continue. Please try again.') }
    finally { setBusy(false) }
  }
  const input = (value, setValue, props = {}) => <input className="input winonela-login-input" value={value} onChange={e => setValue(e.target.value)} disabled={busy} {...props} />
  return <>
  <main className="narrow" style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'flex-start', minHeight:'calc(100dvh - var(--sat) - var(--sab) - 48px)', maxWidth:480 }}>
    <img src="/winonela-logo-black.svg" alt="Winonela" width="186" height="38" style={{ alignSelf:'center', width:156, height:'auto', marginBottom:'clamp(52px, 11vh, 90px)' }} />
    <section className="winonela-login-card" style={{ width:'100%', margin:'auto 0', borderRadius:22, background:'#fff', color:'#171717', padding:'clamp(20px, 5vw, 28px)', boxShadow:'0 12px 36px rgba(0,0,0,.08)' }}>
      {step !== 'email' && <p style={{ margin:'0 0 14px', fontSize:14, color:'#555', overflowWrap:'anywhere' }}>{email}</p>}
      {step === 'legacy-password' && <p style={{ margin:'0 0 14px', fontSize:14, lineHeight:1.5, color:'#555' }}>We found your Winonela account. Set a password to finish signing in.</p>}
      <form onSubmit={submit} style={{ display:'grid', gap:10 }}>
      {(step === 'email' || step === 'recover') && input(email, setEmail, { type:'email', autoComplete:'email', autoCapitalize:'none', placeholder:'Enter your email', required:true, maxLength:254, autoFocus:true })}
      {['email','password','register','legacy-password'].includes(step) && input(password, setPassword, { type:'password', placeholder:step === 'register' || step === 'legacy-password' ? 'Password (10 characters minimum)' : 'Password', autoComplete:step === 'email' || step === 'password' ? 'current-password' : 'new-password', minLength:step === 'register' || step === 'legacy-password' ? 10 : undefined, maxLength:128, required:step !== 'email' })}
      {step === 'register' && input(nickname, setNickname, { placeholder:'Nickname', autoComplete:'nickname', maxLength:40, required:true })}
      {['register','legacy-password'].includes(step) && input(again, setAgain, { type:'password', placeholder:'Confirm password', autoComplete:'new-password', minLength:10, maxLength:128, required:true })}
      {error && <div className="small" role="alert" style={{color:'#b42318'}}>{error}</div>}
      {notice && <div className="small" role="status" style={{color:'#555'}}>{notice}</div>}
      {step === 'email' ? <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
        <Button type="submit" name="intent" value="signin" variant="primary" disabled={busy || !agreed}>{busy ? 'Please wait…' : 'Sign in'}</Button>
        <Button type="submit" name="intent" value="create" disabled={busy || !agreed} style={{ background:'#f5f5f5', color:'#171717' }}>Create account</Button>
      </div> : <Button type="submit" variant="primary" disabled={busy || !agreed}>{busy ? 'Please wait…' : step === 'recover' ? 'Send reset link' : step === 'register' ? 'Create account' : 'Set password'}</Button>}
      <label style={{ display:'flex', alignItems:'flex-start', gap:9, marginTop:8, textAlign:'left', fontSize:13, lineHeight:1.5, color:'#555' }}>
        <input type="checkbox" required checked={agreed} onChange={event => setAgreed(event.target.checked)} style={{ marginTop:3, flex:'none', accentColor:'var(--acc)' }} />
        <span>I have read and agree to the <button type="button" onClick={() => setLegalPolicy('terms')} style={{ color:'#21683b', textDecoration:'underline', textUnderlineOffset:2 }}>Terms of Service</button> and <button type="button" onClick={() => setLegalPolicy('privacy')} style={{ color:'#21683b', textDecoration:'underline', textUnderlineOffset:2 }}>Privacy Policy</button>.</span>
      </label>
    </form>
    {step === 'recover' && <div style={{marginTop:12, textAlign:'center'}}><Button type="button" variant="ghost" size="sm" onClick={() => {setStep('email');setError('');setNotice('')}}>Back to sign in</Button></div>}
    {step === 'email' && <div style={{marginTop:8, textAlign:'center'}}><Button type="button" variant="ghost" size="sm" onClick={() => {setStep('recover');setError('');setNotice('')}}>Forgot password?</Button></div>}
    {['register','legacy-password'].includes(step) && <div style={{marginTop:12, textAlign:'center'}}><Button type="button" variant="ghost" size="sm" onClick={() => {setStep('email');setError('');setNotice('')}}>Back</Button></div>}
    </section>
  </main>
  {legalPolicy && <WinonelaLegalModal policy={legalPolicy} onClose={() => setLegalPolicy(null)} />}
  </>
}

function AccountAccessSheet({ close, initialMode = 'login' }) {
  const setGuest = useStore(s => s.setGuest)
  const [mode, setMode] = useState(initialMode)
  const [email, setEmail] = useState('')
  const [nickname, setNickname] = useState('')
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const submit = async event => {
    event?.preventDefault?.()
    if (busy) return
    setBusy(true); setError(''); setMessage('')
    try {
      if (mode === 'register') {
        if (password.length < 10) throw new Error(t('Use at least 10 characters for your password.'))
        if (password !== again) throw new Error(t('The passwords do not match.'))
        if (!nickname.trim()) throw new Error(t('Enter a nickname.'))
        const { error: signInError } = await registerAccount({ email, password, nickname })
        if (signInError) throw signInError
        setGuest(true); close(); toast(t('Your account is ready.'))
      } else if (mode === 'login') {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email: normalizeAccountEmail(email), password })
        if (signInError) throw signInError
        setGuest(true); close(); toast(t('Welcome back.'))
      } else if (mode === 'recover') {
        await requestAccountRecovery(email)
        setMessage(t('If this email belongs to a Winonela account, we sent a secure password link.'))
      } else if (mode === 'set-password') {
        if (password.length < 10) throw new Error(t('Use at least 10 characters for your password.'))
        if (password !== again) throw new Error(t('The passwords do not match.'))
        const { error: updateError } = await supabase.auth.updateUser({ password })
        if (updateError) throw updateError
        const linked = await completeAccountRecovery()
        setGuest(true); close()
        toast(linked.linked ? t('Your legacy Winonela profile is ready.') : t('Your password has been updated.'))
      }
    } catch (cause) {
      if (cause?.status === 409 && String(cause.message).includes('historical Winonela account')) {
        setMode('set-password'); setEmail(normalizeAccountEmail(email)); setError(t('Set a password to continue with your historical Winonela account.'))
        return
      }
      setError(cause?.message || t('Account request failed. Please try again.'))
    } finally { setBusy(false) }
  }

  const input = (value, setValue, props = {}) => <input className="input" value={value}
    onChange={event => setValue(event.target.value)} disabled={busy} {...props} />

  if (mode === 'sent') return <>
    <h3>{t('Check your email')}</h3>
    <div className="muted small">{message}</div>
    <div style={{ height: 14 }} /><Button variant="primary" onClick={close}>{t('Done')}</Button>
  </>

  return <form onSubmit={submit}>
    <h3>{mode === 'register' ? t('Create your Winonela account') : mode === 'recover' ? t('Set or reset your password') : mode === 'set-password' ? t('Choose a new password') : t('Sign in to Winonela')}</h3>
    {mode !== 'set-password' && <>
      {input(email, setEmail, { type: 'email', autoComplete: 'email', autoCapitalize: 'none', placeholder: t('Email address'), required: true, maxLength: 254 })}
      <div style={{ height: 10 }} />
    </>}
    {mode === 'register' && <>
      {input(nickname, setNickname, { type: 'text', autoComplete: 'nickname', placeholder: t('Nickname'), required: true, maxLength: 40 })}
      <div style={{ height: 10 }} />
    </>}
    {(mode === 'login' || mode === 'register' || mode === 'set-password') && <>
      {input(password, setPassword, { type: 'password', autoComplete: mode === 'login' ? 'current-password' : 'new-password', placeholder: mode === 'login' ? t('Password') : t('Password (10 characters minimum)'), required: true, minLength: 10, maxLength: 128 })}
      {mode !== 'login' && <><div style={{ height: 10 }} />{input(again, setAgain, { type: 'password', autoComplete: 'new-password', placeholder: t('Repeat password'), required: true, minLength: 10, maxLength: 128 })}</>}
    </>}
    {message && <div className="small muted" role="status" style={{ marginTop: 12 }}>{message}</div>}
    {error && <div className="small" role="alert" style={{ color: 'var(--red)', marginTop: 10 }}>{error}</div>}
    <div style={{ height: 14 }} />
    <Button type="submit" variant="primary" disabled={busy}>{busy ? t('Please wait…') : mode === 'register' ? t('Create account') : mode === 'recover' ? t('Email me a secure link') : mode === 'set-password' ? t('Set password') : t('Sign in')}</Button>
    {mode === 'login' && <div style={{ marginTop: 8, display: 'grid', gap: 4 }}>
      <Button type="button" variant="ghost" size="sm" onClick={() => { setMode('recover'); setError(''); setMessage('') }}>{t('Forgot password?')}</Button>
    </div>}
    {mode !== 'set-password' && <div className="dim small" style={{ marginTop: 14, textAlign: 'center' }}>
      {mode === 'register' ? <Button type="button" variant="ghost" size="sm" onClick={() => setMode('login')}>{t('Already have an account? Sign in')}</Button>
        : mode === 'recover' ? <Button type="button" variant="ghost" size="sm" onClick={() => { setMode('login'); setError(''); setMessage('') }}>{t('Back to sign in')}</Button>
          : <Button type="button" variant="ghost" size="sm" onClick={() => { setMode('register'); setError(''); setMessage('') }}>{t('Create an account')}</Button>}
    </div>}
    {mode === 'set-password' && <div className="dim small" style={{ marginTop: 12 }}>{t('Your email link proves ownership of this account. Set a password to finish signing in.')}</div>}
  </form>
}

function DeleteWinonelaAccountSheet({ close, email }) {
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async event => {
    event.preventDefault()
    if (busy || normalizeAccountEmail(confirmation) !== normalizeAccountEmail(email)) return
    setBusy(true); setError('')
    try {
      const userId = await deleteWinonelaAccount()
      const { stopWinonelaSync } = await import('../lib/winonela-sync.js')
      stopWinonelaSync()
      try {
        localStorage.removeItem(`winonela-account-state:${userId}`)
        localStorage.removeItem(`winonela-unassigned-state:${userId}`)
        if (localStorage.getItem('winonela-account-owner') === userId) localStorage.removeItem('winonela-account-owner')
        if (localStorage.getItem('gym_owner') === userId) localStorage.removeItem('gym_owner')
      } catch { /* server-side account and training data are already deleted */ }
      useStore.getState().hydrateWinonelaState({}, null)
      await supabase.auth.signOut({ scope:'local' })
      close()
      toast('Your Winonela account and synced training data have been deleted.')
    } catch (cause) {
      setError(cause?.message || 'Could not delete your account. Please try again.')
      setBusy(false)
    }
  }
  return <form onSubmit={submit}>
    <h3>Delete this app account?</h3>
    <p className="muted small" style={{ lineHeight:1.55, margin:'0 0 14px' }}>
      This permanently deletes your app sign-in, synced plans, workouts, measurements, and app order access. A separate Winonela website account and Amazon order record are not deleted. This cannot be undone.
    </p>
    <label className="small" htmlFor="delete-winonela-email" style={{ display:'block', marginBottom:6 }}>Enter {email} to confirm.</label>
    <input id="delete-winonela-email" className="input" type="email" autoComplete="email" value={confirmation}
      onChange={event => setConfirmation(event.target.value)} disabled={busy} required />
    {error && <div className="small" role="alert" style={{ color:'var(--red)', marginTop:10 }}>{error}</div>}
    <div style={{ display:'grid', gap:8, marginTop:14 }}>
      <Button type="submit" variant="primary" disabled={busy || normalizeAccountEmail(confirmation) !== normalizeAccountEmail(email)}>{busy ? 'Deleting…' : 'Delete account'}</Button>
      <Button type="button" variant="ghost" disabled={busy} onClick={close}>Cancel</Button>
    </div>
  </form>
}

export function openWinonelaAccount(initialMode = 'login') {
  useUI.getState().openSheet(close => <AccountAccessSheet close={close} initialMode={initialMode} />)
}

export function WinonelaAuthBridge() {
  useEffect(() => {
    let alive = true
    let recoveryFormOpen = false
    let profileRequest = 0
    const consumedUrls = new Set()
    let syncUserId = null
    const startDataSync = session => {
      if (!session?.user?.id) {
        syncUserId = null
        import('../lib/winonela-sync.js').then(module => module.stopWinonelaSync()).catch(() => {})
        useStore.setState({ user: null })
        return
      }
      syncUserId = session.user.id
      localStorage.removeItem('gym_guest')
      useStore.setState({ user: { id: session.user.id, name: String(session.user.user_metadata?.nickname || session.user.email || ''), email: session.user.email } })
      import('../lib/winonela-sync.js').then(module => {
        if (alive && syncUserId === session.user.id) void module.startWinonelaSync(session)
      }).catch(() => {})
    }
    const showSetPassword = () => {
      if (recoveryFormOpen) return
      recoveryFormOpen = true
      useUI.getState().openSheet(close => <AccountAccessSheet close={() => { recoveryFormOpen = false; close() }} initialMode="set-password" />)
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const userId = session?.user.id
      if (!userId) profileRequest++
      publishAuth(session)
      if (['INITIAL_SESSION', 'SIGNED_IN', 'SIGNED_OUT'].includes(event)) startDataSync(session)
      if (event === 'PASSWORD_RECOVERY') showSetPassword()
      if (userId && ['INITIAL_SESSION', 'SIGNED_IN'].includes(event)) {
        const request = ++profileRequest
        window.setTimeout(async () => {
          if (!alive || recoveryFormOpen || request !== profileRequest) return
          try {
            const { session: current, profile } = await getWinonelaAccount()
            const active = authSnapshot.session
            if (!alive || request !== profileRequest || current?.user.id !== userId || active?.user.id !== userId) return
            if (profile?.legacy_pending) showSetPassword()
          } catch { /* App startup remains available if the account API is offline. */ }
        }, 0)
      }
    })
    let appListener
    if (MOBILE) {
      import('@capacitor/app').then(async ({ App }) => {
        if (!alive) return
        const handleUrl = url => {
          if (!url?.startsWith('winonela://auth/callback') || consumedUrls.has(url)) return
          consumedUrls.add(url)
          void supabase.auth.exchangeCodeForSession(url)
        }
        appListener = await App.addListener('appUrlOpen', ({ url }) => {
          handleUrl(url)
        })
        const launch = await App.getLaunchUrl()
        handleUrl(launch?.url)
      }).catch(() => {})
    }
    return () => { alive = false; subscription.unsubscribe(); void appListener?.remove() }
  }, [])
  return null
}

export function WinonelaAccountPanel() {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [orderNumber, setOrderNumber] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const refresh = async () => {
    try {
      const result = await getWinonelaAccount()
      setSession(result.session); setProfile(result.profile)
      setOrderNumber(result.profile?.order_number || '')
    } catch (cause) { setError(cause?.message || t('Account details could not be loaded.')) }
  }
  useEffect(() => {
    void refresh()
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession)
      if (['INITIAL_SESSION', 'SIGNED_IN', 'SIGNED_OUT', 'PASSWORD_RECOVERY', 'USER_UPDATED'].includes(event)) {
        window.setTimeout(() => { if (nextSession) void refresh(); else setProfile(null) }, 0)
      }
    })
    return () => subscription.unsubscribe()
  }, [])

  const signOut = async () => {
    setBusy(true); setError('')
    const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' })
    setBusy(false)
    if (signOutError) setError(signOutError.message)
    else { setSession(null); setProfile(null); toast(t('Signed out of your Winonela account.')) }
  }

  const redeem = async event => {
    event.preventDefault()
    if (busy || !orderNumber.trim()) return
    setBusy(true); setError(''); setNotice('')
    try {
      await winonelaApi.redeemOrder(orderNumber.trim())
      await refresh()
      window.dispatchEvent(new Event('winonela-entitlement-changed'))
      setNotice(t('Pilates Reformer is unlocked for your account.'))
    } catch (cause) { setError(cause?.message || t('Order could not be linked. Check the number and try again.')) }
    finally { setBusy(false) }
  }

  return <Section title={t('Winonela account')} footer={t('Your account and training records are stored securely with Winonela.')}>
    {!session ? <>
      <Row icon="personCircle" iconTint="var(--acc)" title={t('Sign in or create an account')}
        subtitle={t('Use your email to access your Winonela account and sync training data.')}
        accessory="chevron" onClick={() => openWinonelaAccount('login')} />
      <Row icon="plusCircle" iconTint="var(--blue)" title={t('Create account')} accessory="chevron"
        onClick={() => openWinonelaAccount('register')} />
    </> : <>
      <Row icon="mail" iconTint="var(--blue)" title={profile?.nickname || t('Winonela account')}
        subtitle={profile?.email || session.user?.email || ''} />
      {profile?.legacy && <Row icon="personCircle" iconTint="var(--green)" title={t('Historical Winonela profile restored')}
        subtitle={profile.nickname || t('Your original profile is linked to this email.')} />}
      {profile?.legacy && profile?.order_number && <Row icon="lock" iconTint="var(--grey)" title={t('Legacy order number')}
        value={profile.order_number} />}
      <Row icon={profile?.order_number ? 'check' : 'lock'} iconTint={profile?.order_number ? 'var(--green)' : 'var(--grey)'}
        title={t('Pilates Reformer')} value={profile?.order_number ? t('Unlocked') : t('Locked')} />
      {!profile?.order_number && <form onSubmit={redeem} style={{ display:'grid', gridTemplateColumns:'1fr auto', gap:8, padding:'8px 12px 12px' }}>
        <input className="input" value={orderNumber} onChange={event => setOrderNumber(event.target.value)}
          placeholder={t('Amazon order number')} autoComplete="off" maxLength={64} disabled={busy} required />
        <Button type="submit" variant="primary" disabled={busy || !orderNumber.trim()}>{busy ? t('Please wait…') : t('Unlock')}</Button>
        <div className="muted small" style={{ gridColumn:'1 / -1' }}>{t('Enter the Amazon order number for your Winonela Reformer.')}</div>
      </form>}
      {notice && <div className="small" role="status" style={{ padding:12, color:'var(--green)' }}>{notice}</div>}
      {error && <div className="small" role="alert" style={{ padding: 12, color: 'var(--red)' }}>{error}</div>}
      <Row icon="lock" iconTint="var(--grey)" title={t('Forgot password?')} accessory="chevron"
        onClick={() => openWinonelaAccount('recover')} />
      <Row icon="trash" iconTint="var(--red)" title="Delete account" subtitle="Permanently remove your account and synced training data"
        danger accessory="chevron" onClick={() => useUI.getState().openSheet(close => <DeleteWinonelaAccountSheet close={close} email={profile?.email || session.user?.email || ''} />)} />
      <Row icon="signOut" iconTint="var(--red)" title={t('Sign out')} danger onClick={signOut} />
    </>}
  </Section>
}

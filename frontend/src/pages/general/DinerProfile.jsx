import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../../lib/api'
import { getOrders } from '../../lib/cart'
import { getSavedIds } from '../../lib/demoData'
import { getDinerProfile, saveDinerProfile } from '../../lib/dinerProfile'
import '../../App.css'

const DinerProfile = () => {
  const navigate = useNavigate()
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(getDinerProfile)
  const [label, setLabel] = useState('Other')
  const [line, setLine] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get('/api/auth/me').then(({ data }) => {
      if (active) setSession(data)
    }).catch(() => {})
    return () => { active = false }
  }, [])

  const updateProfile = (next) => {
    setProfile(saveDinerProfile(next))
  }

  const handleAddAddress = (e) => {
    e.preventDefault()
    if (line.trim().length < 5) {
      setError('Enter a complete Lucknow delivery address.')
      return
    }
    setError('')
    const newAddr = {
      id: `addr-${Date.now()}`,
      label: label.trim() || 'Other',
      line: line.trim(),
      isDefault: profile.addresses.length === 0,
    }
    updateProfile({ ...profile, addresses: [...profile.addresses, newAddr] })
    setLine('')
  }

  const setDefaultAddress = (id) => {
    updateProfile({
      ...profile,
      addresses: profile.addresses.map((addr) => ({ ...addr, isDefault: addr.id === id })),
    })
  }

  const removeAddress = (id) => {
    if (profile.addresses.length <= 1) return
    const filtered = profile.addresses.filter((addr) => addr.id !== id)
    if (!filtered.some((addr) => addr.isDefault) && filtered[0]) {
      filtered[0].isDefault = true
    }
    updateProfile({ ...profile, addresses: filtered })
  }

  const toggleVegDefault = () => {
    updateProfile({ ...profile, vegDefault: !profile.vegDefault })
  }

  const handleLogout = async () => {
    try { await api.post('/api/auth/logout') } catch { /* ignore */ }
    setSession(null)
  }

  return (
    <main className="app-shell partner-studio">
      <header className="simple-page-header">
        <button className="back-button" onClick={() => navigate('/')} aria-label="Back to home">←</button>
        <div>
          <span className="eyebrow">DINER PROFILE</span>
          <h1>{session?.actor?.fullName || session?.actor?.name || 'Your Craveo'}</h1>
        </div>
        {session?.actor ? (
          <button className="secondary-button" onClick={handleLogout}>Sign out</button>
        ) : (
          <button className="primary-button" style={{ marginTop: 0 }} onClick={() => navigate('/user/login')}>Sign in <span>→</span></button>
        )}
      </header>

      <section className="partner-metrics">
        <div className="metric-tile"><span>SAVED ADDRESSES</span><strong>{profile.addresses.length}</strong></div>
        <div className="metric-tile"><span>LOCAL ORDERS</span><strong>{getOrders().length}</strong></div>
        <div className="metric-tile"><span>SAVED BITES</span><strong>{getSavedIds().length}</strong></div>
        <div className="metric-tile"><span>DIET MODE</span><strong>{profile.vegDefault ? 'Pure Veg' : 'All'}</strong></div>
      </section>

      <section className="studio-panel">
        <div className="studio-row">
          <div>
            <strong>Pure Veg Default</strong>
            <small>Automatically filter Home feed and Restaurant menus to vegetarian dishes</small>
          </div>
          <button type="button" className={`crave-chip ${profile.vegDefault ? 'is-active' : ''}`} onClick={toggleVegDefault}>
            {profile.vegDefault ? 'Pure Veg ON' : 'Pure Veg OFF'}
          </button>
        </div>

        <form className="studio-form" onSubmit={handleAddAddress}>
          <h3>Saved Delivery Addresses</h3>
          <div className="studio-grid">
            <select value={label} onChange={(e) => setLabel(e.target.value)} aria-label="Address label">
              <option value="Home">Home</option>
              <option value="Work">Work</option>
              <option value="Other">Other</option>
            </select>
            <input value={line} onChange={(e) => setLine(e.target.value)} placeholder="House / Flat, Street, Lucknow area" />
          </div>
          {error && <p className="form-error">{error}</p>}
          <button type="submit" className="primary-button">Save address <span>+</span></button>
        </form>

        <div className="studio-list">
          {profile.addresses.map((addr) => (
            <div className="studio-row" key={addr.id}>
              <div>
                <strong>{addr.label} {addr.isDefault && '· Default'}</strong>
                <small>{addr.line}</small>
              </div>
              <div className="order-card__actions">
                {!addr.isDefault && (
                  <button type="button" onClick={() => setDefaultAddress(addr.id)}>Set default</button>
                )}
                {profile.addresses.length > 1 && (
                  <button type="button" className="danger-link" onClick={() => removeAddress(addr.id)}>Remove</button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  )
}

export default DinerProfile

import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../../lib/api'
import { getLocalReelAnalytics } from '../../lib/cart'
import { lucknowAreas } from '../../lib/lucknowData'
import '../../App.css'

const PARTNER_NEXT = {
  confirmed: 'preparing',
  preparing: 'on_the_way',
  on_the_way: 'delivered',
}

const PartnerDashboard = () => {
  const navigate = useNavigate()
  const [session, setSession] = useState(null)
  const [restaurants, setRestaurants] = useState([])
  const [selectedRestaurant, setSelectedRestaurant] = useState(null)
  const [menuItems, setMenuItems] = useState([])
  const [reels, setReels] = useState([])
  const [orders, setOrders] = useState([])
  const [analytics, setAnalytics] = useState(() => getLocalReelAnalytics())
  const [tab, setTab] = useState('orders')
  const [statusMsg, setStatusMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  const [claimName, setClaimName] = useState('')
  const [claimArea, setClaimArea] = useState('gomti-nagar')
  const [claimAddress, setClaimAddress] = useState('')
  const [claimCuisines, setClaimCuisines] = useState('Awadhi, Kebabs')

  const [dishName, setDishName] = useState('')
  const [dishPrice, setDishPrice] = useState('')
  const [dishCategory, setDishCategory] = useState('Mains')
  const [dishVeg, setDishVeg] = useState(true)
  const [dishDesc, setDishDesc] = useState('')

  useEffect(() => {
    let active = true
    api.get('/api/auth/me').then(({ data }) => {
      if (!active) return
      setSession(data)
      if (data.role !== 'food-partner') return
      return Promise.all([
        api.get('/api/catalog/restaurants', { params: { mine: 'true' } }),
        api.get('/api/food/mine'),
        api.get('/api/orders/partner'),
      ]).then(([restRes, foodRes, ordRes]) => {
        if (!active) return
        const owned = restRes.data.restaurants || []
        setRestaurants(owned)
        if (owned[0]) setSelectedRestaurant(owned[0])
        setReels(foodRes.data.foodItems || [])
        setOrders(ordRes.data.orders || [])
        if (ordRes.data.analytics) setAnalytics(ordRes.data.analytics)
      })
    }).catch(() => {})
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!selectedRestaurant?._id && !selectedRestaurant?.slug) return
    let active = true
    api.get(`/api/catalog/restaurants/${selectedRestaurant.slug || selectedRestaurant._id}/menu`)
      .then(({ data }) => {
        if (active) setMenuItems(data.menuItems || [])
      })
      .catch(() => {})
    return () => { active = false }
  }, [selectedRestaurant])

  const isPartner = session?.role === 'food-partner'

  const handleClaim = async (e) => {
    e.preventDefault()
    setErrorMsg(''); setStatusMsg('')
    if (!claimName.trim() || !claimAddress.trim()) {
      setErrorMsg('Enter restaurant name and street address.')
      return
    }
    try {
      const { data } = await api.post('/api/catalog/restaurants/claim', {
        name: claimName.trim(),
        area: claimArea,
        address: claimAddress.trim(),
        cuisines: claimCuisines.split(',').map((c) => c.trim()).filter(Boolean),
      })
      setRestaurants((current) => [data.restaurant, ...current])
      setSelectedRestaurant(data.restaurant)
      setClaimName(''); setClaimAddress('')
      setStatusMsg(`Published ${data.restaurant.name} on Craveo Lucknow!`)
      setTab('menu')
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Sign in as a food partner to claim a live listing.')
    }
  }

  const handleAddMenuItem = async (e) => {
    e.preventDefault()
    setErrorMsg(''); setStatusMsg('')
    if (!selectedRestaurant) {
      setErrorMsg('Claim or select a restaurant first.')
      return
    }
    if (!dishName.trim() || !Number(dishPrice)) {
      setErrorMsg('Enter dish name and positive price.')
      return
    }
    try {
      const { data } = await api.post(`/api/catalog/restaurants/${selectedRestaurant.slug || selectedRestaurant._id}/menu`, {
        name: dishName.trim(),
        price: Number(dishPrice),
        category: dishCategory,
        vegetarian: dishVeg,
        description: dishDesc.trim(),
      })
      setMenuItems((current) => [...current, data.menuItem])
      setDishName(''); setDishPrice(''); setDishDesc('')
      setStatusMsg(`Added ${data.menuItem.name} to menu.`)
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Could not add menu item.')
    }
  }

  const handleToggleItem = async (item) => {
    try {
      const { data } = await api.patch(`/api/catalog/menu-items/${item._id}`, { available: !item.available })
      setMenuItems((current) => current.map((m) => (m._id === item._id ? data.menuItem : m)))
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Could not update availability.')
    }
  }

  const handleToggleFreshBatch = async (item) => {
    const nextActive = !item.freshBatch?.active
    try {
      const { data } = await api.patch(`/api/catalog/menu-items/${item._id}`, {
        freshBatch: { active: nextActive, label: 'Fresh batch live · 12 left', remaining: 12 },
      })
      setMenuItems((current) => current.map((m) => (m._id === item._id ? data.menuItem : m)))
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Could not update fresh batch.')
    }
  }

  const handlePartnerOrderAdvance = async (order, nextStatus) => {
    try {
      const { data } = await api.patch(`/api/orders/${order._id}/partner-status`, { status: nextStatus })
      setOrders((current) => current.map((o) => (o._id === order._id ? data.order : o)))
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Could not update order status.')
    }
  }

  const handleDeleteReel = async (reelId) => {
    try {
      await api.delete(`/api/food/${reelId}`)
      setReels((current) => current.filter((r) => r._id !== reelId))
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Could not delete reel.')
    }
  }

  const totalLikes = reels.reduce((sum, r) => sum + (r.likeCount || 0), 0)
  const totalSaves = reels.reduce((sum, r) => sum + (r.savesCount || 0), 0)

  return (
    <main className="app-shell partner-studio">
      <header className="simple-page-header">
        <button className="back-button" onClick={() => navigate('/')} aria-label="Back to home">←</button>
        <div>
          <span className="eyebrow">PARTNER STUDIO</span>
          <h1>{isPartner ? session.actor.name : 'Kitchen Console'}</h1>
        </div>
        <button className="primary-button" style={{ marginTop: 0 }} onClick={() => navigate('/create-food')}>
          Upload reel <span>+</span>
        </button>
      </header>

      {!isPartner && (
        <div className="auth-notice">
          <span>Sign in with a Food Partner account to manage live orders, menus, and reels.</span>
          <button onClick={() => navigate('/food-partner/login')}>Partner sign in →</button>
        </div>
      )}

      <section className="partner-metrics" aria-label="Partner ROI metrics">
        <div className="metric-tile"><span>REEL-ATTRIBUTED ORDERS</span><strong>{analytics.attributedOrders}</strong></div>
        <div className="metric-tile"><span>TOTAL REVENUE</span><strong>₹{analytics.totalRevenue}</strong></div>
        <div className="metric-tile"><span>PUBLISHED REELS</span><strong>{reels.length}</strong></div>
        <div className="metric-tile"><span>LIKES & SAVES</span><strong>{totalLikes + totalSaves}</strong></div>
      </section>

      <nav className="restaurant-tabs" aria-label="Partner sections">
        {[
          { id: 'orders', label: 'Orders' },
          { id: 'roi', label: 'Reel ROI' },
          { id: 'menu', label: 'Menu' },
          { id: 'reels', label: 'Reels' },
          { id: 'claim', label: 'Claim Restaurant' },
        ].map((item) => (
          <button key={item.id} className={tab === item.id ? 'is-active' : ''} onClick={() => setTab(item.id)}>
            {item.label}
          </button>
        ))}
      </nav>

      {statusMsg && <p className="studio-banner studio-banner--ok">{statusMsg}</p>}
      {errorMsg && <p className="studio-banner studio-banner--err" role="alert">{errorMsg}</p>}

      {tab === 'orders' && (
        <section className="studio-panel">
          {orders.length > 0 ? orders.map((order) => (
            <article className="order-card" key={order._id}>
              <div className="order-card__top">
                <div>
                  <span className="eyebrow">{order.orderNumber} · {order.mode.toUpperCase()}</span>
                  <h2>{order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</h2>
                  <p>₹{order.total} · {order.deliveryAddress}</p>
                </div>
                <span className="order-status"><i /> {order.status.replace(/_/g, ' ')}</span>
              </div>
              {PARTNER_NEXT[order.status] && (
                <div className="order-card__bottom">
                  <button type="button" onClick={() => handlePartnerOrderAdvance(order, PARTNER_NEXT[order.status])}>
                    Mark {PARTNER_NEXT[order.status].replace(/_/g, ' ')} →
                  </button>
                </div>
              )}
            </article>
          )) : (
            <div className="no-results">
              <h3>No incoming orders yet.</h3>
              <p>Claim a Lucknow restaurant and link dishes to your reels to receive orders here.</p>
            </div>
          )}
        </section>
      )}

      {tab === 'roi' && (
        <section className="studio-panel">
          <div className="studio-row">
            <div>
              <strong>Reel-to-Order Attribution</strong>
              <small>Tracks orders placed directly from Reels alongside total kitchen sales ({analytics.totalOrders} orders)</small>
            </div>
            <strong>₹{analytics.totalRevenue}</strong>
          </div>
          {analytics.topReels?.length > 0 ? (
            <div className="studio-list">
              {analytics.topReels.map((row) => (
                <div className="studio-row" key={row.reelId}>
                  <div>
                    <strong>Reel {row.reelId}</strong>
                    <small>{row.orders} completed/active orders</small>
                  </div>
                  <strong>₹{row.revenue}</strong>
                </div>
              ))}
            </div>
          ) : (
            <div className="no-results">
              <h3>No reel-attributed orders recorded yet.</h3>
              <button onClick={() => navigate('/reels')}>Open Reels to test attribution →</button>
            </div>
          )}
        </section>
      )}

      {tab === 'menu' && (
        <section className="studio-panel">
          {restaurants.length > 1 && (
            <div className="studio-row">
              <strong>Managing Outlet</strong>
              <select
                value={selectedRestaurant?._id || ''}
                onChange={(e) => setSelectedRestaurant(restaurants.find((r) => r._id === e.target.value) || null)}
                aria-label="Select restaurant outlet"
              >
                {restaurants.map((r) => <option key={r._id} value={r._id}>{r.name}</option>)}
              </select>
            </div>
          )}
          <form className="studio-form" onSubmit={handleAddMenuItem}>
            <h3>Add dish to {selectedRestaurant?.name || 'your restaurant'}</h3>
            <div className="studio-grid">
              <input value={dishName} onChange={(e) => setDishName(e.target.value)} placeholder="Dish name (e.g., Galouti Kebab)" />
              <input type="number" min="1" value={dishPrice} onChange={(e) => setDishPrice(e.target.value)} placeholder="Price (₹)" />
              <input value={dishCategory} onChange={(e) => setDishCategory(e.target.value)} placeholder="Category (e.g., Kebabs)" />
              <select value={dishVeg ? 'veg' : 'nonveg'} onChange={(e) => setDishVeg(e.target.value === 'veg')}>
                <option value="veg">Vegetarian</option>
                <option value="nonveg">Non-Vegetarian</option>
              </select>
            </div>
            <input value={dishDesc} onChange={(e) => setDishDesc(e.target.value)} placeholder="Short appetizing description" />
            <button type="submit" className="primary-button">Add dish <span>+</span></button>
          </form>

          <div className="studio-list">
            {menuItems.map((item) => (
              <div className="studio-row" key={item._id}>
                <div>
                  <strong>{item.name}</strong>
                  <small>{item.category} · ₹{Math.round((item.priceMinor || 0) / 100)}</small>
                </div>
                <div className="order-card__actions">
                  <button type="button" onClick={() => handleToggleFreshBatch(item)}>
                    {item.freshBatch?.active ? 'Stop batch' : 'Drop Fresh Batch'}
                  </button>
                  <button type="button" onClick={() => handleToggleItem(item)}>
                    {item.available ? 'In stock (Pause)' : 'Paused (Enable)'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === 'reels' && (
        <section className="studio-panel">
          {reels.length > 0 ? (
            <div className="studio-list">
              {reels.map((reel) => (
                <div className="studio-row" key={reel._id}>
                  <div>
                    <strong>{reel.name}</strong>
                    <small>{reel.category || 'Fresh find'} · {reel.likeCount || 0} likes · {reel.savesCount || 0} saves</small>
                  </div>
                  <button type="button" className="secondary-button" onClick={() => handleDeleteReel(reel._id)}>Delete</button>
                </div>
              ))}
            </div>
          ) : (
            <div className="no-results">
              <h3>No reels uploaded yet.</h3>
              <button onClick={() => navigate('/create-food')}>Upload your first bite →</button>
            </div>
          )}
        </section>
      )}

      {tab === 'claim' && (
        <section className="studio-panel">
          <form className="studio-form" onSubmit={handleClaim}>
            <h3>Claim & publish your Lucknow restaurant</h3>
            <div className="studio-grid">
              <input value={claimName} onChange={(e) => setClaimName(e.target.value)} placeholder="Restaurant name" />
              <select value={claimArea} onChange={(e) => setClaimArea(e.target.value)}>
                {lucknowAreas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
              <input value={claimCuisines} onChange={(e) => setClaimCuisines(e.target.value)} placeholder="Cuisines (comma separated)" />
              <input value={claimAddress} onChange={(e) => setClaimAddress(e.target.value)} placeholder="Full Lucknow street address" />
            </div>
            <button type="submit" className="primary-button">Claim & publish <span>→</span></button>
          </form>
        </section>
      )}
    </main>
  )
}

export default PartnerDashboard

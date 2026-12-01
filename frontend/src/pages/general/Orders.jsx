import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../../lib/api'
import { addToCart, getOrders, updateLocalOrderStatus } from '../../lib/cart'
import { getRestaurant } from '../../lib/marketData'
import '../../App.css'

const STEPS = [
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'on_the_way', label: 'On the way' },
  { key: 'delivered', label: 'Delivered' },
]

const NEXT_STATUS = {
  confirmed: 'preparing',
  preparing: 'on_the_way',
  on_the_way: 'delivered',
}

const Orders = () => {
  const navigate = useNavigate()
  const [orders, setOrders] = useState(getOrders())
  const [isLive, setIsLive] = useState(false)

  useEffect(() => {
    let active = true
    let eventSource
    api.get('/api/orders').then(({ data }) => {
      if (!active || !Array.isArray(data.orders)) return
      setOrders(data.orders)
      setIsLive(true)
      if (typeof EventSource !== 'undefined') {
        const base = import.meta.env.VITE_API_URL || ''
        eventSource = new EventSource(`${base}/api/orders/stream`, { withCredentials: true })
        eventSource.addEventListener('order-update', (event) => {
          try {
            const payload = JSON.parse(event.data)
            setOrders((current) => current.map((o) => (
              o._id === payload.orderId ? { ...o, status: payload.status, paymentStatus: payload.paymentStatus } : o
            )))
          } catch { /* ignore malformed SSE event */ }
        })
      }
    }).catch(() => {})
    return () => {
      active = false
      if (eventSource) eventSource.close()
    }
  }, [])

  const handleStatusUpdate = async (order, nextStatus) => {
    const orderId = order._id || order.id
    if (isLive && order._id) {
      try {
        const { data } = await api.patch(`/api/orders/${order._id}/status`, { status: nextStatus })
        setOrders((current) => current.map((o) => (o._id === order._id ? data.order : o)))
        return
      } catch { /* fallback if session expired */ }
    }
    setOrders(updateLocalOrderStatus(orderId, nextStatus))
  }

  const handleReorder = (order) => {
    const restaurant = getRestaurant(order.restaurantId)
    order.items.forEach((item) => {
      for (let i = 0; i < (item.quantity || 1); i += 1) {
        addToCart({ id: item.itemId, name: item.name, price: item.price, image: item.image }, restaurant.id)
      }
    })
    navigate('/cart')
  }

  return (
    <main className="orders-page">
      <header className="simple-page-header">
        <button className="back-button" onClick={() => navigate('/')} aria-label="Back to home">←</button>
        <div><span className="eyebrow">YOUR TABLE, REMOTE</span><h1>Orders</h1></div>
        <span className="header-count">{orders.length.toString().padStart(2, '0')}</span>
      </header>

      {orders.length ? (
        <section className="orders-list">
          {orders.map((order) => {
            const orderKey = order._id || order.id
            const displayId = order.orderNumber || order.id
            const isCancelled = order.status === 'cancelled'
            const stepIndex = Math.max(0, STEPS.findIndex((s) => s.key === order.status))
            const nextStatus = NEXT_STATUS[order.status]

            return (
              <article className="order-card" key={orderKey}>
                <div className="order-card__top">
                  <div>
                    <span className="eyebrow">
                      ORDER {displayId}
                      {order.isPreviewOrder ? ' · PREVIEW ORDER' : ''}
                    </span>
                    <h2>{order.restaurantName}</h2>
                    <p>{new Date(order.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })} · {(order.mode || 'delivery').toUpperCase()} · {String(order.paymentStatus || 'pending').replace(/_/g, ' ').toUpperCase()}</p>
                  </div>
                  <span className={`order-status ${isCancelled ? 'is-cancelled' : ''}`}>
                    <i /> {isCancelled ? 'Cancelled' : STEPS[stepIndex]?.label || 'Confirmed'}
                  </span>
                </div>

                {!isCancelled && (
                  <div className="order-progress">
                    {STEPS.map((step, index) => (
                      <div className={index <= stepIndex ? 'is-done' : ''} key={step.key}>
                        <span>{index < stepIndex ? '✓' : index + 1}</span>
                        <small>{step.label}</small>
                      </div>
                    ))}
                  </div>
                )}

                <div className="order-items-summary">
                  {order.items.map((item) => (
                    <span key={item.lineId || item.itemId}>
                      {item.quantity}× {item.name}{item.selectedOption ? ` (${item.selectedOption})` : ''}
                    </span>
                  ))}
                  {order.reelId && <span className="reel-attr-pill">Discovered on Reel</span>}
                </div>

                <div className="order-card__bottom">
                  <span>{order.items.reduce((sum, item) => sum + item.quantity, 0)} items · ₹{order.total}</span>
                  <strong>{isCancelled ? 'Refunded / Closed' : `ETA ${order.eta}`}</strong>
                  <div className="order-card__actions">
                    {nextStatus && (
                      <button type="button" onClick={() => handleStatusUpdate(order, nextStatus)}>
                        Track next stage →
                      </button>
                    )}
                    {order.status === 'delivered' && (
                      <button type="button" onClick={() => navigate(`/restaurant/${order.restaurantId}?tab=Reviews`)}>
                        Rate order ★
                      </button>
                    )}
                    {(order.status === 'confirmed' || order.status === 'preparing') && (
                      <button type="button" className="danger-link" onClick={() => handleStatusUpdate(order, 'cancelled')}>
                        Cancel
                      </button>
                    )}
                    <button type="button" onClick={() => handleReorder(order)}>Order again →</button>
                  </div>
                </div>
              </article>
            )
          })}
        </section>
      ) : (
        <div className="orders-empty">
          <div className="orders-empty__stamp">✳</div>
          <span className="eyebrow">YOUR NEXT STORY</span>
          <h2>No orders yet.<br /><em>That can change.</em></h2>
          <p>Start with a reel, find a bite, and make tonight more interesting.</p>
          <button className="primary-button" onClick={() => navigate('/reels')}>Start craving <span>→</span></button>
        </div>
      )}
    </main>
  )
}

export default Orders

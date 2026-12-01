import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { calculateBill, getCart, placeOrder, PROMO_CODES, updateCartItem } from '../../lib/cart'
import { getDefaultAddress, getDinerProfile } from '../../lib/dinerProfile'
import { getRestaurant } from '../../lib/marketData'
import '../../App.css'

const Cart = () => {
  const navigate = useNavigate()
  const [cart, setCart] = useState(getCart())
  const restaurant = getRestaurant(cart.restaurantId)
  const savedAddresses = useMemo(() => getDinerProfile().addresses, [])
  const [address, setAddress] = useState(() => getDefaultAddress())
  const [instructions, setInstructions] = useState('')
  const [mode, setMode] = useState('delivery')
  const [paymentMethod, setPaymentMethod] = useState('upi')
  const [promoInput, setPromoInput] = useState('')
  const [appliedCode, setAppliedCode] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const bill = useMemo(() => calculateBill(cart, mode, appliedCode), [appliedCode, cart, mode])

  useEffect(() => {
    const onStorage = () => setCart(getCart())
    window.addEventListener('storage', onStorage)
    window.addEventListener('craveo:cart-updated', onStorage)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('craveo:cart-updated', onStorage)
    }
  }, [])

  const itemCount = useMemo(() => cart.items.reduce((sum, item) => sum + item.quantity, 0), [cart])
  const update = (itemId, quantity) => setCart(updateCartItem(itemId, quantity))

  const handleApplyPromo = (codeOverride) => {
    const nextCode = (typeof codeOverride === 'string' ? codeOverride : promoInput).trim().toUpperCase()
    setPromoInput(nextCode)
    setAppliedCode(nextCode)
  }

  const handlePlaceOrder = async () => {
    if (!cart.items.length || submitting) return
    if (mode === 'delivery' && !address.trim()) {
      setError('Please enter a drop-off address for delivery.')
      return
    }
    setError('')
    setSubmitting(true)
    try {
      await placeOrder(cart, restaurant, {
        mode,
        deliveryAddress: address,
        instructions,
        promoCode: bill.appliedPromo,
        paymentMethod,
      })
      navigate('/orders')
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not place order. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="cart-page">
      <header className="simple-page-header">
        <button className="back-button" onClick={() => navigate(-1)} aria-label="Go back">←</button>
        <div><span className="eyebrow">YOUR ORDER</span><h1>Checkout</h1></div>
        <span className="header-count">{itemCount.toString().padStart(2, '0')}</span>
      </header>

      {cart.items.length ? (
        <div className="checkout-layout">
          <section>
            <div className="checkout-restaurant">
              <span className="restaurant-avatar">{restaurant.avatar}</span>
              <div><strong>{restaurant.name}</strong><p>{restaurant.eta} · {restaurant.location}</p></div>
              <span className="open-dot">Open</span>
            </div>

            <div className="checkout-block">
              <div className="checkout-block__heading">
                <span className="eyebrow">YOUR BITES</span>
                <button onClick={() => navigate(`/restaurant/${restaurant.id}`)}>Add more +</button>
              </div>
              {cart.items.map((item) => {
                const key = item.lineId || item.itemId
                return (
                  <div className="cart-item" key={key}>
                    <img src={item.image} alt="" />
                    <div>
                      <h3>{item.name}{item.selectedOption ? ` (${item.selectedOption})` : ''}</h3>
                      <strong>₹{item.price}{item.reelId ? ' · via Reel' : ''}</strong>
                    </div>
                    <div className="quantity-control">
                      <button onClick={() => update(key, item.quantity - 1)} aria-label={`Decrease ${item.name}`}>−</button>
                      <span>{item.quantity}</span>
                      <button onClick={() => update(key, item.quantity + 1)} aria-label={`Increase ${item.name}`}>+</button>
                    </div>
                  </div>
                )
              })}
              <label className="address-field">
                <span>KITCHEN INSTRUCTIONS (OPTIONAL)</span>
                <input value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="e.g., Less spicy, extra green chutney" maxLength={200} />
              </label>
            </div>

            <div className="checkout-block">
              <div className="checkout-block__heading"><span className="eyebrow">GET IT HOW?</span></div>
              <div className="mode-toggle">
                <button className={mode === 'delivery' ? 'is-active' : ''} onClick={() => setMode('delivery')}>
                  <strong>Delivery</strong><small>{bill.subtotal >= 499 ? 'FREE above ₹499' : `₹40 · ${restaurant.eta}`}</small>
                </button>
                <button className={mode === 'pickup' ? 'is-active' : ''} onClick={() => setMode('pickup')}>
                  <strong>Pickup</strong><small>Zero delivery fee · 18–24 min</small>
                </button>
              </div>
              {mode === 'delivery' && (
                <>
                  <div className="promo-pills" aria-label="Saved addresses">
                    {savedAddresses.map((addr) => (
                      <button
                        key={addr.id}
                        type="button"
                        className={`crave-chip ${address === addr.line ? 'is-active' : ''}`}
                        onClick={() => setAddress(addr.line)}
                      >
                        {addr.label}: {addr.line.split('·')[0].trim()}
                      </button>
                    ))}
                  </div>
                  <label className="address-field">
                    <span>DROP-OFF ADDRESS</span>
                    <input value={address} onChange={(event) => setAddress(event.target.value)} />
                  </label>
                </>
              )}
            </div>

            <div className="checkout-block">
              <div className="checkout-block__heading"><span className="eyebrow">PROMO & PAYMENT</span></div>
              <div className="promo-row">
                <input value={promoInput} onChange={(e) => setPromoInput(e.target.value)} placeholder="Promo code (CRAVE50 / LUCKNOW20)" aria-label="Promo code" />
                <button type="button" className="secondary-button" onClick={() => handleApplyPromo()}>Apply</button>
              </div>
              <div className="promo-pills">
                {Object.values(PROMO_CODES).map((promo) => (
                  <button key={promo.code} type="button" className={`crave-chip ${bill.appliedPromo === promo.code ? 'is-active' : ''}`} onClick={() => handleApplyPromo(promo.code)}>
                    {promo.code} · {promo.label}
                  </button>
                ))}
              </div>
              {bill.promoError && <p className="form-error">{bill.promoError}</p>}

              <div className="payment-methods" role="radiogroup" aria-label="Payment method">
                {[
                  { id: 'upi', label: 'UPI / GPay / PhonePe' },
                  { id: 'card', label: 'Credit / Debit Card' },
                  { id: 'cod', label: 'Pay on Delivery' },
                ].map((method) => (
                  <button
                    key={method.id}
                    type="button"
                    className={`crave-chip ${paymentMethod === method.id ? 'is-active' : ''}`}
                    onClick={() => setPaymentMethod(method.id)}
                  >
                    {method.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <aside className="bill-card">
            <span className="eyebrow">ORDER SUMMARY</span>
            <h2>One very good<br /><em>decision.</em></h2>
            <div className="bill-lines">
              <span>Item total <strong>₹{bill.subtotal}</strong></span>
              {bill.discount > 0 && <span>Promo ({bill.appliedPromo}) <strong>−₹{bill.discount}</strong></span>}
              <span>Delivery fee <strong>{bill.delivery === 0 ? 'FREE' : `₹${bill.delivery}`}</strong></span>
              <span>Taxes & fees (5%) <strong>₹{bill.taxes}</strong></span>
            </div>
            <div className="bill-total"><span>Total to pay</span><strong>₹{bill.total}</strong></div>
            {error && <p className="form-error">{error}</p>}
            <button className="primary-button checkout-button" onClick={handlePlaceOrder} disabled={submitting}>
              {submitting ? 'Placing order…' : 'Place order'} <span>→</span>
            </button>
            <small className="secure-note">Transparent pricing · No hidden platform surge fees</small>
          </aside>
        </div>
      ) : (
        <div className="cart-empty">
          <div className="cart-empty__number">00</div>
          <span className="eyebrow">NOTHING IN THE BAG</span>
          <h2>Your next order<br /><em>starts with a craving.</em></h2>
          <p>Find something worth adding from the visual food network.</p>
          <button className="primary-button" onClick={() => navigate('/reels')}>Discover bites <span>→</span></button>
        </div>
      )}
    </main>
  )
}

export default Cart

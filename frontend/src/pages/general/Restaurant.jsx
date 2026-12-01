import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import api from '../../lib/api'
import { getMenuForRestaurant, getReelsForRestaurant, getRestaurant } from '../../lib/marketData'
import { sourceLabels } from '../../lib/lucknowData'
import { addToCart, cartCount, getCart, getOrders, makeCartLineId, updateCartItem } from '../../lib/cart'
import { getDinerProfile, getLocalRestaurantReviews, saveLocalRestaurantReview } from '../../lib/dinerProfile'
import '../../App.css'

const Restaurant = () => {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const fallbackRestaurant = useMemo(() => getRestaurant(id), [id])
  const fallbackMenu = useMemo(() => getMenuForRestaurant(fallbackRestaurant.id), [fallbackRestaurant.id])
  const restaurantReels = useMemo(() => getReelsForRestaurant(fallbackRestaurant.id), [fallbackRestaurant.id])

  const [restaurant, setRestaurant] = useState(fallbackRestaurant)
  const [menu, setMenu] = useState(fallbackMenu)
  const [selectedVariants, setSelectedVariants] = useState({})
  const [cart, setCart] = useState(getCart)
  const [addedId, setAddedId] = useState('')
  const [activeTab, setActiveTab] = useState(() => searchParams.get('tab') || 'Menu')
  const [vegOnly, setVegOnly] = useState(() => getDinerProfile().vegDefault)
  const [dishQuery, setDishQuery] = useState('')

  const [reviews, setReviews] = useState(() => getLocalRestaurantReviews(fallbackRestaurant.id))
  const [reviewRating, setReviewRating] = useState(0)
  const [reviewComment, setReviewComment] = useState('')
  const [reviewPhotoUrl, setReviewPhotoUrl] = useState('')
  const [reviewError, setReviewError] = useState('')
  const [reviewSaving, setReviewSaving] = useState(false)

  const hasLocalOrder = useMemo(
    () => getOrders().some((o) => o.restaurantId === restaurant.id && o.status !== 'cancelled'),
    [restaurant.id]
  )

  useEffect(() => {
    setRestaurant(fallbackRestaurant)
    setMenu(fallbackMenu)
    setReviews(getLocalRestaurantReviews(fallbackRestaurant.id))
    let active = true

    api.get(`/api/catalog/restaurants/${id}`).then(({ data }) => {
      if (!active || !data.restaurant) return
      const r = data.restaurant
      setRestaurant({
        ...fallbackRestaurant,
        id: r.slug || r._id,
        name: r.name,
        cuisine: (r.cuisines || []).join(' · ') || fallbackRestaurant.cuisine,
        location: `${r.area}, ${r.city}`,
        rating: r.ratings?.craveo?.rating || fallbackRestaurant.rating,
        reviews: r.ratings?.craveo?.count || fallbackRestaurant.reviews,
        eta: r.etaMinutes ? `${r.etaMinutes.min}–${r.etaMinutes.max} min` : fallbackRestaurant.eta,
        price: r.priceBand || fallbackRestaurant.price,
        isOpen: r.openNow ?? true,
        status: r.openNow ? 'Open now' : 'Closed',
        cover: r.coverImageUrl || fallbackRestaurant.cover,
        story: r.description || fallbackRestaurant.story,
        sources: r.ratings
          ? Object.fromEntries(Object.keys(sourceLabels).map((key) => [key, r.ratings[key]?.rating || '—']))
          : fallbackRestaurant.sources,
      })
      if (Array.isArray(data.menuItems) && data.menuItems.length > 0) {
        setMenu(data.menuItems.map((item) => ({
          id: item._id,
          restaurantId: r.slug || r._id,
          name: item.name,
          description: item.description,
          price: Math.round((item.priceMinor || 0) / 100),
          label: item.vegetarian ? 'Veg' : 'Chef special',
          category: item.category || 'Popular',
          image: item.imageUrl || fallbackRestaurant.cover,
          vegetarian: Boolean(item.vegetarian),
          spice: item.spiceLevel ?? 2,
          prepMinutes: 20,
          freshBatch: item.freshBatch,
          variants: (item.variants || []).map((v) => ({ name: v.name, delta: Math.round((v.priceDeltaMinor || 0) / 100) })),
        })))
      }
    }).catch(() => {})

    api.get(`/api/catalog/restaurants/${id}/reviews`).then(({ data }) => {
      if (!active || !Array.isArray(data.reviews) || data.reviews.length === 0) return
      setReviews(data.reviews)
    }).catch(() => {})

    return () => { active = false }
  }, [id, fallbackMenu, fallbackRestaurant])

  const filteredMenu = useMemo(() => menu.filter((item) => {
    const matchesVeg = !vegOnly || item.vegetarian
    const q = dishQuery.trim().toLowerCase()
    const matchesQuery = !q || `${item.name} ${item.description} ${item.category}`.toLowerCase().includes(q)
    return matchesVeg && matchesQuery
  }), [dishQuery, menu, vegOnly])

  const menuCategories = useMemo(
    () => Array.from(new Set(filteredMenu.map((item) => item.category))),
    [filteredMenu]
  )

  const getActiveVariant = (item) => {
    const variants = item.variants || []
    if (!variants.length) return { name: '', delta: 0 }
    const chosenName = selectedVariants[item.id]
    return variants.find((v) => v.name === chosenName) || variants[0]
  }

  const handleAdd = (item) => {
    const variant = getActiveVariant(item)
    const unitPrice = item.price + (variant.delta || 0)
    const nextCart = addToCart(
      { ...item, price: unitPrice },
      restaurant.id,
      { selectedOption: variant.name }
    )
    setCart(nextCart)
    setAddedId(item.id)
    window.setTimeout(() => setAddedId(''), 1500)
  }

  const handleUpdateQty = (lineId, qty) => {
    setCart(updateCartItem(lineId, qty))
  }

  const getItemQty = (item) => {
    if (cart.restaurantId !== restaurant.id) return 0
    const variant = getActiveVariant(item)
    const lineId = makeCartLineId(item.id, variant.name)
    return cart.items.find((entry) => (entry.lineId || makeCartLineId(entry.itemId, entry.selectedOption)) === lineId)?.quantity || 0
  }

  const submitRestaurantReview = async (event) => {
    event.preventDefault()
    if (!reviewRating || reviewComment.trim().length < 3) {
      setReviewError('Choose a star rating and write at least 3 characters.')
      return
    }
    setReviewError('')
    setReviewSaving(true)
    try {
      const { data } = await api.post(`/api/catalog/restaurants/${restaurant.id}/reviews`, {
        rating: reviewRating,
        comment: reviewComment.trim(),
      })
      setReviews((current) => [data.review, ...current.filter((r) => r._id !== data.review._id)])
      setReviewComment('')
      setReviewPhotoUrl('')
    } catch (error) {
      if (!error.response || error.response.status === 401 || error.response.status === 404) {
        const localReview = {
          _id: `rest-rev-${Date.now()}`,
          rating: reviewRating,
          comment: reviewComment.trim(),
          photoUrl: reviewPhotoUrl.trim(),
          verifiedOrder: hasLocalOrder,
          user: { fullName: 'You' },
          createdAt: new Date().toISOString(),
        }
        setReviews(saveLocalRestaurantReview(restaurant.id, localReview))
        setReviewComment('')
        setReviewPhotoUrl('')
      } else {
        setReviewError(error.response?.data?.message || 'Could not save review.')
      }
    } finally {
      setReviewSaving(false)
    }
  }

  return (
    <main className="restaurant-page">
      <header className="restaurant-topbar">
        <button className="back-button" onClick={() => navigate(-1)} aria-label="Go back">←</button>
        <button className="restaurant-cart" onClick={() => navigate('/cart')}>Bag <span>{cartCount(cart)}</span></button>
      </header>

      <section className="restaurant-hero">
        <img src={restaurant.cover} alt="" />
        <div className="restaurant-hero__veil" />
        <div className="restaurant-hero__content">
          <span className="restaurant-status"><i /> {restaurant.status}</span>
          <h1>{restaurant.name}</h1>
          <p>{restaurant.story}</p>
          <div className="restaurant-facts">
            <span>★ {restaurant.rating} <small>({restaurant.reviews})</small></span>
            <span>⌁ {restaurant.eta}</span>
            <span>{restaurant.price}</span>
          </div>
        </div>
      </section>

      <div className="restaurant-content">
        <div className="restaurant-meta">
          <span>{restaurant.cuisine}</span>
          <span>{restaurant.location}</span>
          <span>Delivery & pickup available</span>
        </div>

        {restaurant.sources && (
          <div className="rating-shelf restaurant-rating-shelf" aria-label="Source-aware ratings">
            {Object.entries(restaurant.sources).map(([key, value]) => (
              <span key={key}><b>{value}</b> ★ <small>{sourceLabels[key]}</small></span>
            ))}
          </div>
        )}

        <nav className="restaurant-tabs" aria-label="Restaurant sections">
          {['Menu', 'Reels', 'Reviews', 'About'].map((tab) => (
            <button key={tab} className={activeTab === tab ? 'is-active' : ''} onClick={() => setActiveTab(tab)}>
              {tab}{tab === 'Reels' && <em>{restaurantReels.length}</em>}
              {tab === 'Reviews' && reviews.length > 0 && <em>{reviews.length}</em>}
            </button>
          ))}
        </nav>

        {activeTab === 'Menu' && (
          <section className="menu-section">
            <div className="menu-heading">
              <div><span className="eyebrow">ORDER WHAT YOU SAW</span><h2>Good things, grouped.</h2></div>
              <span>{filteredMenu.length} items</span>
            </div>
            <div className="menu-controls">
              <input
                type="search"
                value={dishQuery}
                onChange={(e) => setDishQuery(e.target.value)}
                placeholder="Search dishes on this menu"
                aria-label="Search dishes"
                className="menu-search-input"
              />
              <button type="button" className={`crave-chip ${vegOnly ? 'is-active' : ''}`} onClick={() => setVegOnly((v) => !v)}>
                Pure Veg only
              </button>
            </div>
            {menuCategories.map((category) => {
              const items = filteredMenu.filter((item) => item.category === category)
              return items.length ? (
                <div className="menu-group" key={category}>
                  <h3>{category}</h3>
                  {items.map((item) => {
                    const activeVariant = getActiveVariant(item)
                    const unitPrice = item.price + (activeVariant.delta || 0)
                    const lineId = makeCartLineId(item.id, activeVariant.name)
                    const qty = getItemQty(item)
                    return (
                      <article className="menu-item" key={item.id}>
                        <img src={item.image} alt="" />
                        <div className="menu-item__info">
                          <div className="menu-item__badges">
                            <span className={`diet-dot ${item.vegetarian ? 'is-veg' : 'is-nonveg'}`} title={item.vegetarian ? 'Vegetarian' : 'Non-vegetarian'} />
                            <span className="menu-label">{item.label}</span>
                            {item.prepMinutes && <span className="menu-prep">~{item.prepMinutes} min</span>}
                            {item.freshBatch?.active && <span className="fresh-batch-badge">● {item.freshBatch.label}</span>}
                          </div>
                          <h4>{item.name}</h4>
                          <p>{item.description}</p>
                          {item.variants?.length > 0 && (
                            <div className="variant-pills" role="group" aria-label={`Portion options for ${item.name}`}>
                              {item.variants.map((v) => (
                                <button
                                  key={v.name}
                                  type="button"
                                  className={`variant-pill ${activeVariant.name === v.name ? 'is-active' : ''}`}
                                  onClick={() => setSelectedVariants((curr) => ({ ...curr, [item.id]: v.name }))}
                                >
                                  {v.name} {v.delta > 0 ? `+₹${v.delta}` : ''}
                                </button>
                              ))}
                            </div>
                          )}
                          <strong>₹{unitPrice}</strong>
                        </div>
                        {qty > 0 ? (
                          <div className="quantity-control">
                            <button type="button" onClick={() => handleUpdateQty(lineId, qty - 1)} aria-label={`Decrease ${item.name}`}>−</button>
                            <span>{qty}</span>
                            <button type="button" onClick={() => handleUpdateQty(lineId, qty + 1)} aria-label={`Increase ${item.name}`}>+</button>
                          </div>
                        ) : (
                          <button className="add-item" onClick={() => handleAdd(item)} aria-label={`Add ${item.name}`}>
                            {addedId === item.id ? '✓' : '+'}
                          </button>
                        )}
                      </article>
                    )
                  })}
                </div>
              ) : null
            })}
            {filteredMenu.length === 0 && (
              <div className="no-results">
                <h3>No dishes match that filter.</h3>
                <button onClick={() => { setDishQuery(''); setVegOnly(false) }}>Show full menu</button>
              </div>
            )}
          </section>
        )}

        {activeTab === 'Reels' && (
          <section className="restaurant-reels">
            <div className="menu-heading"><div><span className="eyebrow">FROM THE KITCHEN & THE TABLE</span><h2>See it before you taste it.</h2></div></div>
            <div className="restaurant-reel-grid">
              {restaurantReels.map((reel) => (
                <button key={reel.id} onClick={() => navigate(`/reels?reel=${reel.id}`)}>
                  <img src={reel.image} alt={reel.caption} />
                  <span>{reel.source}</span>
                  <strong>{reel.caption}</strong>
                </button>
              ))}
            </div>
          </section>
        )}

        {activeTab === 'Reviews' && (
          <section className="restaurant-reviews">
            <span className="eyebrow">VERIFIED DINERS · TRUST BY PROVENANCE</span>
            <h2>“The food looked good<br />and tasted even better.”</h2>
            <p>Craveo keeps diner notes separate from Google, Zomato, and Swiggy scores — and tags notes from verified orders.</p>

            <form className="review-form restaurant-review-form" onSubmit={submitRestaurantReview}>
              <div className="review-form__heading">
                <h3>Rate {restaurant.name}</h3>
                <div className="rating-picker" aria-label="Choose restaurant rating">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      className={star <= reviewRating ? 'is-selected' : ''}
                      onClick={() => setReviewRating(star)}
                      aria-label={`${star} star${star > 1 ? 's' : ''}`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Share taste, packaging, or delivery notes…"
                maxLength={500}
                rows={3}
              />
              <input
                type="url"
                value={reviewPhotoUrl}
                onChange={(e) => setReviewPhotoUrl(e.target.value)}
                placeholder="Optional dish snap / clip URL"
                className="review-photo-input"
              />
              {reviewError && <p className="form-error">{reviewError}</p>}
              <button className="primary-button" type="submit" disabled={reviewSaving}>
                {reviewSaving ? 'Posting…' : 'Post review'} <span>→</span>
              </button>
            </form>

            {reviews.length > 0 ? (
              <div className="review-list">
                {reviews.map((rev) => (
                  <article className="review-item" key={rev._id}>
                    <div className="review-item__top">
                      <div>
                        <strong>{rev.user?.fullName || 'Craveo diner'}</strong>
                        {rev.verifiedOrder && <span className="verified-badge">Verified order ✓</span>}
                      </div>
                      <span>{'★'.repeat(rev.rating)}</span>
                    </div>
                    <p>{rev.comment}</p>
                    {rev.photoUrl && <img src={rev.photoUrl} alt="Diner food snap" className="review-snap" />}
                  </article>
                ))}
              </div>
            ) : (
              <p className="review-empty">No Craveo diner notes yet — leave the first verified note above.</p>
            )}
          </section>
        )}

        {activeTab === 'About' && (
          <section className="restaurant-about">
            <span className="eyebrow">THE SHORT STORY</span>
            <h2>{restaurant.story}</h2>
            <p>Open today for delivery and pickup. Follow the kitchen for fresh-batch drops, behind-the-scenes prep, and the dishes the neighbourhood is talking about.</p>
            <div className="tag-list">{restaurant.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>
          </section>
        )}
      </div>
    </main>
  )
}

export default Restaurant

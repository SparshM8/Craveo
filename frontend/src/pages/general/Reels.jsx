import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import BrandMark from '../../components/BrandMark'
import api from '../../lib/api'
import { getMenuItem, getRestaurant, reels as staticReels } from '../../lib/marketData'
import { addToCart, cartCount } from '../../lib/cart'
import { getLikedIds, getSavedIds, toggleLiked, toggleSaved } from '../../lib/demoData'
import '../../App.css'

const PLAYLIST_FILTERS = ['All reels', 'Fresh batch', 'Verified order', 'Restaurant']

const Reels = () => {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const initialReelParam = searchParams.get('reel')
  const restaurantFilter = searchParams.get('restaurant')

  const [liveReels, setLiveReels] = useState([])
  const [playlist, setPlaylist] = useState('All reels')
  const [likedIds, setLikedIds] = useState(() => getLikedIds())
  const [savedIds, setSavedIds] = useState(() => getSavedIds())
  const [muted, setMuted] = useState(true)
  const [burst, setBurst] = useState(false)
  const [reportedId, setReportedId] = useState('')
  const [copiedId, setCopiedId] = useState('')
  const [added, setAdded] = useState('')
  const touchStartY = useRef(null)

  useEffect(() => {
    let active = true
    api.get('/api/food').then(({ data }) => {
      if (!active || !Array.isArray(data.foodItems)) return
      const mapped = data.foodItems
        .filter((item) => item.video || item.image)
        .map((item) => ({
          id: item._id,
          restaurantId: item.restaurantSlug || 'lk-001',
          menuItemId: item.menuItemId || item._id,
          dishName: item.name,
          dishPrice: Number(item.price) || 320,
          creator: item.foodPartnerName || item.foodPartner?.name || 'Craveo Partner',
          creatorType: 'Partner video',
          source: item.sourceType || 'Restaurant',
          caption: item.name + (item.description ? ` — ${item.description}` : ''),
          duration: '0:20',
          views: `${(item.likeCount || 12) * 14}`,
          likes: item.likeCount || 0,
          video: item.video,
          image: item.image || 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=1200&q=90',
          accent: '#ff795c',
          isLiveApi: true,
        }))
      setLiveReels(mapped)
    }).catch(() => {})
    return () => { active = false }
  }, [])

  const allReels = useMemo(() => {
    let combined = [...liveReels, ...staticReels]
    if (restaurantFilter) {
      const matching = combined.filter((reel) => reel.restaurantId === restaurantFilter)
      if (matching.length) combined = matching
    }
    if (playlist !== 'All reels') {
      const matching = combined.filter((reel) => reel.source === playlist)
      if (matching.length) combined = matching
    }
    return combined
  }, [liveReels, playlist, restaurantFilter])

  const [activeId, setActiveId] = useState(initialReelParam || '')

  const activeReel = useMemo(() => {
    if (activeId) {
      const exact = allReels.find((reel) => reel.id === activeId)
      if (exact) return exact
    }
    return allReels[0]
  }, [activeId, allReels])

  const resolveReelDish = (reel) => {
    if (reel.isLiveApi) {
      return {
        id: reel.menuItemId || reel.id,
        name: reel.dishName || 'Featured Bite',
        price: reel.dishPrice || 320,
        image: reel.image,
      }
    }
    return getMenuItem(reel.menuItemId)
  }

  const activeIndex = allReels.findIndex((reel) => reel.id === activeReel.id)
  const activeRestaurant = getRestaurant(activeReel.restaurantId)
  const activeItem = resolveReelDish(activeReel)
  const orderedReels = useMemo(
    () => [activeReel, ...allReels.filter((reel) => reel.id !== activeReel.id)],
    [activeReel, allReels]
  )

  const stepReel = useCallback((delta) => {
    const nextIdx = (activeIndex + delta + allReels.length) % allReels.length
    setActiveId(allReels[nextIdx].id)
  }, [activeIndex, allReels])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'ArrowDown') { event.preventDefault(); stepReel(1) }
      if (event.key === 'ArrowUp') { event.preventDefault(); stepReel(-1) }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [stepReel])

  const handleAdd = () => {
    addToCart(activeItem, activeRestaurant.id, { reelId: activeReel.id })
    setAdded(activeItem.id)
    window.setTimeout(() => setAdded(''), 1800)
  }

  const handleLike = async (reel, forceLike = false) => {
    if (forceLike && likedIds.includes(reel.id)) return
    setLikedIds(toggleLiked(reel.id))
    if (reel.isLiveApi) {
      try { await api.post('/api/food/like', { foodId: reel.id }) } catch { /* keep local feedback */ }
    }
  }

  const handleDoubleTap = () => {
    handleLike(activeReel, true)
    setBurst(true)
    window.setTimeout(() => setBurst(false), 650)
  }

  const handleSave = async (reel) => {
    setSavedIds(toggleSaved(reel.id))
    if (reel.isLiveApi) {
      try { await api.post('/api/food/save', { foodId: reel.id }) } catch { /* keep local feedback */ }
    }
  }

  const handleShare = async (reel) => {
    const shareUrl = `${window.location.origin}/reels?reel=${reel.id}`
    try { await navigator.clipboard.writeText(shareUrl) } catch { /* fallback silently */ }
    setCopiedId(reel.id)
    window.setTimeout(() => setCopiedId(''), 1800)
  }

  const handleTouchStart = (e) => {
    touchStartY.current = e.touches?.[0]?.clientY ?? null
  }

  const handleTouchEnd = (e) => {
    if (touchStartY.current === null) return
    const endY = e.changedTouches?.[0]?.clientY ?? touchStartY.current
    const diff = touchStartY.current - endY
    if (Math.abs(diff) > 45) stepReel(diff > 0 ? 1 : -1)
    touchStartY.current = null
  }

  const isLiked = likedIds.includes(activeReel.id)
  const isSaved = savedIds.includes(activeReel.id)
  const displayLikes = (activeReel.likes || 2400) + (isLiked ? 1 : 0)

  return (
    <main className="reels-page">
      <header className="reels-topbar">
        <button className="reels-back" onClick={() => navigate('/')} aria-label="Back to discover">←</button>
        <div className="reels-brand"><BrandMark compact dark /><small>VISUAL FOOD NETWORK</small></div>
        <button className="reels-cart" onClick={() => navigate('/cart')} aria-label="Open cart">Bag <span>{cartCount()}</span></button>
      </header>

      <div className="reels-playlists" role="tablist" aria-label="Reel playlists">
        {PLAYLIST_FILTERS.map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={playlist === item}
            className={`reel-playlist-pill ${playlist === item ? 'is-active' : ''}`}
            onClick={() => { setPlaylist(item); setActiveId('') }}
          >
            {item}
          </button>
        ))}
      </div>

      <div className="reels-layout">
        <section className="reels-stage" aria-label="Food reels">
          <div
            className="reel-card"
            style={{ '--reel-accent': activeReel.accent }}
            onDoubleClick={handleDoubleTap}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            {activeReel.video ? (
              <video key={activeReel.id} src={activeReel.video} className="reel-card__image" autoPlay muted={muted} loop playsInline controls={false} />
            ) : (
              <img src={activeReel.image} alt={activeItem.name} className="reel-card__image" />
            )}
            <div className="reel-card__veil" />
            {burst && <div className="reel-heart-burst" aria-hidden="true">♥</div>}
            <div className="reel-card__top">
              <span className="reel-source">{activeReel.source}</span>
              <div className="reel-nav-controls">
                {activeReel.video && (
                  <button type="button" onClick={() => setMuted((m) => !m)} aria-label={muted ? 'Unmute video' : 'Mute video'}>
                    {muted ? '🔇' : '🔊'}
                  </button>
                )}
                <button type="button" onClick={() => stepReel(-1)} aria-label="Previous reel">↑</button>
                <button type="button" onClick={() => stepReel(1)} aria-label="Next reel">↓</button>
                <span className="reel-duration">{activeReel.duration}</span>
              </div>
            </div>
            <div className="reel-card__content">
              <div className="reel-card__creator">
                <span className="creator-avatar">{activeRestaurant.avatar}</span>
                <span>
                  <strong>{activeReel.creator}</strong>
                  <small>{activeReel.creatorType} · {activeReel.views} views</small>
                </span>
              </div>
              <h1>{activeReel.caption}</h1>
              <p>{activeRestaurant.name} · {activeRestaurant.location}</p>
              <div className="reel-card__actions">
                <button className="reel-order-button" onClick={handleAdd}>
                  {added === activeItem.id ? 'Added to bag ✓' : `Order ${activeItem.name}`} <span>₹{activeItem.price} →</span>
                </button>
                <button className="reel-restaurant-button" onClick={() => navigate(`/restaurant/${activeRestaurant.id}`)}>View restaurant</button>
              </div>
            </div>
            <div className="reel-card__side">
              <button type="button" className={isLiked ? 'is-active' : ''} onClick={() => handleLike(activeReel)} aria-label="Like this reel">
                {isLiked ? '♥' : '♡'}<small>{displayLikes}</small>
              </button>
              <button type="button" className={isSaved ? 'is-active' : ''} onClick={() => handleSave(activeReel)} aria-label="Save this reel">
                ⌑<small>{isSaved ? 'Saved' : 'Save'}</small>
              </button>
              <button type="button" onClick={() => handleShare(activeReel)} aria-label="Share this reel">
                ↗<small>{copiedId === activeReel.id ? 'Copied' : 'Share'}</small>
              </button>
              <button type="button" onClick={() => setReportedId(activeReel.id)} aria-label="Report this reel">
                ⚑<small>{reportedId === activeReel.id ? 'Flagged' : 'Report'}</small>
              </button>
            </div>
          </div>
          <div className="reel-progress">
            {allReels.slice(0, 6).map((reel) => (
              <span key={reel.id} className={reel.id === activeReel.id ? 'is-active' : ''} />
            ))}
          </div>
        </section>
        <aside className="reels-rail">
          <div className="reels-rail__heading">
            <span className="eyebrow">{restaurantFilter ? 'RESTAURANT REELS' : 'SCROLL OR USE ↑ ↓'}</span>
            <h2>For your next craving.</h2>
          </div>
          {orderedReels.map((reel) => {
            const restaurant = getRestaurant(reel.restaurantId)
            const item = resolveReelDish(reel)
            return (
              <button className={`reel-thumb ${reel.id === activeReel.id ? 'is-active' : ''}`} key={reel.id} onClick={() => setActiveId(reel.id)}>
                <img src={reel.image} alt="" loading="lazy" />
                <span><strong>{item.name}</strong><small>{restaurant.name} · {reel.source}</small></span>
                <i>→</i>
              </button>
            )
          })}
          <div className="reels-rail__note"><span>✳</span><p>Double-tap a reel to like, or tap Order to track reel-to-order attribution directly in Partner Studio.</p></div>
        </aside>
      </div>
    </main>
  )
}

export default Reels

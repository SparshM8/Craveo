import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import BrandMark from '../../components/BrandMark'
import api from '../../lib/api'
import { haversineKm, lucknowAreas, lucknowCategories, lucknowRestaurants, sourceLabels } from '../../lib/lucknowData'
import '../../App.css'

const toAreaSlug = (value) => String(value || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
const RatingShelf = ({ sources }) => <div className="rating-shelf">{Object.entries(sources).map(([key, value]) => <span key={key}><b>{value}</b> ★ <small>{sourceLabels[key]}</small></span>)}</div>

const Lucknow = () => {
  const navigate = useNavigate()
  const [area, setArea] = useState('all')
  const [category, setCategory] = useState('All food')
  const [query, setQuery] = useState('')
  const [catalog, setCatalog] = useState(lucknowRestaurants)
  const [isLive, setIsLive] = useState(false)
  const [userCoords, setUserCoords] = useState(null)
  const [nearMeActive, setNearMeActive] = useState(false)
  const [geoNotice, setGeoNotice] = useState('')

  useEffect(() => {
    let mounted = true
    const params = { city: 'Lucknow' }
    if (nearMeActive && userCoords) {
      params.lat = userCoords.lat
      params.lng = userCoords.lng
    }
    api.get('/api/catalog/restaurants', { params }).then(({ data }) => {
      if (!mounted || !Array.isArray(data.restaurants) || !data.restaurants.length) return
      setCatalog(data.restaurants.map((item) => ({
        ...item,
        id: item.id || item.slug || item._id,
        area: toAreaSlug(item.area),
        areaLabel: item.areaLabel || item.area,
        lat: item.location?.coordinates?.[1] ?? item.lat,
        lng: item.location?.coordinates?.[0] ?? item.lng,
        cuisine: item.cuisine || (item.cuisines || []).join(' · '),
        category: item.category || item.cuisines?.[0] || 'All food',
        rating: item.rating || item.ratings?.craveo?.rating || 'New',
        reviewCount: item.reviewCount || item.ratings?.craveo?.count || 0,
        eta: item.eta || `${item.etaMinutes?.min || 25}–${item.etaMinutes?.max || 40} min`,
        price: item.price || item.priceBand || '₹₹',
        cover: item.cover || item.coverImageUrl || 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=1000&q=85',
        open: item.open ?? item.openNow,
        featured: item.featured || item.description || 'Live on Craveo Lucknow',
        sources: item.sources || Object.fromEntries(Object.keys(sourceLabels).map((key) => [key, item.ratings?.[key]?.rating || '—'])),
      })))
      setIsLive(true)
    }).catch(() => {})
    return () => { mounted = false }
  }, [nearMeActive, userCoords])

  const toggleNearMe = () => {
    if (nearMeActive) {
      setNearMeActive(false)
      setGeoNotice('')
      return
    }
    if (!navigator.geolocation) {
      setUserCoords({ lat: 26.8489, lng: 80.9422 })
      setNearMeActive(true)
      setGeoNotice('Sorted from Hazratganj center (GPS unavailable)')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setNearMeActive(true)
        setGeoNotice('Sorted nearest to your live location')
      },
      () => {
        setUserCoords({ lat: 26.8489, lng: 80.9422 })
        setNearMeActive(true)
        setGeoNotice('Location access blocked — sorted from Hazratganj center')
      },
      { timeout: 4000 }
    )
  }

  const filtered = useMemo(() => {
    const withDistance = catalog.map((restaurant) => ({
      ...restaurant,
      distanceKm: userCoords ? haversineKm(userCoords.lat, userCoords.lng, restaurant.lat, restaurant.lng) : null,
    }))
    const matching = withDistance.filter((restaurant) => (
      (area === 'all' || restaurant.area === area) &&
      (category === 'All food' || restaurant.category === category) &&
      `${restaurant.name} ${restaurant.cuisine} ${restaurant.areaLabel}`.toLowerCase().includes(query.toLowerCase())
    ))
    if (nearMeActive) {
      return matching.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999))
    }
    return matching
  }, [area, catalog, category, nearMeActive, query, userCoords])

  const pinAreas = [
    { id: 'gomti-nagar', label: 'GOMTI NAGAR', cls: 'map-label--one', pinCls: 'map-pin--one' },
    { id: 'hazratganj', label: 'HAZRATGANJ', cls: 'map-label--two', pinCls: 'map-pin--two' },
    { id: 'chowk', label: 'CHOWK', cls: 'map-label--three', pinCls: 'map-pin--three' },
    { id: 'aminabad', label: 'AMINABAD', cls: 'map-label--four', pinCls: '' },
  ]

  return (
    <main className="lucknow-page">
      <header className="lucknow-topbar">
        <button className="back-button" onClick={() => navigate('/')} aria-label="Back to home">←</button>
        <div className="lucknow-brand"><BrandMark compact /><small>LUCKNOW / 01</small></div>
        <button className="lucknow-watch" onClick={() => navigate('/reels')}>Watch reels <span>→</span></button>
      </header>
      <div className="catalog-notice">
        <strong>{isLive ? 'LIVE CATALOG' : 'STARTER CATALOG'}</strong>
        <span>{isLive ? 'Connected canonical restaurant records with provider-aware ratings.' : 'Demo records are ready for Google Places, Zomato, Swiggy, Toing, and partner data connections.'}</span>
        <button onClick={() => navigate('/partner')}>Claim a restaurant →</button>
      </div>
      <section className="lucknow-hero">
        <div className="lucknow-hero__copy">
          <span className="eyebrow">THE CITY, SERVED VISUALLY</span>
          <h1>Lucknow is<br /><em>hungry.</em></h1>
          <p>From old-city kebabs to new-school cafés, find the next bite by seeing it first.</p>
          <div className="lucknow-search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search a craving, dish, or area" aria-label="Search Lucknow food" /></div>
          <div className="lucknow-hero-actions">
            <button type="button" className={`near-me-btn ${nearMeActive ? 'is-active' : ''}`} onClick={toggleNearMe}>
              ◎ {nearMeActive ? 'Nearest first ON' : 'Sort Near Me'}
            </button>
            {geoNotice && <small className="geo-note">{geoNotice}</small>}
          </div>
        </div>
        <div className="lucknow-map" aria-label="Lucknow coverage map">
          <div className="map-grid" />
          {pinAreas.map((pin) => (
            <button
              key={pin.id}
              type="button"
              className={`map-label map-pin-btn ${pin.cls} ${area === pin.id ? 'is-active' : ''}`}
              onClick={() => setArea((current) => (current === pin.id ? 'all' : pin.id))}
            >
              {pin.label}
            </button>
          ))}
          <i className="map-pin map-pin--one" /><i className="map-pin map-pin--two" /><i className="map-pin map-pin--three" />
          <div className="map-stamp">TAP<br /><b>PIN</b><br />TO FILTER</div>
        </div>
      </section>
      <section className="lucknow-explore">
        <div className="section-heading"><div><span className="eyebrow">EXPLORE BY NEIGHBOURHOOD</span><h2>Every area has a flavour.</h2></div><span className="result-count">{filtered.length} places</span></div>
        <div className="area-scroller">
          <button className={area === 'all' ? 'is-active' : ''} onClick={() => setArea('all')}>All Lucknow</button>
          {lucknowAreas.map((item) => <button key={item.id} className={area === item.id ? 'is-active' : ''} onClick={() => setArea(item.id)}>{item.name}<small>{item.count}</small></button>)}
        </div>
        <div className="category-scroller lucknow-categories">
          {lucknowCategories.map((item) => <button key={item} className={category === item ? 'is-active' : ''} onClick={() => setCategory(item)}>{item}</button>)}
        </div>
        <div className="lucknow-grid">
          {filtered.map((restaurant) => (
            <article className="lucknow-card" key={restaurant.id} style={{ '--card-color': restaurant.color }}>
              <button className="lucknow-card__image" onClick={() => navigate(`/restaurant/${restaurant.id}`)}>
                <img src={restaurant.cover} alt="" loading="lazy" />
                <span className="lucknow-card__badge">{restaurant.open ? 'OPEN NOW' : 'CLOSED'}</span>
                <span className="lucknow-card__play">▶</span>
              </button>
              <div className="lucknow-card__body">
                <div className="lucknow-card__title">
                  <div>
                    <span className="eyebrow">
                      {restaurant.areaLabel} · {restaurant.eta}
                      {restaurant.distanceKm !== null ? ` · ${restaurant.distanceKm} km` : ''}
                    </span>
                    <h3>{restaurant.name}</h3>
                    <p>{restaurant.cuisine} · {restaurant.price}</p>
                  </div>
                  <span className="card-rating">★ {restaurant.rating}</span>
                </div>
                <p className="lucknow-card__featured">“{restaurant.featured}”</p>
                <RatingShelf sources={restaurant.sources} />
                <div className="lucknow-card__actions">
                  <button onClick={() => navigate(`/reels?restaurant=${restaurant.id}`)}>See reels</button>
                  <button onClick={() => navigate(`/restaurant/${restaurant.id}`)}>View menu <span>→</span></button>
                </div>
              </div>
            </article>
          ))}
        </div>
        {filtered.length === 0 && <div className="no-results"><h3>No bites in this filter yet.</h3><button onClick={() => { setArea('all'); setCategory('All food'); setQuery('') }}>Reset Lucknow</button></div>}
      </section>
      <section className="lucknow-trust">
        <div><span className="eyebrow">RATINGS, WITH RECEIPTS</span><h2>One score is<br /><em>not the story.</em></h2></div>
        <p>Craveo keeps Google Maps, Zomato, Swiggy, and Craveo diner ratings separate—so you know exactly whose opinion you are seeing.</p>
        <button className="primary-button" onClick={() => navigate('/reels')}>See the city in motion <span>→</span></button>
      </section>
    </main>
  )
}

export default Lucknow

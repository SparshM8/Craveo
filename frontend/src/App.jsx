import React from 'react'

import './styles/theme.css'
import AppRoutes from './routes/AppRoutes'
import './App.css'

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error) {
    console.error('Craveo UI error:', error)
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="app-shell not-found-page" role="alert">
          <span className="eyebrow">SOMETHING SLIPPED</span>
          <h1>We hit a kitchen<br /><em>hiccup.</em></h1>
          <p>Please reload the page to restore your Craveo session.</p>
          <button type="button" className="primary-button" onClick={() => window.location.reload()}>
            Reload Craveo <span>→</span>
          </button>
        </main>
      )
    }
    return this.props.children
  }
}

function App() {
  return (
    <ErrorBoundary>
      <AppRoutes />
    </ErrorBoundary>
  )
}

export default App

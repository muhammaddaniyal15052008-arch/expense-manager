import React from 'react'
import ReactDOM from 'react-dom/client'
import {HashRouter} from 'react-router-dom'
import App from './App'
import './index.css'
import AuthGate from './components/AuthGate'
import {CurrencyProvider} from './context/CurrencyContext'

// Mount HashRouter only after Supabase has processed verification/recovery fragments.
ReactDOM.createRoot(document.getElementById('root')).render(
  <AuthGate><React.StrictMode><HashRouter><CurrencyProvider><App /></CurrencyProvider></HashRouter></React.StrictMode></AuthGate>
)

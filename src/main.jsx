import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import './index.css'
import ExpenseContext from './context/ExpenseContext'
import { CurrencyProvider } from './context/CurrencyContext'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HashRouter>
      <ExpenseContext>
        <CurrencyProvider>
          <App />
        </CurrencyProvider>
      </ExpenseContext>
    </HashRouter>
  </React.StrictMode>,
)

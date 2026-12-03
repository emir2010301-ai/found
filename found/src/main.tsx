import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './context/Auth'
import { ToastProvider } from './context/Toast'
import { FavoritesProvider } from './context/Favorites'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode><BrowserRouter><ToastProvider><AuthProvider><FavoritesProvider><App /></FavoritesProvider></AuthProvider></ToastProvider></BrowserRouter></StrictMode>,
)

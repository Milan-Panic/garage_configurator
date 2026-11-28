import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { prefetch3D } from './load3d'

// 3D kreće odmah, dok se nalog i projekti još učitavaju.
prefetch3D()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ChatPage } from './pages/ChatPage'
import { NotFound } from './pages/NotFound'
import { CHRISTMAS } from './lib/holiday'
import './styles.css'

if (CHRISTMAS) document.documentElement.classList.add('xmas')

// biome-ignore lint/style/noNonNullAssertion: #root is in index.html
createRoot(document.getElementById('root')!).render(
  <StrictMode>{location.pathname === '/' ? <ChatPage /> : <NotFound />}</StrictMode>,
)

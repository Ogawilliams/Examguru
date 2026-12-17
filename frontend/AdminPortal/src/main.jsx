import InstitutionBranding from './InstitutionBranding'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import './readability.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <InstitutionBranding portal="Administration" />
    <App />
  </StrictMode>,
)

import './DirectoryPolish.css'

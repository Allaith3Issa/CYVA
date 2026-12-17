import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import SessionProviders from './components/SessionProviders'
import App from './App'
import './variables.css'
import './index.css'

// Browser validation follows the OS language unless the client supplies Arabic messages.
document.addEventListener(
  'invalid',
  (event) => {
    const field = event.target
    if (!(
      field instanceof HTMLInputElement ||
      field instanceof HTMLSelectElement ||
      field instanceof HTMLTextAreaElement
    ))
      return
    const validity = field.validity
    let message = 'تحقق من القيمة المدخلة.'
    if (validity.valueMissing) message = 'هذا الحقل مطلوب.'
    else if (field instanceof HTMLInputElement && validity.rangeOverflow)
      message = 'القيمة القصوى ' + field.max
    else if (field instanceof HTMLInputElement && validity.rangeUnderflow)
      message = 'القيمة الدنيا ' + field.min
    else if (validity.badInput || validity.stepMismatch) message = 'استخدم عدداً صحيحاً.'
    else if (!(field instanceof HTMLSelectElement) && validity.tooShort)
      message = 'الحد الأدنى للأحرف ' + field.minLength
    field.setCustomValidity(message)
  },
  true,
)
document.addEventListener('input', (event) => {
  const field = event.target
  if (
    field instanceof HTMLInputElement ||
    field instanceof HTMLSelectElement ||
    field instanceof HTMLTextAreaElement
  )
    field.setCustomValidity('')
})
const root = document.getElementById('root')
if (root)
  createRoot(root).render(
    <StrictMode>
      <BrowserRouter>
        <SessionProviders>
          <App />
        </SessionProviders>
        <Toaster
          position="bottom-center"
          toastOptions={{
            duration: 4000,
            style: {
              background: 'var(--midnight)',
              color: 'var(--ivory)',
              borderRadius: 'var(--card)',
              direction: 'rtl',
            },
          }}
        />
      </BrowserRouter>
    </StrictMode>,
  )

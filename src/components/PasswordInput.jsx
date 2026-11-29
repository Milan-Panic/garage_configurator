import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

// Polje za lozinku sa dugmetom „oko“: dok kucaš, možeš da vidiš šta si upisao.
export function PasswordInput({ className = '', ...props }) {
  const [shown, setShown] = useState(false)
  return (
    <span className="relative block">
      <input {...props} type={shown ? 'text' : 'password'} className={`${className} pr-11`} />
      <button
        type="button"
        onClick={() => setShown((value) => !value)}
        aria-label={shown ? 'Sakrij lozinku' : 'Prikaži lozinku'}
        aria-pressed={shown}
        title={shown ? 'Sakrij lozinku' : 'Prikaži lozinku'}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-stone-500 hover:text-stone-900"
      >
        {shown ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </span>
  )
}

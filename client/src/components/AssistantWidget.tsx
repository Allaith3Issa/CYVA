import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Sparkles, Send, Minus, RotateCcw } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { chat, errorMessage } from '../api'
import type { ConversationEntry, AssistantReply } from '../types'
import ProductImage from './ProductImage'
import { money } from './display'
import Modal from './Modal'
import Notice from './Notice'
interface Turn extends ConversationEntry {
  reply?: AssistantReply
}
export default function AssistantWidget({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [turns, setTurns] = useState<Turn[]>([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(false)

  const list = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  useEffect(() => {
    if (!open) return
    const media = window.matchMedia('(max-width:767px)')
    const behind = document.querySelectorAll<HTMLElement>(
      '.store-layout > header,.store-layout > main,.store-layout > footer',
    )
    function sync() {
      behind.forEach((element) => {
        element.inert = media.matches
      })
    }
    sync()
    media.addEventListener('change', sync)
    return () => {
      media.removeEventListener('change', sync)
      behind.forEach((element) => {
        element.inert = false
      })
    }
  }, [open])
  useEffect(() => {
    if (open && list.current) list.current.scrollTop = list.current.scrollHeight
  }, [open, turns, busy])
  async function send(text: string, retry = false) {
    const message = text.trim()
    if (!message || busy) return
    setBusy(true)
    setError('')
    const previous = retry ? turns.slice(0, -1) : turns
    const next: Turn[] = [...previous, { role: 'user', content: message }]
    setTurns(next)
    if (!retry) setDraft('')
    try {
      const history = previous
        .slice(-12)
        .map(({ role, content }) => ({ role, content: content.slice(0, 1000) }))
      const reply = await chat(message, history)
      setTurns([...next, { role: 'assistant', content: reply.message, reply }])
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  if (!open) return null
  return (
    <motion.aside
      className="assistant"
      aria-label="مساعد التسوق"
      initial={reduced ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !confirm) onClose()
      }}
    >
      <header className="split">
        <strong className="row">
          <Sparkles size={20} />
          مساعد CYVA
        </strong>
        <div className="row">
          <button
            aria-label="محادثة جديدة"
            className="icon-button"
            disabled={busy}
            onClick={() => setConfirm(true)}
          >
            <RotateCcw size={19} />
          </button>
          <button className="icon-button" aria-label="تصغير" onClick={onClose}>
            <Minus />
          </button>
        </div>
      </header>
      <div className="messages stack" role="log" ref={list}>
        <p>أهلاً بك في CYVA. كيف أساعدك في الاختيار؟</p>
        <small>يستخدم المساعد خدمة ذكاء اصطناعي خارجية. لا تشارك أي معلومات حساسة.</small>
        {!turns.length &&
          ['اقترح لي ساعة رسمية', 'ساعدني في اختيار هدية', 'بدي ساعة وقلادة سوا'].map((s) => (
            <button className="button button-outline" onClick={() => void send(s)} key={s}>
              {s}
            </button>
          ))}
        {turns.map(({ role, content, reply }, i) => (
          <article key={i} className={'bubble ' + (role === 'user' ? 'user' : 'reply')}>
            <p dir="auto">{content}</p>
            {reply && reply.products.length > 0 && (
              <div className="stack">
                <strong>{reply.mode === 'combination' ? 'تشكيلة مقترحة' : 'خيارات مقترحة'}</strong>
                {reply.products.map((p) => (
                  <Link className="line-item" key={p.id} to={'/products/' + p.id} onClick={onClose}>
                    <ProductImage src={p.imageUrl} alt={p.name} />
                    <div>
                      <bdi>{p.name}</bdi>
                      <p>
                        {p.quantity && p.quantity + ' × '}
                        {money(p.price)}
                      </p>
                    </div>
                  </Link>
                ))}
                {reply.combinedTotal !== undefined && (
                  <strong>إجمالي التشكيلة {money(reply.combinedTotal)}</strong>
                )}
              </div>
            )}
          </article>
        ))}
        {busy && <p role="status">يكتب المساعد…</p>}
        {error && (
          <Notice tone="error" retry={() => void send(turns[turns.length - 1].content, true)}>
            {error}
          </Notice>
        )}
      </div>
      <form
        className="search-form"
        onSubmit={(e) => {
          e.preventDefault()
          void send(draft)
        }}
      >
        <input
          autoFocus
          dir="auto"
          placeholder="اكتب رسالتك…"
          aria-label="رسالتك"
          value={draft}
          maxLength={1000}
          onChange={(event) => setDraft(event.target.value)}
        />
        <button className="icon-button" aria-label="إرسال" disabled={busy || !draft.trim()}>
          <Send size={20} />
        </button>
      </form>
      {confirm && (
        <Modal title="بدء محادثة جديدة؟" onClose={() => setConfirm(false)}>
          <p>ستُحذف الرسائل الحالية.</p>
          <button
            className="button button-primary"
            onClick={() => {
              setTurns([])
              setError('')
              setDraft('')
              setConfirm(false)
            }}
          >
            بدء محادثة جديدة
          </button>
        </Modal>
      )}
    </motion.aside>
  )
}

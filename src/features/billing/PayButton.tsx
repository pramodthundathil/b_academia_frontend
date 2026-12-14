import { useState } from 'react'
import { saved, toast } from '../../components/toast'
import { api, messageOf } from '../../lib/api'
import { checkout } from '../../lib/razorpay'
import type { Order } from '../../lib/razorpay'
import type { Invoice } from '../../lib/types'

export function PayButton({ invoice }: { invoice: Invoice }) {
  const [busy, setBusy] = useState(false)
  const path = `/academy/invoices/${invoice.id}`

  async function pay() {
    setBusy(true)
    try {
      const order = await api.post<{ paid: true } | ({ paid: false } & Order)>(`${path}/pay/`)
      if (!order.paid) {
        const proof = await checkout(order)
        if (!proof) return // they closed the window
        await api.post(`${path}/confirm/`, { payment_id: proof.razorpay_payment_id, signature: proof.razorpay_signature })
      }
      await saved(`Invoice ${invoice.number} is paid`)
    } catch (error) {
      toast(messageOf(error), true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <button type="button" className="btn-main" disabled={busy} aria-label={`Pay invoice ${invoice.number}`} onClick={() => void pay()}>
      {busy ? 'Please wait…' : 'Pay now'}
    </button>
  )
}

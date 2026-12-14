import { useState } from 'react'
import { saved, toast } from '../../components/toast'
import { api, messageOf } from '../../lib/api'
import { money } from '../../lib/format'
import type { Order } from '../../lib/razorpay'
import { checkout } from '../../lib/razorpay'

type Props = {
  enrollmentId?: string
  subjectAccessId?: string
  amount?: string
  currency?: string
  label?: string
}

export function StudentPayButton({ enrollmentId, subjectAccessId, amount, currency, label }: Props) {
  const [busy, setBusy] = useState(false)
  const path = subjectAccessId
    ? `/learn/subject-access/${subjectAccessId}`
    : `/learn/enrollments/${enrollmentId}`

  async function pay() {
    setBusy(true)
    try {
      const order = await api.post<{ paid: true } | ({ paid: false } & Order)>(`${path}/pay/`, {})
      if (!order.paid) {
        const proof = await checkout(order)
        if (!proof) return
        await api.post(`${path}/confirm/`, {
          payment_id: proof.razorpay_payment_id,
          signature: proof.razorpay_signature,
        })
      }
      await saved('Payment received — access unlocked!')
    } catch (error) {
      toast(messageOf(error), true)
    } finally {
      setBusy(false)
    }
  }

  const text = label ?? (amount ? `Pay ${money(amount, currency)}` : 'Pay now')
  return (
    <button type="button" className="btn-main" disabled={busy} onClick={() => void pay()}>
      {busy ? 'Please wait…' : text}
    </button>
  )
}

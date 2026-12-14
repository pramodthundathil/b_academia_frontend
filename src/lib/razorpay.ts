// Razorpay's own payment window. Card and bank details never touch our pages.

export type Order = {
  key: string
  script: string
  order_id: string
  amount: number
  currency: string
  name: string
  description: string
  prefill: { name: string; email: string }
}

type Proof = { razorpay_payment_id: string; razorpay_signature: string }
type Options = Omit<Order, 'script'> & { handler: (proof: Proof) => void; modal: { ondismiss: () => void } }

declare global {
  interface Window {
    Razorpay?: new (options: Options) => { open: () => void }
  }
}

/** Loaded only when someone pays, so it slows no other screen. */
function load(src: string): Promise<void> {
  if (window.Razorpay) return Promise.resolve()
  return new Promise((done, fail) => {
    const script = document.createElement('script')
    script.src = src
    script.onload = () => done()
    script.onerror = () => {
      script.remove()
      fail(new Error('Could not open the payment window. Check your connection and try again.'))
    }
    document.head.append(script)
  })
}

/** Opens the window. Gives the proof of payment, or null if it was closed. */
export async function checkout({ script, key, order_id, amount, currency, name, description, prefill }: Order): Promise<Proof | null> {
  await load(script)
  const Razorpay = window.Razorpay
  if (!Razorpay) throw new Error('Could not open the payment window. Please try again.')
  return new Promise((done) => {
    const options: Options = { key, order_id, amount, currency, name, description, prefill, handler: done, modal: { ondismiss: () => done(null) } }
    new Razorpay(options).open()
  })
}

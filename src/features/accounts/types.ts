import type { Payout, Trail } from '../hr/types'
import type { Option, WorkFile } from '../../lib/types'

export type LedgerKind = 'asset' | 'liability' | 'equity' | 'income' | 'expense'
export type Bank = { bank_name?: string; branch?: string; account_number?: string; ifsc?: string }
export type Ledger = Bank & { id: string; code: string; name: string; group: string; group_name: string; kind: LedgerKind; kind_label: string; money: '' | 'cash' | 'bank'; description: string; is_active: boolean; /** The product itself writes to it. */ is_fixed: boolean; /** Debit less credit. */ balance: string | null }
export type LedgerGroup = { id: string; name: string; kind: LedgerKind; kind_label: string; parent: string | null; parent_name: string; order: number; ledgers: number }
export type Line = { ledger: string; code: string; name: string; debit: string; credit: string; detail: string }
export type VoucherType = 'payment' | 'receipt' | 'journal' | 'contra'
export type VoucherRow = {
  id: string
  type: VoucherType
  type_label: string
  day: string
  number: string
  reference: string
  note: string
  total: string
  status: 'draft' | 'waiting' | 'returned' | 'posted' | 'reversed' | 'cancelled'
  status_label: string
  decision_note: string
  by: string
  created_at: string
  approval: Trail | null
}
export type Voucher = VoucherRow & { lines: Line[]; files: WorkFile[]; corrects: string | null; is_own: boolean }
export type Entry = { id: string; code: string; type: string; type_label: string; date: string; note: string; reference: string; total: string; by: string; lines: Line[]; voucher: string | null; bill: { id: string; kind: 'bill' | 'invoice' } | null; reverses: string; reversed_by: string }
export type Payment = {
  id: string
  kind: 'salary' | 'claim' | 'loan' | 'settlement' | 'gratuity' | 'vendor'
  kind_label: string
  payee: string
  about: string
  amount: string
  status: 'waiting' | 'approved' | 'paid' | 'declined' | 'cancelled'
  status_label: string
  asked_by: string
  created_at: string
  decision_note: string
  paid_on: string | null
  paid_from: string
  reference: string
  paid_by: string
  source_id: string
  approval: Trail | null
}
export type Year = { id: string; label: string; first: string; last: string; closed_at: string | null; closed_by: string }
export type EntryType = VoucherType | 'opening' | 'closing'
export type Books = { starts_on: string; year_month: number; locked_until: string | null; pan: string; two_people: boolean; prefixes: Record<EntryType, string>; /** The first day of the GST registration. */ gst_from: string | null; gst_months: 1 | 3; sac: string; state: string; gstin: string; states: Option[] }
export type Openings = { day: string; lines: { ledger: string; code: string; name: string; group: string; amount: string; is_difference: boolean }[] }
export type StatementRow = { id: string; entry: string; date: string; code: string; type_label: string; note: string; detail: string; debit: string; credit: string; balance: string }
export type Statement = { ledger: Ledger; from: string; to: string; before: string; debit: string; credit: string; after: string }
type Row = { id: string | null; code: string; name: string; group: string; kind: LedgerKind }
export type TrialBalance = { from: string; to: string; rows: (Row & { opening: string; debit: string; credit: string; closing: string })[]; totals: Record<'debit' | 'credit' | 'opening_debit' | 'opening_credit' | 'closing_debit' | 'closing_credit', string> }
export type AmountRow = Row & { amount: string }
export type ProfitAndLoss = { from: string; to: string; rows: AmountRow[]; income: string; expense: string; surplus: string }
export type BalanceSheet = { from: string; to: string; rows: AmountRow[]; assets: string; liabilities: string; equity: string; result: string; difference: string }
export type AuditRow = { id: string; action: string; what: string; by: string; reason: string; created_at: string; changes: { field: string; old: unknown; new: unknown }[] }
export type AccountsDashboard = {
  to_approve: number
  payouts?: { waiting: number; to_pay: number; to_pay_sum: string }
  vouchers?: { draft: number; waiting: number }
  cash?: string
  bank?: string
  salaries_to_pay?: string
  claims_to_pay?: string
  taxes_to_pay?: string
  vendors_to_pay?: string
  customers_to_pay?: string
  late?: { bills: number; invoices: number }
  opening_gap?: string
  year?: { label: string; income: string; expense: string; surplus: string }
  months?: { month: string; income: string; expense: string }[]
  latest?: Entry[]
  /** Rows of the bank that are not matched. */
  bank_rows?: { rows: number; ledger: string | null }
  gst?: { first: string; last: string; what: 'settle' | 'file'; due: { gstr1: string; gstr3b: string } } | null
}

/** One payment with what it is made of and what is posted about it. */
export type PaymentDetail = Payment & { facts: { label: string; kind: 'amount' | 'day' | 'text'; value: string }[]; receipts: WorkFile[]; entries: Entry[]; can: { ask_again: boolean; take_back: boolean } }
export type Party = { id: string; kind: 'vendor' | 'customer'; name: string; phone: string; email: string; address: string; gstin: string; state: string; pan: string; terms: number; note: string; member: string | null; is_active: boolean; left: string | null }
export type BillKind = 'bill' | 'invoice'
export type BillRow = {
  id: string
  kind: BillKind
  party: string
  party_name: string
  number: string
  day: string
  due_on: string
  note: string
  total: string
  paid: string
  left: string
  status: VoucherRow['status']
  status_label: string
  decision_note: string
  by: string
  created_at: string
  approval: Trail | null
  payout: Payout | null
}
type Named = { name: string; address: string; gstin: string }
export type Head = 'cgst' | 'sgst' | 'igst'
export type Taxed = Record<'taxable' | Head, string>
export type BillLine = { ledger: string; name: string; detail: string; quantity: string; rate: string; amount: string; tax: string | null; tax_name: string; tax_rate: string; hsn: string; claim: boolean } & Taxed
export type Bill = BillRow & { lines: BillLine[]; files: WorkFile[]; parties: { to: Named & { phone: string; email: string }; sender: Named; place: string; place_name: string; is_registered: boolean }; party_state: string; entry: string | null; place: string; inclusive: boolean; reverse_charge: boolean; round_off: string; tax_lines: (Taxed & { rate: string })[]; credit: { amount: string; month: string | null; held: boolean } | null } & Taxed
export type Received = { id: string; number: string; invoice: string; invoice_number: string; party_name: string; amount: string; received_on: string; into: string; reference: string; undone_note: string; by: string; entry: string | null }
export type Fee = { id: string; student: string; course: string; amount: string; method_label: string; reference: string; paid_at: string; in_books: boolean; is_before: boolean }

// --- GST
export type TaxCode = { id: string; name: string; kind: 'taxable' | 'nil' | 'exempt' | 'outside'; kind_label: string; rate: string; first: string | null; last: string | null; is_active: boolean }
type Heads = Record<Head, string>
export type GstReturn = { id: string; title: string; first: string; last: string; to_pay: string; filed_on: string | null; reference: string; entry: string | null; by: string; created_at: string }
export type GstPeriod = {
  is_on: true
  first: string
  last: string
  return: GstReturn | null
  can_settle: boolean
  is_over: boolean
  due: { gstr1: string; gstr3b: string }
  figures: Record<'sales' | 'exempt' | 'outside' | 'reverse' | 'bought' | 'bought_reverse' | 'bought_import' | 'not_claimed' | 'bought_exempt', Taxed> & Record<'before' | 'credit' | 'spent' | 'cash' | 'left', Heads> & { used: { from: Head; to: Head; amount: string }[]; reverse_cash: string; to_pay: string }
  others: { place: string; place_name: string; taxable: string; igst: string }[]
  next_open: string
  /** Fees and invoices in the books that no GST was given to. */
  posted_without: number
  payable: { id: string; name: string; left: string }
}
export type GstOverview = GstPeriod | { is_on: false }
export type TaxRow = Taxed & { id: string; day: string; month: string | null; number: string; name: string; gstin: string; place_name: string; is_reverse: boolean; is_claimed: boolean; kind_label: string; rate: string; hsn: string; total: string; bill: string | null; entry: string }
export type GstSales = {
  first: string
  last: string
  small: (Taxed & { place: string; place_name: string; rate: string })[]
  hsn: (Taxed & { business: boolean; hsn: string; rate: string; units: string })[]
  documents: { name: string; first: string; last: string; count: number; cancelled: number }[]
}

// --- bank statements
/** `amount` is more than nothing for money that came in. */
export type BookLine = { id: string; entry: string; date: string; code: string; note: string; reference: string; amount: string }
export type BankRow = { id: string; day: string; text: string; reference: string; amount: string; balance: string | null; match: { id: string; how: string; how_label: string; entries: BookLine[]; by: string } | null; voucher: { id: string; status: VoucherRow['status']; status_label: string } | null }
export type BankStatement = { id: string; file_name: string; first: string; last: string; added: number; known: number; by: string; created_at: string }
export type BankCheck = { id: string; until: string; books: string; bank: string; waiting: string; by: string; created_at: string }
export type Part = 'day' | 'text' | 'reference' | 'out' | 'in' | 'amount' | 'side' | 'balance'
export type Look = { head: number; columns: Partial<Record<Part, number>>; names: string[]; rows: string[][]; before: string[]; known: number; count: number; skipped: number; first: string | null; last: string | null; money_in: string; money_out: string; closing: string | null; wrong_on: string | null }
type Nothing = { first: null; until: null; checked_until: string | null }
type Agreed = { first: string; until: string; last: string; checked_until: string | null; books: string; bank: string | null; not_in_bank_in: string; not_in_bank_out: string; not_in_bank: number; not_in_books_in: string; not_in_books_out: string; not_in_books: number; expected: string; difference: string | null; older: number }
export type BankSummary = { ledger: { id: string; name: string; account_number: string } } & (Nothing | Agreed)
export type Suggested = { lines: BookLine[]; invoices: { id: string; number: string; party: string; day: string }[]; payouts: { id: string; payee: string; about: string }[] }

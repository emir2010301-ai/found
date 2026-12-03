export type ItemType = 'lost' | 'found'
export type Status = 'pending' | 'active' | 'returning' | 'returned' | 'closed' | 'rejected'
export interface Category { id: number; name: string; icon: string; hide_photo: boolean; sort: number }
export interface Profile { id: string; full_name: string; role: 'user' | 'admin'; is_blocked: boolean }
export interface Item {
  id: string; code: string; owner_id: string; type: ItemType; title: string; category_id: number
  description: string; event_date: string; location: string; photo_path: string | null
  status: Status; created_at: string; categories: Category | null
}
export interface Claim {
  id: string; item_id: string; claimant_id: string; reason: string; extra: string | null; contact: string
  status: 'pending' | 'approved' | 'rejected'; admin_note: string | null; created_at: string
  items: { title: string; code: string; item_private: { contact: string; secret_details: string | null } | null } | null
  profiles?: { full_name: string } | null
}
export interface Notice { id: number; message: string; link: string | null; is_read: boolean; created_at: string }

export const STATUS: Record<Status, { label: string; cls: string }> = {
  pending: { label: 'На проверке', cls: 'bg-amber-50 text-amber-700' },
  active: { label: 'Активно', cls: 'bg-blue-50 text-accent' },
  returning: { label: 'В процессе возврата', cls: 'bg-violet-50 text-violet-700' },
  returned: { label: 'Возвращено владельцу', cls: 'bg-emerald-50 text-emerald-700' },
  closed: { label: 'Закрыто', cls: 'bg-neutral-100 text-muted' },
  rejected: { label: 'Отклонено', cls: 'bg-red-50 text-red-700' },
}
export const ITEM_SELECT = '*, categories(*)'
export const fmtDate = (s: string) => new Date(s).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
export const today = () => new Date().toLocaleDateString('sv-SE')

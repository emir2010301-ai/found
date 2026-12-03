import { supabase, BUCKET, isConfigured } from './supabase'

export function errorText(e: unknown): string {
  if (!isConfigured) return 'База данных ещё не подключена (см. README).'
  const m = (e as { message?: string })?.message ?? ''
  if (/invalid login/i.test(m)) return 'Неверный e-mail или пароль.'
  if (/email not confirmed/i.test(m)) return 'Подтвердите e-mail по ссылке из письма.'
  if (/already registered/i.test(m)) return 'Этот e-mail уже зарегистрирован.'
  if (/one_pending_claim/i.test(m)) return 'Вы уже подали заявку на это объявление.'
  if (/categories_name_key/i.test(m)) return 'Такая категория уже есть.'
  if (/foreign key.*categor|items_category_id_fkey/i.test(m)) return 'Категория используется в объявлениях.'
  if (/row-level security/i.test(m)) return 'Недостаточно прав для этого действия.'
  if (/failed to fetch/i.test(m)) return 'Нет соединения с сервером. Проверьте интернет.'
  if (/check constraint/i.test(m)) return 'Проверьте заполнение полей.'
  return m || 'Что-то пошло не так. Попробуйте ещё раз.'
}

const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
const MAX = 5 * 1024 * 1024

/** Проверяет тип, размер и сигнатуру файла. Возвращает текст ошибки или null. */
export async function checkImage(f: File): Promise<string | null> {
  if (!TYPES[f.type]) return 'Допустимы только JPG, PNG и WEBP.'
  if (f.size > MAX) return 'Файл больше 5 МБ.'
  const b = new Uint8Array(await f.slice(0, 12).arrayBuffer())
  const jpg = b[0] === 0xff && b[1] === 0xd8
  const png = b[0] === 0x89 && b[1] === 0x50
  const webp = String.fromCharCode(...b.slice(8, 12)) === 'WEBP'
  return jpg || png || webp ? null : 'Файл повреждён или не является изображением.'
}

export async function uploadPhoto(userId: string, f: File): Promise<string> {
  const path = `${userId}/${crypto.randomUUID()}.${TYPES[f.type]}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, f, { contentType: f.type })
  if (error) throw error
  return path
}

export async function removePhoto(path: string | null) {
  if (path) await supabase.storage.from(BUCKET).remove([path])
}

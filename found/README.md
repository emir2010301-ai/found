# FOUND — бюро находок колледжа
Lost something? Find it here.

React · TypeScript · Tailwind CSS · React Router · Supabase. Нужен Node.js 18+.

## Подключение Supabase
1. Создайте проект на https://supabase.com.
2. **SQL Editor** → вставьте весь `supabase/schema.sql` → **Run** (один раз, в пустом проекте). Он создаёт таблицы, права (RLS), функции и приватный бакет `item-photos`.
3. **Project Settings → API**: скопируйте Project URL и ключ `anon` (или publishable).
4. `cp .env.example .env` и вставьте значения. Ключ `service_role` в сайт не вставляйте никогда.
5. **Authentication → URL Configuration**: Site URL `http://localhost:5173`, Redirect URLs `http://localhost:5173/**` (после публикации добавьте адрес сайта).

## Запуск
    npm install
    npm run dev       # http://localhost:5173
    npm run build     # проверка типов и сборка в dist/

## Первый администратор
Зарегистрируйтесь на сайте, затем в SQL Editor:

    update profiles set role = 'admin'
    where id = (select id from auth.users where email = 'ваш@email');

## Настройка под колледж
Название, кабинет, часы и e-mail: `src/config.ts`.

## Публикация
Vercel: импортируйте репозиторий, добавьте две переменные из `.env` (`vercel.json` уже настроен).
На другом хостинге направьте все пути на `index.html`.
Для реальных пользователей подключите свой SMTP (Authentication → Emails): встроенная почта Supabase сильно ограничена.
Чтобы регистрировались только люди колледжа, ограничьте домен e-mail (Auth Hooks → Before User Created).

## Структура
    src/components  общие элементы интерфейса
    src/context     авторизация, уведомления на экране, избранное
    src/lib         клиент Supabase, типы, проверки
    src/pages       страницы
    supabase        схема базы

## Защита данных
- Контакты и скрытые приметы лежат в `item_private`: доступ только у автора и администратора.
- Номера (5+ цифр) и e-mail в публичном тексте маскируются в базе.
- Фото в приватном хранилище; для категории «Документы» их видят только автор и администратор. Цифры на самих изображениях автоматически не распознаются: проверяйте фото при модерации.
- Статусы и роли защищены триггерами, а не только интерфейсом.

## Ограничения
- Пользователей можно блокировать; полное удаление аккаунта — в Supabase Dashboard.
- Уведомления только внутри сайта, без e-mail и push.
- Фото удалённых аккаунтов остаются в хранилище, удаляйте их вручную.

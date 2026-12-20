# Aspiro Academy LMS Lite

O'zbek tilidagi (lotin yozuvi), mobilga moslashtirilgan, gamifikatsiyali (Coin & Reyting) **Learning Management System (LMS)** web ilovasi. **Next.js (App Router)**, **TypeScript**, **Tailwind CSS** va **Supabase** (PostgreSQL, Auth, Realtime, Storage) asosida qurilgan bo'lib, Supabase va Vercel bepul (Free Tier) tariflarida to'liq ishlaydi.

---

## Asosiy imkoniyatlar

### Admin / O'qituvchi paneli (`/admin`)
- **Bosh sahifa:** O'quvchilar va guruhlar soni, bugungi davomat foizi, oylik to'lovlar statistikasi va **Tug'ilgan kunlar** bloki (`+20 coin` bir bosishda, dublikatsiz).
- **Davomat:** Guruh va sana bo'yicha `Keldi` / `Kechikdi` / `Kelmadi`. `Keldi` belgilanganda avtomatik `+1 coin`, bekor qilinganda avtomatik qaytarish. **Ko'p tanlash** rejimi orqali bir necha o'quvchiga bir vaqtda coin yozish.
- **Coin qo'shish modali:** Oldindan sozlangan 9 ta qoida (maksimal limit nazorati bilan) hamda erkin miqdor / jarima ayirish rejimi.
- **Oylik to'lovlar:** Oy/yil va guruh kesimida `To'ladi` / `Qisman` / `To'lamadi` nazorati. Oyning 10-sanasigacha to'liq to'laganlarga avtomatik `+15 coin`.
- **Sovg'alar do'koni:** Sovg'a qo'shish/tahrirlash/yashirish, Supabase Storage (`rewards` bucket) ga rasm yuklash va o'quvchiga atomik tarzda sovg'a topshirish (`redeem_reward` RPC).
- **O'quvchilar va Guruhlar:** Guruhlar CRUD, o'quvchi yaratish (`username` + parol, email tasdiqlashsiz), tahrirlash, guruhini o'zgartirish va parolini yangilash.

### O'quvchi portali (`/student`, Mobile-First & PWA)
- **Asosiy:** Real vaqtda yangilanuvchi (Supabase Realtime) Coin balansi kartasi, guruh va akademiya reytingidagi o'rin, oylik davomat soni.
- **Reyting:** `Mening guruhim` va `Umumiy` tablari, Top-3 podium (Oltin / Kumush / Bronza).
- **Sovg'alar:** 2 ustunli vizual katalog, har bir sovg'a uchun progress bar (`"Yana X coin kerak"` yoki `"Olishingiz mumkin!"`).
- **Tarix:** Barcha `+` / `-` coin tarixi va oylik davomat ro'yxati.

---

## O'rnatish va ishga tushirish

### 1. Supabase loyihasini sozlash
1. [Supabase](https://supabase.com) da yangi loyiha yarating.
2. **SQL Editor** ga kiring va [`supabase/schema.sql`](supabase/schema.sql) faylining barcha kodini nusxalab **Run** tugmasini bosing.
   - Bu barcha 8 ta jadval, 9 ta `coin_reasons` qoidasi, `coin_balance` triggeri, RLS qoidalari, `get_leaderboard` va `redeem_reward` RPC funksiyalari, Realtime hamda `rewards` Storage bucketini avtomatik yaratadi.
3. *(Ixtiyoriy)* **Storage -> Buckets** bo'limida `rewards` bucketi **Public** ekanligini tekshiring (yuqoridagi SQL uni avtomatik yaratadi).
4. *(Ixtiyoriy)* Agar 4–5 belgili qisqa PIN-kodlar ishlatmoqchi bo'lsangiz, **Authentication -> Providers -> Email** bo'limida minimal parol uzunligini o'zgartirishingiz mumkin (standart 6 belgi).

### 2. Birinchi Admin hisobini yaratish
1. Supabase Dashboard -> **Authentication -> Users -> Add user -> Create new user**.
2. **Email:** `admin@aspiro.local` (yoki `ustoz@aspiro.local` — login sifatida `admin` yoki `ustoz` ishlatiladi).
3. **Password:** O'zingiz xohlagan kuchli parol (kamida 6 belgi).
4. **Auto Confirm User** belgisini yoqing va **Create user** bosing.
5. Yaratilgan userning **UUID** sini nusxalang va SQL Editor da quyidagini ishga tushiring:

```sql
insert into public.profiles (id, full_name, username, role)
values (
  'BU_YERGA_USER_UUID_QOYING',
  'Aspiro Admin',
  'admin',
  'admin'
);
```

Endi ilovada `/login` sahifasiga kirib, Login: `admin` va parolingiz bilan tizimga kirishingiz mumkin!

### 3. Muhit o'zgaruvchilarini (`.env.local`) sozlash
`.env.local.example` faylidan nusxa olib `.env.local` yarating va Supabase **Settings -> API** dan 3 ta kalitni kiriting:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY
```

### 4. Lokal ishga tushirish
```bash
npm install
npm run dev
```
Brauzerda `http://localhost:3000` ni oching.

### 5. Vercel ga joylashtirish (Deploy)
1. Loyihani GitHub repository ga yuklang.
2. [Vercel](https://vercel.com) da **Add New Project** -> GitHub repository ni tanlang.
3. **Environment Variables** bo'limiga `.env.local` dagi 3 ta kalitni qo'shing (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`).
4. **Deploy** tugmasini bosing. Tayyor!

# 🍽️ Receptlådan

En delad receptbok för familj/vänner. Spara recept ni snappar upp från mejl, bilder eller länkar — allt på ett ställe, med egna "receptlådor" per person.

Byggd som en enda fristående webbsida (`index.html`), värd gratis på GitHub Pages, med [Supabase](https://supabase.com) som databas.

---

## ✨ Funktioner

- **Flera receptlådor** – varje person väljer eller skapar sin egen låda första gången de öppnar appen. Ingen inloggning eller lösenord krävs.
- **Alla recept / Mina recept** – bläddra i allas recept, eller filtrera till bara din egen låda.
- **Kopiera recept** – gilla någon annans recept? Kopiera det till din egen låda med en knapptryckning. Man kan bara redigera/ta bort sina egna recept.
- **Spara vad som helst** – receptnamn, taggar, en länk, fri text/anteckning, och flera bilder per recept.
- **Hämta info automatiskt** – klistra in en länk och låt appen försöka hämta titel, bild och (om sajten har strukturerad receptdata) ingredienslistan automatiskt från sidan.
- **Zoombara bilder** – bra när receptet ligger inbakat i en bild (t.ex. ett foto av en kokbokssida).
- **Egna taggar** – lägg till, byt namn på eller ta bort taggar/kategorier (förrätt, huvudrätt, fisk, kött, osv.) via "Hantera taggar".
- **Betygsätt recept** – klicka på 1–5 stjärnor för att sätta ditt eget betyg. Varje person i receptlådan har sitt eget betyg, och kortet visar snittet av allas betyg.
- **Favoriter** – hjärtmarkera vems recept som helst och hitta dem snabbt igen under "Favoriter", utan att behöva kopiera dem till din egen låda.
- **Kommentarer** – skriv korta kommentarer på vilket recept som helst (t.ex. "bytte ut X mot Y"), synliga för alla i receptlådan. Man kan bara ta bort sina egna kommentarer.
- **Ljust/mörkt läge** – växla tema med knappen uppe i hörnet, valet sparas i din webbläsare.
- **Veckoplanering** – planera din vecka med recept från hela receptlådan, eller låt "Slumpa förslag" fylla tomma dagar automatiskt (med viss variation om recepten är taggade t.ex. Fisk/Kött/Vegetariskt). Markera recept som "Vardagsmat" så prioriterar slumpningen dem automatiskt, med en kryssruta för att ändå inkludera allt inför en högtidsvecka.
- **Kategoriserad inköpslista** – veckans inköpslista grupperas automatiskt per kategori (t.ex. Frukt & grönt, Kött & fisk, Mejeri & kylvaror) via en delad ingrediensbank. Nya/okategoriserade ingredienser hamnar under "Okategoriserat" med en liten väljare för att kategorisera dem direkt i listan — gjort en gång minns appen det nästa gång samma ingrediens dyker upp. Hela ingrediensbanken kan ses, sökas igenom och redigeras via "Hantera ingrediensbank".
- **Städa ospecificerade ingredienser** – en genomgång av alla recept som listar ingredienser som inte matchar ingrediensbanken (t.ex. "svartpeppar (finmald)" istället för bara "svartpeppar"), med en "Städa text"-knapp som tar bort skräptecken och "✨ Föreslå med AI" som låter Gemini föreslå rensat namn + kategori för alla på en gång — granska och tryck "Spara alla" för att godkänna.
- **Ingredienser med mängd + rubriker** – varje ingrediens sparas uppdelad i mängd och namn (t.ex. "2 dl" + "vetemjöl"), vilket gör kategoriseringen i inköpslistan tillförlitlig. Recept med flera delar (t.ex. en paj) kan ha egna rubriker i ingredienslistan, som "Pajdeg:" och "Fyllning:" — skriv bara en rad som slutar på ":" så blir den en rubrik istället för en ingrediens.
- **Sök, filtrera och sortera** – sök på namn eller anteckningstext, filtrera på taggar, sortera på senast tillagda, bokstavsordning, betyg, senast öppnad eller populärast (flest öppningar).
- **Export** – exportera allt som en JSON-backup, eller som en snygg utskriftsvänlig PDF (med klickbara länkar), som respekterar aktiva filter.

---

## 🧱 Teknik

- Ren HTML/CSS/JavaScript – inget byggsteg, inga beroenden att installera
- [Supabase](https://supabase.com) (Postgres-databas) som backend, via `@supabase/supabase-js`
- [jsPDF](https://github.com/parallax/jsPDF) för PDF-export
- Hostas gratis via **GitHub Pages**
- Ett **GitHub Actions**-jobb håller Supabase-projektet vaket (gratisprojekt pausas annars efter 7 dagars inaktivitet)

---

## 🚀 Komma igång från grunden

Om ni någon gång behöver sätta upp allt på nytt (t.ex. nytt Supabase-projekt), kör detta i **Supabase SQL Editor**, i den här ordningen:

```sql
-- Användare / receptlådor
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);
alter table users enable row level security;
create policy "allow all" on users for all using (true) with check (true);

-- Taggar
create table if not exists tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);
alter table tags enable row level security;
create policy "allow all" on tags for all using (true) with check (true);

insert into tags (name) values
  ('Förrätt'),('Huvudrätt'),('Efterrätt'),('Fisk'),('Kött'),('Vegetariskt'),('Bakning'),('Snabbmat')
on conflict (name) do nothing;

-- Recept
create table if not exists recipes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tags text[] default '{}',
  link text,
  note text,
  ingredients text[] default '{}',
  images text[] default '{}',
  copied_from uuid references recipes(id) on delete set null,
  owner_id uuid references users(id),
  created_at timestamptz default now(),
  view_count integer not null default 0,
  last_viewed_at timestamptz
);
alter table recipes enable row level security;
create policy "allow all" on recipes for all using (true) with check (true);
-- Om du redan hade recipes-tabellen sedan tidigare (t.ex. uppgraderar en befintlig
-- installation) skapar inte raderna ovan kolumnerna — kör även dessa rader, de är
-- säkra att köra om (gör inget om kolumnen redan finns):
alter table recipes add column if not exists ingredients text[] default '{}';
alter table recipes add column if not exists view_count integer not null default 0;
alter table recipes add column if not exists last_viewed_at timestamptz;
alter table recipes add column if not exists is_everyday boolean not null default false;
-- Delar upp ingredienser i mängd + ingrediens (t.ex. "2 dl" + "vetemjöl").
-- Appen migrerar automatiskt alla befintliga recepts fria ingredienstext hit
-- första gången de laddas efter att den här kolumnen finns — ingen manuell
-- datamigrering behövs utöver att köra raden nedan.
alter table recipes add column if not exists ingredients_structured jsonb not null default '[]'::jsonb;

-- Betyg
create table if not exists ratings (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references recipes(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  created_at timestamptz default now(),
  unique (recipe_id, user_id)
);
alter table ratings enable row level security;
create policy "allow all" on ratings for all using (true) with check (true);

-- Favoriter
create table if not exists favorites (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references recipes(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz default now(),
  unique (recipe_id, user_id)
);
alter table favorites enable row level security;
create policy "allow all" on favorites for all using (true) with check (true);

-- Veckoplan
create table if not exists meal_plan (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  plan_date date not null,
  recipe_id uuid not null references recipes(id) on delete cascade,
  created_at timestamptz default now(),
  unique (user_id, plan_date)
);
alter table meal_plan enable row level security;
create policy "allow all" on meal_plan for all using (true) with check (true);

-- Kommentarer
create table if not exists comments (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references recipes(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  text text not null,
  created_at timestamptz default now()
);
alter table comments enable row level security;
create policy "allow all" on comments for all using (true) with check (true);

-- Kategorier för ingrediensbanken (styr ordningen i inköpslistan)
create table if not exists shop_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort_order integer not null default 0
);
alter table shop_categories enable row level security;
create policy "allow all" on shop_categories for all using (true) with check (true);

insert into shop_categories (name, sort_order) values
  ('Frukt & grönt', 1), ('Kött & fisk', 2), ('Mejeri & kylvaror', 3),
  ('Bröd & skafferi', 4), ('Fryst', 5), ('Kryddor & smaksättare', 6), ('Övrigt', 7)
on conflict (name) do nothing;

-- Ingrediensbank: vilken kategori en viss ingrediens hör till, för den kategoriserade inköpslistan
create table if not exists ingredient_bank (
  id uuid primary key default gen_random_uuid(),
  ingredient text not null unique,
  category_id uuid references shop_categories(id) on delete set null,
  created_at timestamptz default now()
);
alter table ingredient_bank enable row level security;
create policy "allow all" on ingredient_bank for all using (true) with check (true);

-- Skapa en första receptlåda
insert into users (name) values ('Irene') on conflict (name) do nothing;
```

### Förfyll ingrediensbanken med vanliga ingredienser (valfritt)

Kör detta i Supabase SQL Editor (efter `shop_categories`/`ingredient_bank`-tabellerna ovan) för att slippa kategorisera de vanligaste ingredienserna själv. Skriver inte över något ni redan kategoriserat manuellt (`on conflict do nothing`).

```sql
insert into ingredient_bank (ingredient, category_id)
select v.ingredient, c.id from (values
  ('lök', 'Frukt & grönt'),
  ('gul lök', 'Frukt & grönt'),
  ('röd lök', 'Frukt & grönt'),
  ('vitlök', 'Frukt & grönt'),
  ('purjolök', 'Frukt & grönt'),
  ('schalottenlök', 'Frukt & grönt'),
  ('salladslök', 'Frukt & grönt'),
  ('morot', 'Frukt & grönt'),
  ('morötter', 'Frukt & grönt'),
  ('potatis', 'Frukt & grönt'),
  ('tomat', 'Frukt & grönt'),
  ('tomater', 'Frukt & grönt'),
  ('körsbärstomater', 'Frukt & grönt'),
  ('gurka', 'Frukt & grönt'),
  ('paprika', 'Frukt & grönt'),
  ('röd paprika', 'Frukt & grönt'),
  ('gul paprika', 'Frukt & grönt'),
  ('grön paprika', 'Frukt & grönt'),
  ('broccoli', 'Frukt & grönt'),
  ('blomkål', 'Frukt & grönt'),
  ('vitkål', 'Frukt & grönt'),
  ('rödkål', 'Frukt & grönt'),
  ('spenat', 'Frukt & grönt'),
  ('sallad', 'Frukt & grönt'),
  ('isbergssallad', 'Frukt & grönt'),
  ('ruccola', 'Frukt & grönt'),
  ('citron', 'Frukt & grönt'),
  ('lime', 'Frukt & grönt'),
  ('äpple', 'Frukt & grönt'),
  ('äpplen', 'Frukt & grönt'),
  ('banan', 'Frukt & grönt'),
  ('apelsin', 'Frukt & grönt'),
  ('avokado', 'Frukt & grönt'),
  ('svamp', 'Frukt & grönt'),
  ('champinjoner', 'Frukt & grönt'),
  ('zucchini', 'Frukt & grönt'),
  ('aubergine', 'Frukt & grönt'),
  ('selleri', 'Frukt & grönt'),
  ('palsternacka', 'Frukt & grönt'),
  ('rödbeta', 'Frukt & grönt'),
  ('rödbetor', 'Frukt & grönt'),
  ('ingefära', 'Frukt & grönt'),
  ('chili', 'Frukt & grönt'),
  ('dill', 'Frukt & grönt'),
  ('persilja', 'Frukt & grönt'),
  ('basilika', 'Frukt & grönt'),
  ('koriander', 'Frukt & grönt'),
  ('gröna bönor', 'Frukt & grönt'),
  ('majs', 'Frukt & grönt'),
  ('ärtor', 'Frukt & grönt'),
  ('russin', 'Frukt & grönt'),
  ('vindruvor', 'Frukt & grönt'),
  ('jordgubbar', 'Frukt & grönt'),
  ('blåbär', 'Frukt & grönt'),
  ('hallon', 'Frukt & grönt'),
  ('kycklingfilé', 'Kött & fisk'),
  ('kyckling', 'Kött & fisk'),
  ('kycklinglårfilé', 'Kött & fisk'),
  ('nötfärs', 'Kött & fisk'),
  ('blandfärs', 'Kött & fisk'),
  ('fläskfärs', 'Kött & fisk'),
  ('oxfilé', 'Kött & fisk'),
  ('biff', 'Kött & fisk'),
  ('fläskfilé', 'Kött & fisk'),
  ('fläskkarré', 'Kött & fisk'),
  ('bacon', 'Kött & fisk'),
  ('korv', 'Kött & fisk'),
  ('falukorv', 'Kött & fisk'),
  ('prinskorv', 'Kött & fisk'),
  ('lax', 'Kött & fisk'),
  ('torsk', 'Kött & fisk'),
  ('räkor', 'Kött & fisk'),
  ('tonfisk', 'Kött & fisk'),
  ('skinka', 'Kött & fisk'),
  ('kalkonfilé', 'Kött & fisk'),
  ('köttfärs', 'Kött & fisk'),
  ('lammfärs', 'Kött & fisk'),
  ('entrecote', 'Kött & fisk'),
  ('kycklingbröst', 'Kött & fisk'),
  ('kycklingklubba', 'Kött & fisk'),
  ('mjölk', 'Mejeri & kylvaror'),
  ('grädde', 'Mejeri & kylvaror'),
  ('vispgrädde', 'Mejeri & kylvaror'),
  ('matlagningsgrädde', 'Mejeri & kylvaror'),
  ('smör', 'Mejeri & kylvaror'),
  ('ost', 'Mejeri & kylvaror'),
  ('riven ost', 'Mejeri & kylvaror'),
  ('parmesan', 'Mejeri & kylvaror'),
  ('crème fraiche', 'Mejeri & kylvaror'),
  ('creme fraiche', 'Mejeri & kylvaror'),
  ('yoghurt', 'Mejeri & kylvaror'),
  ('turkisk yoghurt', 'Mejeri & kylvaror'),
  ('naturell yoghurt', 'Mejeri & kylvaror'),
  ('ägg', 'Mejeri & kylvaror'),
  ('kvarg', 'Mejeri & kylvaror'),
  ('keso', 'Mejeri & kylvaror'),
  ('filmjölk', 'Mejeri & kylvaror'),
  ('margarin', 'Mejeri & kylvaror'),
  ('fetaost', 'Mejeri & kylvaror'),
  ('mozzarella', 'Mejeri & kylvaror'),
  ('matfett', 'Mejeri & kylvaror'),
  ('smörgåsost', 'Mejeri & kylvaror'),
  ('vetemjöl', 'Bröd & skafferi'),
  ('mjöl', 'Bröd & skafferi'),
  ('socker', 'Bröd & skafferi'),
  ('strösocker', 'Bröd & skafferi'),
  ('florsocker', 'Bröd & skafferi'),
  ('farinsocker', 'Bröd & skafferi'),
  ('bakpulver', 'Bröd & skafferi'),
  ('vaniljsocker', 'Bröd & skafferi'),
  ('vaniljstång', 'Bröd & skafferi'),
  ('salt', 'Bröd & skafferi'),
  ('peppar', 'Bröd & skafferi'),
  ('svartpeppar', 'Bröd & skafferi'),
  ('olivolja', 'Bröd & skafferi'),
  ('rapsolja', 'Bröd & skafferi'),
  ('matolja', 'Bröd & skafferi'),
  ('vinäger', 'Bröd & skafferi'),
  ('balsamvinäger', 'Bröd & skafferi'),
  ('ris', 'Bröd & skafferi'),
  ('pasta', 'Bröd & skafferi'),
  ('spagetti', 'Bröd & skafferi'),
  ('couscous', 'Bröd & skafferi'),
  ('bulgur', 'Bröd & skafferi'),
  ('linser', 'Bröd & skafferi'),
  ('röda linser', 'Bröd & skafferi'),
  ('kikärtor', 'Bröd & skafferi'),
  ('vita bönor', 'Bröd & skafferi'),
  ('krossade tomater', 'Bröd & skafferi'),
  ('buljong', 'Bröd & skafferi'),
  ('kycklingbuljong', 'Bröd & skafferi'),
  ('grönsaksbuljong', 'Bröd & skafferi'),
  ('soja', 'Bröd & skafferi'),
  ('sojasås', 'Bröd & skafferi'),
  ('honung', 'Bröd & skafferi'),
  ('senap', 'Bröd & skafferi'),
  ('dijonsenap', 'Bröd & skafferi'),
  ('ketchup', 'Bröd & skafferi'),
  ('majsstärkelse', 'Bröd & skafferi'),
  ('bröd', 'Bröd & skafferi'),
  ('knäckebröd', 'Bröd & skafferi'),
  ('tortillabröd', 'Bröd & skafferi'),
  ('pitabröd', 'Bröd & skafferi'),
  ('müsli', 'Bröd & skafferi'),
  ('havregryn', 'Bröd & skafferi'),
  ('kakao', 'Bröd & skafferi'),
  ('choklad', 'Bröd & skafferi'),
  ('mörk choklad', 'Bröd & skafferi'),
  ('jäst', 'Bröd & skafferi'),
  ('frysta ärtor', 'Fryst'),
  ('frysta bär', 'Fryst'),
  ('glass', 'Fryst'),
  ('frysta grönsaker', 'Fryst'),
  ('fryst spenat', 'Fryst'),
  ('frysta blåbär', 'Fryst'),
  ('fryst majs', 'Fryst'),
  ('fryst fisk', 'Fryst'),
  ('kanel', 'Kryddor & smaksättare'),
  ('kardemumma', 'Kryddor & smaksättare'),
  ('muskot', 'Kryddor & smaksättare'),
  ('timjan', 'Kryddor & smaksättare'),
  ('oregano', 'Kryddor & smaksättare'),
  ('paprikapulver', 'Kryddor & smaksättare'),
  ('chilipulver', 'Kryddor & smaksättare'),
  ('curry', 'Kryddor & smaksättare'),
  ('currypulver', 'Kryddor & smaksättare'),
  ('spiskummin', 'Kryddor & smaksättare'),
  ('lagerblad', 'Kryddor & smaksättare'),
  ('rosmarin', 'Kryddor & smaksättare'),
  ('vitlökspulver', 'Kryddor & smaksättare'),
  ('cayennepeppar', 'Kryddor & smaksättare'),
  ('sesamfrön', 'Kryddor & smaksättare'),
  ('sesamolja', 'Kryddor & smaksättare'),
  ('chiliflakes', 'Kryddor & smaksättare'),
  ('salvia', 'Kryddor & smaksättare')
) as v(ingredient, category_name)
join shop_categories c on c.name = v.category_name
on conflict (ingredient) do nothing;
```

Ni kan sen se, ändra kategori eller ta bort enskilda ingredienser via "Hantera ingrediensbank" i appens fler-meny (⚙).

Uppdatera sedan `SUPABASE_URL` och `SUPABASE_ANON_KEY` högst upp i `index.html` (hittas under **Project Settings → API** i Supabase) och ladda upp filen till repot.

### Aktivera GitHub Pages
**Settings → Pages** → Branch: `main`, mapp `/ (root)` → Save. Sidan blir tillgänglig på `https://dittanvändarnamn.github.io/reponamn/`.

### Hålla Supabase vaket
Filen `.github/workflows/keep-alive.yml` pingar databasen var tredje dag och committar en liten tidsstämpel, vilket håller både Supabase-projektet och det schemalagda jobbet självt vid liv på obestämd tid.

### Edge Functions (valfritt, för AI-funktioner)
Två funktioner i `supabase/functions/` använder Google Gemini för att slippa mata in saker för hand. Båda är valfria — appen funkar utan dem, men respektive knapp i appen slutar fungera om funktionen inte är deployad.

- `parse-recipe-image` – läser av ett foto av ett recept (t.ex. en kokbokssida) och fyller i namn/ingredienser/instruktioner automatiskt.
- `categorize-ingredients` – används av "✨ Föreslå med AI" i "Städa ospecificerade ingredienser", och föreslår ett rensat ingrediensnamn + kategori för varje ingrediens som inte matchar ingrediensbanken.

Sätt upp en gång (via [Supabase CLI](https://supabase.com/docs/guides/cli)):

```sh
supabase login
supabase link --project-ref <ditt-projekt-ref>
supabase secrets set GEMINI_API_KEY=<din-gemini-api-nyckel>   # https://aistudio.google.com/apikey
supabase functions deploy parse-recipe-image
supabase functions deploy categorize-ingredients
```

Nyckeln lever bara server-side i Supabase och skickas aldrig till webbläsaren. Deploya `categorize-ingredients` på nytt om ni redan deployat `parse-recipe-image` tidigare och bara saknar den nya — de delar samma `GEMINI_API_KEY`-secret, så inget extra behöver sättas upp.

---

## 📖 Använda appen

1. **Första gången:** välj din receptlåda i listan, eller skapa en ny med ditt namn.
2. **Lägg till recept:** tryck "+ Nytt recept" – fyll i namn, taggar, och valfritt en länk, anteckning och/eller bilder.
3. **Bläddra:** växla mellan "Alla recept" och "Mina recept", sök, filtrera på taggar, eller sortera.
4. **Gilla någon annans recept?** Öppna det och tryck "Kopiera till min receptlåda".
5. **Säkerhetskopiera då och då:** tryck "Exportera recept" (JSON) eller "Exportera som PDF" och spara filen någonstans säkert.

---

## 💾 Om lagring och gränser

Databasen körs på Supabase gratisnivå: cirka 500 MB, vilket räcker till ungefär 1000–1500 recept med bilder (betydligt fler om ni mest sparar länkar/text). Ingen automatisk backup finns på gratisnivån — därför är exportfunktionen bra att använda regelbundet.

---

*Byggd tillsammans med Claude.*

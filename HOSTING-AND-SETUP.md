# Getit — hosting and configuration checklist

**Project:** Getit — Shop Smart. Live Better.  
**Frontend:** React 18 + JavaScript/JSX + CSS  
**Build tool:** Vite  
**Backend services:** Supabase (Auth + PostgreSQL + Row Level Security)  
**Hosting:** Vercel

## A. Host the website

1. Extract `Getit-Store-Source.zip` on your laptop.
2. Open the extracted `getit-store` folder. It must be the folder containing `package.json`.
3. Upload that folder to a private GitHub repository.
4. In Vercel, choose **Add New → Project**, import that repository, and deploy with:
   - Framework preset: **Vite**
   - Build command: `npm run build`
   - Output directory: `dist`
5. The first deployment can show the demo catalogue. Database-backed login, admin, and saved orders require section B.

## B. Connect Supabase (required for accounts, admin and saved orders)

1. Create a Supabase project at https://supabase.com/dashboard.
2. Open **SQL Editor → New query**. Copy all of `supabase/schema.sql` into it and run it.
3. In Supabase **Project Settings → API**, copy the Project URL and the `anon` / publishable public key.
4. In Vercel **Project → Settings → Environment Variables**, add:
   - `VITE_SUPABASE_URL` = your Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` = your Supabase anon/public key
5. Redeploy after adding the variables.
6. In Supabase **Authentication → Users**, create each of the five team accounts. Use each member's real email and a strong, unique password. Do not share passwords in this project document.
7. For each account, copy its user UUID from Authentication → Users. In SQL Editor run this statement once per approved administrator, replacing the UUID:

   ```sql
   update public.profiles
   set role = 'admin'
   where id = 'PASTE-THAT-ADMIN-USER-UUID-HERE';
   ```

8. Test each admin at `https://YOUR-VERCEL-DOMAIN/admin`. A normal customer account must not be able to enter the admin area.

## C. Configure Getit Assist (optional for the demo; requires a paid/available API account)

In Vercel Environment Variables add:

- `OPENAI_API_KEY` = your private API key
- `OPENAI_MODEL` = `gpt-4.1-mini` (or a model available to your API account)

Redeploy. **Never** put the OpenAI key in a variable beginning with `VITE_`, in frontend code, or in a public repository. If no key is configured, the storefront remains usable and the assistant reports that it is unavailable.

## D. Payment and pricing limitations — read before presenting as live commerce

- The checkout saves an **order request** in Supabase. It does not charge a customer or automatically confirm a payment.
- MTN MoMo and Orange Money are payment-method choices only until official merchant/API onboarding and credentials are completed. Bank transfer and Eversend are also not automatically verified here.
- Never ask a customer for a MoMo PIN, one-time code, card number, or account password. Confirm payments using the official merchant transaction record.
- The product list and prices are demonstration data. Verify real stock, product condition, supplier and selling price before accepting orders.
- Country detection and exchange-rate conversion use public third-party services and are display estimates. A visitor can manually change country. They are not guaranteed payment/settlement rates.

## E. Important security notes

- Admin roles are assigned manually in the database; public visitors cannot self-assign admin through the website.
- Keep the Supabase service-role key private. This frontend uses only the anon/public key and relies on the included Row Level Security policies.
- The current project is a school-project storefront starter, not a fully audited production payment platform. Before real public sales, add server-side order validation, rate limiting, CAPTCHA/bot protection, privacy/returns/delivery policies, backups and monitoring.

## F. Quick demonstration checklist

- [ ] Homepage loads on the deployed Vercel URL.
- [ ] Product search and category filters work.
- [ ] Add/remove items and quantity controls work in the cart.
- [ ] Country selector changes the displayed currency when exchange rates load.
- [ ] Checkout form accepts contact details and payment-method selection.
- [ ] With Supabase configured, an order appears in the admin Orders tab.
- [ ] Approved admins can sign in at `/admin`; an ordinary customer cannot.
- [ ] If the AI key is configured, Getit Assist responds; otherwise explain that it is an optional integration awaiting its key.

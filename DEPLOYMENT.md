# Deployment notes

1. **Database:** run `database/schema.sql` on your production MySQL. Do **not** run `npm run seed`
   in production (it refuses when `NODE_ENV=production` unless `--force`, and it deletes all data).
2. **Create the first admin** by running the seed once on a throwaway database and copying the user row,
   or insert one manually with a bcrypt hash:
   `node -e "console.log(require('bcryptjs').hashSync('YourStrongPassword', 10))"`
   then `INSERT INTO users (name,email,password_hash,role) VALUES ('Owner','you@company.com','<hash>','admin');`
3. **API environment** (`server/.env`): set `NODE_ENV=production`, a `JWT_SECRET` of 32+ characters,
   `CLIENT_ORIGIN` to your site's exact URL, and `TRUST_PROXY=1` if behind nginx/a load balancer.
   Start with `npm start --prefix server` (use a process manager such as pm2 or systemd).
4. **Web app:** set `VITE_API_BASE_URL` to your public API URL (e.g. `https://api.example.com/api`),
   run `npm run build`, and serve `client/dist` as static files (nginx, Netlify, Vercel...).
   Use HTTPS everywhere.
5. Back up the database regularly.

# MEME: Your Money. Understood.

Financial analysis and decision support for individuals and businesses.
Upload a year of transactions (Excel or CSV) and get clear analysis and advice.

Statements: OPay, PalmPay, Moniepoint and Kuda have their own handling; GTBank, UBA, Access,
Zenith, First Bank and others are read by detecting the columns. PDF is not supported yet.
Bank layouts are tested with invented samples, except OPay which was also checked on a real export.

**Status:** steps 1 to 11, 13 to 15, 17 and 18 done; steps 12 (year comparison) and 16 (share cards) skipped for now.

Run locally: `npm install`, then `npm run dev`.

Deploy: on vercel.com choose Add New, Project, import `meme`, then Deploy.

- [Requirements](docs/REQUIREMENTS.md)
- [Technical plan and data schema](docs/PLAN.md)
- [Step-by-step build prompts](docs/PROMPTS.md)
- [Progress log](docs/PROGRESS.md)

Hosting: GitHub and Vercel only. No Supabase.

This repository is public. Never commit a real bank statement or an API key.

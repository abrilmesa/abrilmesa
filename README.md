# Abril Mesa

I build data projects with SQL and JavaScript, from modeling and validating source data to building dashboards that let people explore the results.

## Selected projects

### Fashion Returns Analytics

**PostgreSQL · Supabase · JavaScript · Vercel · AI (Groq) · n8n**

An analytics app for a synthetic retail dataset that lets users trace a return rate from the overview down to individual sales lines, with AI explanations, an "Ask your data" chat, actions (email, Trello, GitHub) and an n8n agent.

- **Data modeling.** Aggregated returns per sales line before joining to sales so sales lines with multiple return records wouldn’t inflate units sold.
- **Data validation.** Reconciled the dashboard against source SQL. For one product and size, the dashboard and all 40 underlying sales lines agreed on 21 returned units out of 45 sold.
- **Data quality.** Built RAW → SILVER → GOLD layers with eight contract checks and a public data quality dashboard.
- **Production readiness.** Audited the data, API, AI and agent layers, fixed every finding, and covered the app with a 19-step end-to-end test.

**[Open the live app](https://abrilmesa-fashion-returns.vercel.app)** · [Project overview](https://github.com/abrilmesa/abrilmesa/blob/main/fashion-returns/README.md) · [SQL transformations](https://github.com/abrilmesa/abrilmesa/blob/main/fashion-returns/supabase/05-dashboard-read-api.sql) · [Reconciliation results](https://github.com/abrilmesa/abrilmesa/blob/main/fashion-returns/evidence/block04-ex03/README.md) · [Dashboard screenshot](https://github.com/abrilmesa/abrilmesa/blob/main/fashion-returns/evidence/redesign-editorial/after/overview.jpg) · [Evidence index](https://github.com/abrilmesa/abrilmesa/blob/main/fashion-returns/evidence/README.md)

### QuakeScope

An interactive earthquake explorer with a filterable map and CSV export using public USGS data.

**[Open the QuakeScope demo](https://hello-world-puce-two-10.vercel.app/)**

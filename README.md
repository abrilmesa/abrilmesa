# Abril Mesa

I build data projects with SQL and JavaScript, from modeling and validating source data to building dashboards that let people explore the results.

## Selected projects

### Fashion Returns Analytics

**PostgreSQL · Supabase · JavaScript**

An analytics dashboard for a synthetic retail dataset that lets users trace a return rate from the overview down to individual sales lines.

- **Data modeling.** Aggregated returns per sales line before joining to sales so orders with multiple return records wouldn’t inflate units sold.
- **Data validation.** Reconciled the dashboard against source SQL. For one product and size, the dashboard and all 40 underlying sales lines agreed on 21 returned units out of 45 sold.

**[Open the live demo](https://hello-world-puce-two-10.vercel.app/fashion-returns/index.html)** · [Project overview](https://github.com/abrilmesa/abrilmesa/blob/main/fashion-returns/README.md) · [SQL transformations](https://github.com/abrilmesa/abrilmesa/blob/main/fashion-returns/supabase/05-dashboard-read-api.sql) · [Reconciliation results](https://github.com/abrilmesa/abrilmesa/blob/main/fashion-returns/evidence/block04-ex03/README.md) · [Dashboard screenshot](https://github.com/abrilmesa/abrilmesa/blob/main/fashion-returns/evidence/block04-ex03/screenshots/1-overview-trousers.png)

### QuakeScope

**USGS GeoJSON · JavaScript**

An interactive earthquake explorer built from real USGS data. The app validates timestamps, coordinates, magnitude, and depth, then presents 1,871 earthquake records from the included snapshot through a filterable map, charts, and CSV export.

**[Open the QuakeScope demo](https://hello-world-puce-two-10.vercel.app/)** · [Project documentation](https://github.com/abrilmesa/abrilmesa/blob/main/QUAKESCOPE.md) · [Data validation and filtering](https://github.com/abrilmesa/abrilmesa/blob/main/model.js)

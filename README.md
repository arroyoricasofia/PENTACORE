# Pentacore

Multi-channel commerce ERP, e-commerce storefront, and demand forecasting platform developed as a Computer Science thesis project at **STI College Novaliches**.

## Project purpose

Pentacore unifies online retail ordering, multi-warehouse inventory tracking, procurement, order fulfillment, and demand forecasting into a single system. It replaces disconnected spreadsheets and manual stock checks with real-time stock visibility across warehouses and suppliers, structured receiving and releasing workflows, and quantile-based demand forecasts to help staff plan restocks and handle backorders accurately.

## Applications and services

- **Storefront (`frontend/apps/store`):** Customer-facing Angular SSR e-commerce site for browsing products, placing orders, tracking deliveries, and requesting refunds.
- **Operations Portal (`frontend/apps/portal`):** Staff workspace for managing orders, quotations, payment approvals, stock allocations, warehouse receiving and releasing, purchase orders, transfer orders, suppliers, and sales insights.
- **Internal Admin (`frontend/apps/internal`):** System administration portal for managing staff accounts, roles, permissions, and maintenance .controls.
- **Backend API (`backend/api`):** AdonisJS 6 and PostgreSQL REST API handling business logic, PDF document generation, and real-time updates via Server-Sent Events.
- **Forecasting Service (`backend/model`):** FastAPI and LightGBM service that generates P10, P50, and P90 demand forecasts for inventory replenishment.

## Tech stack

- **Frontend:** Angular 21, TypeScript, Tailwind CSS, PrimeNG
- **Backend:** AdonisJS 6, TypeScript, PostgreSQL, Lucid ORM
- **Machine Learning:** Python, FastAPI, LightGBM
- **Monorepo:** Moonrepo and pnpm workspaces

---

# Setup

> Install before cloning repository

[NodeJS v24+](https://nodejs.org/en/download)

[PNPM v10.24+](https://pnpm.io/installation)

[Angular v21+](https://angular.dev/installation)

[Python v3.12+](https://www.python.org/downloads/)

[PostgreSQL](https://www.postgresql.org/download/)

**Artillery CLI**

> In CMD:

```bash
 pnpm add -g artillery@latest
```

---

# Setup

1. Clone the repository
2. install dependencies

```bash
cd Pentacore
```

```bash
pnpm install
```

```bash
moon run model:init
```

---

## Documentation

```bash
 moon run docs:dev
```

## Pentacore Members

Developers

Project Manager: Acaba, Marcus J - [https://github.com/Marcus401](https://github.com/Marcus401)
</br>
System Analyst: Ferrer, Dawn Geniel - [https://github.com/Dawn995](https://github.com/Dawn995)
</br>
Lead Programmer: Arroyo, Rica Sofia - [https://github.com/arroyoricasofia](https://github.com/arroyoricasofia)
</br>
Quality Assurance: Reyes, Myles Kenneth - [[https://github.com/Kashiiiishipy](https://github.com/Kzenxxx)](https://github.com/Kashiiiishipy)
</br>
</br>

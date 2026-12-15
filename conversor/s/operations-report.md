---
title: "Harbourline Logistics: Q3 Operations Report"
author: "Marta Kowalczyk"
date: "14 October 2026"
lang: en-GB
---

# Summary

Harbourline moved **18,420 containers** through the Rotterdam and Gdańsk terminals in the third quarter, an increase of 7.5% on the previous quarter. On-time delivery reached *94.2%*, the best result since the company began tracking it.[^1]

The quarter was shaped by three things:

- the new rail link to Duisburg, which opened on 3 August;
- a two-week customs backlog in July;
- the first full quarter with the `routeplan` scheduling service in production.

# Volumes and performance

![On-time deliveries by quarter](chart.png)

| Terminal  | Containers | On-time | Avg. dwell (days) |
|:----------|-----------:|--------:|------------------:|
| Rotterdam |     11,260 |   95.1% |               2.4 |
| Gdańsk    |      5,930 |   93.0% |               3.1 |
| Duisburg  |      1,230 |   91.8% |               1.7 |

## What went well

1. Rail share of inland transport rose from 22% to 31%.
2. Customer complaints fell by a third.
3. No lost-time injuries were recorded.

## What needs attention

> Dwell time in Gdańsk is still above the 2.5-day target, mostly because of weekend gate closures.

The planning team proposes a trial of Saturday gate hours from November. See the [gate hours proposal](https://example.com/harbourline/gate-hours) for costs.

# Scheduling service

The scheduler is configured per terminal:

```yaml
terminal: rotterdam
max_dwell_days: 3
rail_priority: true
```

# Next steps

- [x] Sign the Duisburg rail contract
- [ ] Hire two customs coordinators
- [ ] Review fuel surcharge formula: surcharge = base × (1 + 0.04 × Δp)

[^1]: On-time means delivered within four hours of the agreed slot.

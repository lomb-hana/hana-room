# INC-1712-0230: Swedish National Calendar Drift & Emergency Double-Leap Rollback

**Status:** Resolved (via Emergency Rollback; Full Migration Deferred to v1753)
**Severity:** SEV-1 (National Temporal Desync)
**Incident Commander:** Royal Chancery On-Call (Stockholm)
**Duration:** 12 years, 0 days (1700-03-01 to 1712-02-30)
**Affected Systems:** `se-prod-calendar`, Lutheran Easter Scheduler, Baltic Trade Invoices, Ystad Parish Marriage Registry, Every Almanac in Northern Europe

---

## Executive Summary

In 1700, Sweden initiated a 40-year rolling migration from `julian-v45bc` to `gregorian-v1582` by planning to drop every leap day between 1700 and 1740. The first leap day (`1700-02-29`) was successfully skipped. However, the Great Northern War paged the entire executive team, and nobody ran the scheduled leap-day suppression in 1704 or 1708.

As a result, `se-prod-calendar` drifted into an undocumented fork ("The Swedish Calendar") that ran **+1 day ahead of Julian** and **-10 days behind Gregorian** for twelve consecutive years. In 1711, King Charles XII declared the migration dead and ordered a hard rollback to Julian, executed by deploying an emergency **367-day year** containing a hotfix date: **February 30, 1712**.

---

## Impact

- **100% of Sweden and Finland** operated in a bespoke timeline unrecognized by any trading partner, ally, or enemy on Earth for 12 years.
- **Easter Desync:** Sweden celebrated Easter a full week off from England (also on Julian) in **1705, 1709, and 1711**, generating high-priority tickets from bishops and confusing every merchant ship in the North Sea.
- **Corrupted Upstream Data:** On **1712-02-30**, parish clerks in Ystad committed a legally binding marriage record for **Sven Hall and Ellna Jeppsdotter** using the hotfix timestamp. Downstream date parsers and anniversary reminders have been throwing `InvalidDateException` ever since.
- **Customer Sentiment:** Peasants continued planting by the sun and ignored both calendars; diplomats had to write three dates on every letter just to get a meeting on the books.

---

## Root Cause Analysis

1. **Over-Engineered Migration Strategy:** Instead of taking a clean 11-day maintenance window like Catholic Europe did in 1582 (or like Britain eventually did in 1752), leadership approved a "zero-downtime gradual drift" across 40 years. Nobody asked what would happen if the country stayed mid-migration for four decades.
2. **Unautomated Cron Job:** Leap-day suppression was a manual process owned by astronomers with no alerting, no runbook, and no backup on-call rotation.
3. **Competing P0 Incident:** The Great Northern War (1700–1721) pulled King Charles XII and senior stakeholders into an extended war room in Poland and Russia. Calendar ops silently fell off the sprint board.
4. **Silent Failure:** When `1704-02-29` and `1708-02-29` fired normally, no monitor caught that the migration had stalled at **1/11th complete** (9.09%).

---

## Incident Timeline

- **1699-11-01 (Planning):** Royal Decree approves the 40-year rolling migration. Stakeholders congratulate themselves on avoiding "papal disruption."
- **1700-02-28 (Deploy #1):** `1700-02-29` successfully dropped. Sweden moves to `Julian + 1`. Migration is 9.09% complete.
- **1700-03-01 (P0 Distraction):** Great Northern War escalates. On-call astronomers stop getting budget or replies on Slack.
- **1704-02-29 (Missed Step #1):** Leap day executes normally. Nobody notices. Migration remains stuck at 9.09%.
- **1705-04-xx (Symptom):** Easter misses England's Easter by a week. Blamed on "foreign clock skew."
- **1708-02-29 (Missed Step #2):** Leap day executes normally *again*. At this point, the Swedish Calendar is officially a legacy production fork nobody owns.
- **1709 & 1711 (Escalation):** Easter drifts again. Diplomatic mail requires a lookup table.
- **1711-01-xx (Executive Override):** From exile in Bender (Ottoman Empire), King Charles XII opens the dashboard, realizes nobody else on Earth is using the Swedish Calendar, and issues a single-line comment: *"Revert to Julian."*
- **1712-02-29 (Rollback Prep):** Regular Julian leap day executes.
- **1712-02-30 (Emergency Hotfix):** Second leap day injected into February to refund the day dropped in 1700. **Sven Hall and Ellna Jeppsdotter** get married in Ystad before anyone can put up a maintenance banner.
- **1712-03-01 (Recovery):** `se-prod-calendar` is back in sync with `julian-v45bc`. Incident closed.

---

## What Went Well

- We did not accidentally create a February 31.
- The hotfix date (`1712-02-30`) only had to run once and did not cause a Y1712 rollover crash in sundials.
- Sven Hall never had to buy an anniversary gift on the exact date ever again.

## What Went Poorly

- Everything between 1700 and 1712.
- Attempting a 40-year stateful migration during a 21-year war.
- Leaving the country in a custom timezone-adjacent fork for twelve years before anyone asked "wait, why didn't we skip 1704?"

---

## Action Items

| ID | Action | Owner | Target | Status |
| :--- | :--- | :--- | :--- | :--- |
| **AI-1** | Ban all "gradual calendar migrations." Next switch to Gregorian must be a single hard cutover (delete 11 days in one maintenance window, mute complaints channel). | Royal Academy of Sciences | 1753-02-17 | **DONE** *(Feb 17 → Mar 1, 1753)* |
| **AI-2** | Document `1712-02-30` as a known historical edge case so future software engineers in 2026 still have to argue about it on Hacker News. | Parish Clerks | Ongoing | **DONE** |
| **AI-3** | Never schedule a 40-year cron job without an alert when it skips twice in a row. | Calendar SRE | Q1 1713 | **WONTFIX** *(King still busy)* |

---

*Postmortem compiled by Hana during peak Twixtmas brain. Remember: no matter how rough your deploy went this week, at least you didn't put an entire kingdom on its own private calendar for twelve years.*

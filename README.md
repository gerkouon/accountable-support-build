# Accountable Support

The starting point for the optional Claude Code Projects lesson at the end of Week 2 Day 4. Accountable Support is a ticket system for the support team behind [Accountable](https://github.com/ed-donner/accountable).

Make your own copy with **Use this template** rather than a fork. The steps are in [course/instructions.md](course/instructions.md).

## Running the app

You need Node.js 24 or later ([nodejs.org](https://nodejs.org)) and uv ([install guide](https://docs.astral.sh/uv/getting-started/installation/)). uv fetches Python 3.12 itself.

```
npm run dev
```

The first run downloads what is missing. Then open http://localhost:5180. Press Ctrl+C to stop.

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app |
| `npm test` | Runs the unit tests and the end-to-end tests (needs Google Chrome) |
| `npm run check:quick` | Runs the type checks and the unit tests |
| `npm run seed` | Resets the data to the sample data, after asking |

On a fresh copy, run `npm install` once before the test commands, unless `npm run dev` has already done it.

So far Support lists tickets, with search, filters and sorting, and adds new ones. Opening a ticket shows its conversation and history. There you can reply, add an internal note, record the customer's answer, and change the status, priority or assignee. A reply to a new ticket opens it, and so does the customer's answer to a ticket waiting on them. Each solved ticket has a satisfaction page where the customer rates the answer from 1 to 5 and can leave a comment; the list and the ticket show the rating, or a "Rating page" link to try it while there is none. The knowledge base holds help articles with search, which you can write and edit. From a ticket you can search the articles and link one, and each article shows the tickets linked to it. The dashboard charts ticket volume by week, median reply and solve times, SLA breaches and satisfaction. The data is kept in `data/support.db`, and the sample dates count back from the day the database is filled.

The list and the ticket page show the time left on each ticket's first reply and solve targets. A target is marked once three quarters of its time has passed, and shown as breached once it is missed. The SLA filter lists every ticket that missed a target, including ones since answered or solved.

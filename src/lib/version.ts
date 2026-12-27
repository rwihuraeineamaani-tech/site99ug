/** Site 99 releases, newest first. Add one entry per release with plain-English notes. */
export type Release = { version: string; date: string; title: string; notes: string[] };

export const RELEASES: Release[] = [
  {
    version: "2.8.0",
    date: "2026-12-27",
    title: "A new look, and finished videos in the system",
    notes: [
      "Every page has the new look: sharper corners, bigger numbers, and a side menu with your sections grouped.",
      "Find a page at the top right takes you to any page you have access to.",
      "The dashboard starts with the most important jobs for your position.",
      "Upload finished videos straight to a post. The client watches, comments at an exact second, and approves. Videos are deleted 30 days after posting, so keep originals in Google Drive.",
      "Clients see their views first, then how the month is going, then what is waiting for them.",
      "Finished videos is a new page under Content: what waits for sign-off, what is with the client, what is ready, and what is about to be deleted.",
      "The cashbook on a computer works like Excel: a menu bar, a formula bar, month tabs at the bottom and details at the side. Arrow keys move around it.",
      "Finance opens on where the money stands, and Approvals has tabs for yours, other people's and decided.",
      "Links from to-dos and the calendar now open the right post.",
      "The content board, client list, to-do list and client record are easier to read on a phone.",
    ],
  },
  {
    version: "2.7.0",
    date: "2026-12-27",
    title: "Scan contracts and receipts, and new phone screens",
    notes: [
      "Take a photo of a contract or receipt and it becomes a straight, clean PDF. Add as many pages as you need.",
      "Scan or choose a file when you add a contract, pay a bill, log money, raise an invoice or ask for cash.",
      "Add the signed copy to a contract already on file, and a receipt to a payment already logged.",
      "The cashbook can list every payment this month that has no receipt.",
      "On phones, Deals, Contracts, Cashbook and Payments have their own screens. Log a call, call or WhatsApp a contact, and see what could lose a deal.",
      "Sales now has its own section in the menu: Sales today, Leads, Deals, Pipeline board, Follow-ups, Offers, Renewals, Partnerships and Sales reports.",
      "Website leads show who is still waiting, and one press turns a lead into a deal. Contracts that are ending show in Renewals.",
      "Your phone bar now follows your job, even if you are also an administrator.",
    ],
  },
  {
    version: "2.6.0",
    date: "2026-12-27",
    title: "A lighter, sharper Site 99",
    notes: [
      "The system now opens in a light look. If you prefer dark, pick it once in Settings or in the phone menu and it stays.",
      "On phones there is a new bottom bar: Home, your two main pages, a red + to start something new, and Menu. The menu matches the one on a computer.",
      "The dashboard now leads with what needs you first, then your numbers, then your week.",
      "Repeating to-dos ring every time they come round, even if you did not tick the last one.",
      "The festive snow button and gifts no longer sit over buttons on phones. Find them in the Menu.",
    ],
  },
  {
    version: "2.5.0",
    date: "2026-12-27",
    title: "Your own to-dos and reminders",
    notes: [
      "The To-Do page is now one list: your Site 99 work and your own to-dos together, grouped by Late, Today, Coming up and No date.",
      "Add your own to-dos with a day, a time, a reminder and a repeat. Only you can see them.",
      "Filter by Site 99 or Mine, when, kind of work and client. Every choice shows how many you would see.",
      "Reminders ring on your phone and show at the top of the To-Do page, where you can finish or snooze them.",
      "The public residents page no longer shows a client status, and new website requests now alert the founders, sales and operations.",
    ],
  },
  {
    version: "2.4.2",
    date: "2026-11-18",
    title: "Client notification prompt",
    notes: [
      "Clients now see their own reason to turn on notifications, about videos to review, shoot days, reports and invoices, instead of the staff message.",
      "The notifications banner has a close button. Closing it hides it on that device for a week.",
      "Turning on notifications works on a phone or computer that someone else used before. Alerts go to whoever is signed in now.",
    ],
  },
  {
    version: "2.4.1",
    date: "2026-11-12",
    title: "Video numbers per platform",
    notes: [
      "When a posted video goes on more than one platform, its numbers are now filled in separately for each one, with a tab per platform showing how many boxes are done.",
      "Older numbers typed together, like IG 65 TT 859, are split into the right platform when you open the video.",
      "Totals across platforms are still kept, so reports and AI tips see both the split and the overall picture.",
    ],
  },
  {
    version: "2.4.0",
    date: "2026-11-12",
    title: "Posted days move on the calendar, official look part two",
    notes: [
      "A posted video now sits on the day it went live in the team calendar and in each client's calendar.",
      "In a client's record, Client view, open any posted video to change the day it went live. It moves on the calendar straight away, and the day its numbers are due moves with it.",
      "Sales, System administration and client records use the same tab bar as the rest of the system.",
      "Labels are easier to read, status labels read like normal words, and plain buttons keep their edge in light mode.",
      "The New shoot day picker fits on phones.",
    ],
  },
  {
    version: "2.3.0",
    date: "2026-11-12",
    title: "Official look, part one",
    notes: [
      "Every drop-down in the system now looks like a proper field with a clear arrow, instead of a grey block.",
      "Filters, view switches and tabs share one shape and size, and the one you have picked is easy to see.",
      "Status labels are calmer and easier to read, for example Active, Paid or Cancelled.",
      "The side menu shows the page you are on with a red marker, and long section names no longer wrap.",
      "Calendar and Sign out in the top bar are proper buttons.",
      "Long dashes are gone from on-screen text across the system.",
    ],
  },
  {
    version: "2.2.0",
    date: "2026-11-12",
    title: "Finance office and the payroll sheet",
    notes: [
      "New Finance office page: company registration, TIN, NSSF, VAT, letterhead, the bank account and mobile money clients pay into, who signs, days to pay, and the second PIN limit, all in one place.",
      "New invoices start with the due date and VAT rate set in Finance office.",
      "The old payroll and volunteer sheet now sits in Finance, Old sheet archive, Payroll sheet, read only, checked against the cashbook.",
      "Opening balances from 1 November 2026 stay open for the Finance team to fill in, and Finance office shows which accounts still need one.",
    ],
  },
  {
    version: "2.1.0",
    date: "2026-11-12",
    title: "Official invoices and receipts",
    notes: [
      "Invoices and receipts have a new official layout: letterhead, TIN, a clear VAT line, paid to date, balance due, how to pay, terms and a signature line.",
      "Every payment linked to an invoice is its own receipt, numbered by its cashbook line, with the amount in words and a PAID stamp.",
      "Finance can email an invoice or a receipt to the client straight from Invoices. Emails go out once the Site 99 email address finishes its setup check.",
      "Clients can download receipts for every payment in their portal, under Contract and Billing.",
      "Finance fills in the TIN, bank account, mobile money and who signs once, under Invoices, Invoice and receipt details.",
      "Marking a video as posted now uses the day you pick, not the day you click. Posted videos have a Fix posted day box for older ones.",
    ],
  },
  {
    version: "2.0.0",
    date: "2026-11-12",
    title: "The finance overhaul",
    notes: [
      "One clean numbering system with no dashes, for example S9926INVA001. Invoices, receipts, expenses, transfers, loans and production fund requests each have their own code, and numbers are never reused.",
      "The old Google Sheet now lives in Finance, Old sheet archive, read only, with every row renumbered and problem rows flagged.",
      "A side by side check of October and November shows what is on the sheet but not in the app, and the other way round.",
      "Accounts can be added, edited and colour coded, with an opening balance on 1 November 2026.",
      "Transfers between our own accounts never count as income or spending. Bank and mobile money charges are saved as their own line, and mobile money always needs a TID.",
      "New production fund: a monthly estimate, a limit set by a Co-founder, requests that move money into the fund, and alerts at every step.",
      "Cashbook entries can be ticked against the statement, and a month locks once Finance and a Co-founder both sign it off.",
      "Reports now include profit and loss, cash flow and a balance sheet, by week or month, as PDF or CSV.",
      "Every Friday Finance approves and sends the weekly report pack to the Co-founders and MD, with an 8am reminder.",
    ],
  },
];

export const APP_VERSION = RELEASES[0].version;

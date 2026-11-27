# Project: Personal Money Tracker — Local Desktop Web App

Act as a senior full-stack developer and UI/UX designer. Build a complete, beginner-friendly personal money-tracking application that runs **locally on my Windows laptop only**. I want a working application, not just a plan, mockup, or code snippets.

The app is for tracking my weekly allowance, daily spending, remaining money, and investments. Keep it simple, modern, visually appealing, and easy to use.

## 1. Technical Requirements

Use the following technology stack:

- **Frontend:** React with TypeScript.
- **Development server:** Vite.
- **Styling:** CSS, with a clean and modern design.
- **Data storage:** Browser localStorage.
- **Charts:** Recharts or another suitable chart library installed locally as a project dependency.
- **Package manager:** npm.

### Local-only requirements

This is a personal application for my laptop, not a public website.

1. The app must run locally at an address such as `http://localhost:5173`.
2. All financial data must remain on my laptop and be stored locally using localStorage.
3. Do not use cloud databases, external APIs, online accounts, authentication services, or cloud synchronization.
4. Do not send my financial information to any external server.
5. Do not require an internet connection while the app is running, apart from the initial installation of project dependencies if needed.
6. Do not load fonts, scripts, charts, images, or other required resources from external CDNs.
7. Configure the development server to listen on localhost rather than expose the app to the local network.
8. Include clear instructions for installing dependencies and launching the app on Windows.

Do not add unnecessary backend infrastructure. Keep the setup straightforward enough for a college student to maintain.

## 2. Application Layout and Navigation

Create three main tabs:

- **Dashboard**
- **Expenses**
- **Investments**

Use a simple sidebar or top navigation bar. The active tab should be visually distinguishable, and navigation should work without reloading the entire application.

The visual design should feel like a modern personal finance dashboard:

- Clean, uncluttered interface.
- Neutral background with tasteful green or blue accents.
- Readable typography and clear financial summaries.
- Nicely spaced cards, forms, buttons, and tables.
- Responsive layout that works on a laptop screen.
- Consistent formatting of all monetary values.

Use **Philippine pesos (₱)** as the default currency. Format monetary amounts to two decimal places where appropriate, and keep currency formatting consistent throughout the application.

Avoid unnecessary animations and complicated features. Prioritize usability and correctness.

## 3. Dashboard — Financial Overview

The Dashboard should give me a quick overview of my finances when I open the application.

Display the following summary cards:

### A. Remaining Weekly Allowance
Show how much money I have left for the current week.

Calculate it using:

`Remaining Allowance = Total Allowance Added This Week - Total Expenses This Week`

If the result is negative, show the amount overspent clearly instead of hiding the negative balance.

### B. Total Weekly Expenses
Show the sum of all expenses recorded during the current week.

Use Monday through Sunday as the weekly period.

### C. Total Monthly Expenses
Show the sum of expenses recorded during the current calendar month.

### D. Total Investments
Show the sum of all investment amounts currently recorded in the Investments tab.

Below these summary cards, display a recent activity section containing my latest allowance entries and expenses. Include the date, description or category, amount, and transaction type.

Provide sensible empty states when there is no recorded data.

## 4. Weekly Allowance Tracker

Add a prominent button labelled **“+ Add Weekly Allowance”**.

When clicked, open a modal or simple form containing:

- Allowance amount.
- Date received, defaulting to today's date.
- Optional notes.

Include a Save button and a Cancel button.

### Allowance behavior

1. Allow me to record my allowance whenever I receive it.
2. Allowance entries should be saved and displayed in an allowance history.
3. The weekly allowance total should equal all allowance entries dated within the current Monday-to-Sunday week.
4. When I record an expense, the remaining allowance should update automatically.
5. If I add another allowance during the same week, add it to the week's total instead of replacing the previous entry.
6. When the week changes, calculate the new week's balance using the allowance and expense entries associated with that week.
7. Do not automatically roll unused allowance into a new week. Make it clear that the displayed remaining allowance refers to the current week's recorded allowance.
8. Never silently delete or modify an existing allowance entry.

Allow me to view previous allowance entries and edit or delete an entry when necessary, with confirmation before deletion.

## 5. Expense Tracker

Add a prominent button labelled **“+ Add Expense”**.

Clicking the button should open a form with the following fields:

- **Amount:** Required numeric amount greater than zero.
- **Category:** Required dropdown with exactly these initial options:
  - Transport
  - Food
  - Personal Stuff
- **Date:** Required date, defaulting to today.
- **Description:** Optional text describing the purchase.
- **Notes:** Optional additional information.

Include Save and Cancel buttons.

### Expense behavior

1. Save each expense locally.
2. Update the Dashboard immediately after an expense is saved.
3. Automatically recalculate the weekly expenses, monthly expenses, and remaining weekly allowance.
4. Assign each expense to its selected category.
5. Display the newest expenses first.
6. Allow me to edit and delete expenses, asking for confirmation before deletion.
7. Validate form inputs. Prevent empty required fields, invalid amounts, and accidental duplicate submissions.
8. Preserve the original transaction date when editing unless I explicitly change it.

### Expense history

The Expenses tab should contain an expense history table with these columns:

| Date | Description | Category | Amount | Actions |
|---|---|---|---|---|

Include:

- A weekly expense total.
- A monthly expense total.
- A category filter.
- A date-range filter.
- A month selector to view expenses from previous months.
- A week selector or equivalent date-range control to inspect previous weeks.
- An edit action.
- A delete action.

The totals must reflect the dates selected in the relevant filters. The Dashboard's headline figures should continue to show the current week and current month.

## 6. Investments Tab

Create a separate Investments tab for tracking how much money I have invested and where I put it.

I want to record the amount I have invested in different assets or investment options, such as stocks, funds, cryptocurrency, or savings products. These are simply examples; the app must not require any particular investment provider or account.

### A. Add Investment

Add a prominent button labelled **“+ Add Investment”**.

When clicked, open a form with:

- **Investment name:** Required text field. Examples: Index Fund, Company Stock, or Investment Account.
- **Amount invested:** Required numeric amount greater than zero.
- **Date invested:** Default to today's date.
- **Notes:** Optional field.

Include Save and Cancel buttons.

### B. Investment Summary

At the top of the tab, show:

- Total Amount Invested.
- Number of Recorded Investments.
- The investment with the largest recorded amount, if any investments exist.

Treat these amounts as the amounts I have recorded as invested, not automatically as current market values or guaranteed returns.

### C. Investment List

Display my investments in a table with these columns:

| Investment | Amount Invested | Date | Notes | Actions |
|---|---|---|---|---|

Allow me to edit and delete entries. Recalculate the total invested amount whenever an investment is added, edited, or deleted.

If multiple entries use the same investment name, allow them to remain separate in the investment history but combine their amounts in the pie chart.

### D. Investment Pie Chart

If feasible, create a pie chart using Recharts.

The chart should:

- Show the distribution of my total recorded investments.
- Use each investment name as a category.
- Display each investment's amount and percentage of the total.
- Include a legend so that I can identify each slice.
- Display useful tooltips when I hover over a slice.
- Use distinct, visually appealing colors.
- Update automatically whenever investment entries change.
- Aggregate multiple records with the same investment name.
- Handle an empty investment list gracefully by showing a helpful empty state instead of an error.

Calculate each percentage using:

`Investment Percentage = (Amount Invested in That Investment / Total Amount Invested) × 100`

If the total invested amount is zero, do not perform division by zero.

The chart represents the distribution of my recorded contributions, not investment performance, returns, or changes in market value.

## 7. Data Persistence and Reliability

All records must persist when I close and reopen the application.

Use localStorage with clearly defined data structures for allowance entries, expenses, and investments.

Requirements:

1. Save changes automatically after successful additions, edits, or deletions.
2. Load and validate stored data when the app starts.
3. Handle missing or corrupted stored data gracefully without crashing the entire application.
4. Use unique IDs for records rather than relying on array positions.
5. Store dates in a consistent, unambiguous format, such as `YYYY-MM-DD`.
6. Avoid timezone-related bugs when calculating weekly and monthly totals.
7. Derive summary totals from the underlying records rather than maintaining separate totals that can become inconsistent.
8. Use a consistent monetary calculation strategy to minimize floating-point errors.
9. Make sure editing or deleting an entry updates all dependent totals and charts.
10. Do not populate the app with fake financial transactions by default.

### Optional data backup

If practical, add Settings or utility buttons that allow me to:

- Export all records to a JSON file.
- Import a previously exported JSON backup.
- Reset all application data after a confirmation prompt.

Validate imported data before saving it. Warn me before replacing existing data, and never reset financial records without explicit confirmation.

This backup feature should work entirely locally.

## 8. Important Calculation Rules

Implement the calculations consistently across all tabs.

### Weekly totals
- A week starts on Monday and ends on Sunday.
- Include records based on their transaction dates, not the date on which the app was opened.
- The current week's allowance is the sum of all allowance entries within that week.
- The current week's expenses are the sum of all expenses within that week.
- Remaining allowance is current-week allowance minus current-week expenses.

### Monthly totals
- A month starts on its first calendar day and ends on its last calendar day.
- Monthly expenses include all expense categories.
- Use the local calendar date correctly.

### Investments
- Total investments equal the sum of all recorded investment amounts.
- Editing or deleting an investment must immediately update the total and chart.
- Investments must not be subtracted from the weekly allowance or expense total because they are tracked separately.

Put calculation logic in reusable utility functions rather than duplicating calculations across components.

## 9. User Experience and Validation

The app should be intuitive enough to use every day without needing a tutorial.

Implement these details:

- Clear success or error feedback after saving a record.
- Form validation with understandable error messages.
- Consistent date and currency formatting.
- Confirmation dialogs before destructive actions.
- Disabled or loading states where necessary to prevent repeated submissions.
- Empty states with clear instructions for adding the first record.
- A clear indicator when weekly spending exceeds the recorded allowance.
- Accessible labels for all inputs and buttons.
- Logical keyboard navigation and readable contrast.

Keep the workflow quick: I should be able to record a purchase in a few seconds.

## 10. Suggested Project Structure

Use a maintainable component-based structure similar to this:

`src/`
- `components/`
  - `Navigation.tsx`
  - `SummaryCard.tsx`
  - `AllowanceForm.tsx`
  - `ExpenseForm.tsx`
  - `InvestmentForm.tsx`
  - `ExpenseTable.tsx`
  - `InvestmentTable.tsx`
  - `InvestmentPieChart.tsx`
- `pages/`
  - `Dashboard.tsx`
  - `Expenses.tsx`
  - `Investments.tsx`
- `utils/`
  - `calculations.ts`
  - `currency.ts`
  - `dateUtils.ts`
  - `storage.ts`
- `types/`
  - `index.ts`
- `App.tsx`
- `main.tsx`

You may improve this structure when necessary, but keep the project easy to understand and maintain.

Do not put the entire application into one enormous component.

## 11. Testing and Verification

Before considering the project finished, verify the following scenarios:

1. Adding a weekly allowance updates the weekly allowance and remaining balance.
2. Adding a transport expense increases weekly and monthly expenses and decreases the remaining allowance.
3. Food and Personal Stuff expenses contribute to the same overall expense totals.
4. An expense dated in a previous month is not counted toward the current month's total.
5. Expenses dated in a previous week are not counted toward the current week's total.
6. A week beginning on Monday and ending on Sunday is calculated correctly, including when the month changes.
7. Editing or deleting an expense updates every relevant summary.
8. Multiple allowance entries within one week are added together.
9. Closing and reopening the app preserves all recorded data.
10. Adding, editing, or deleting an investment updates the total and pie chart correctly.
11. Investment percentages total approximately 100% when the total invested amount is positive.
12. Empty data, invalid form values, zero totals, and corrupted stored data do not crash the app.
13. Filtering the expense history does not incorrectly alter the underlying records or the Dashboard's current-period totals.

Add unit tests for the most important date, currency, and calculation functions if practical.

Fix any errors you discover before finishing.

## 12. Final Deliverables

Build the actual working application.

If you have access to my project workspace, inspect the existing files first and implement the app directly. Avoid overwriting unrelated files.

If no project exists, create all required files and configuration from scratch.

At the end, provide:

1. The completed project files.
2. A brief explanation of the app structure and how its features work.
3. The exact Windows commands to install dependencies and launch the app.
4. The local URL I should open in my browser.
5. Any limitations or assumptions I should know about, especially regarding local data storage.
6. Instructions for stopping the app and starting it again later without losing my records.

For example, the intended workflow should be straightforward:

`npm install`

`npm run dev`

Then open the displayed localhost URL in my browser.

Ensure the scripts and instructions match the actual project configuration.

**Final priority:** Deliver a functional, polished, local-only personal finance tracker with correct calculations, persistent records, and a working investment pie chart. Do not stop after generating a plan. Implement the application, verify the important calculations, and resolve errors before presenting the final result.
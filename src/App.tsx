import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from '@/components/Layout'
import { TxFormProvider } from '@/components/TransactionForm'
import { useApp } from '@/state/AppContext'
import { AccountsPage } from '@/pages/Accounts'
import { BudgetsPage } from '@/pages/Budgets'
import { DailyPage } from '@/pages/Daily'
import { DashboardPage } from '@/pages/Dashboard'
import { DebtsPage } from '@/pages/Debts'
import { ExpensesPage } from '@/pages/Expenses'
import { IncomePage } from '@/pages/Income'
import LockScreen from '@/pages/LockScreen'
import { RecurringPage } from '@/pages/Recurring'
import { ReportsPage } from '@/pages/Reports'
import { SearchPage } from '@/pages/Search'
import Settings from '@/pages/Settings'

export default function App() {
  const { locked } = useApp()

  return (
    <HashRouter>
      <TxFormProvider>
        {locked ? (
          <LockScreen />
        ) : (
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/daily" element={<DailyPage />} />
              <Route path="/income" element={<IncomePage />} />
              <Route path="/expenses" element={<ExpensesPage />} />
              <Route path="/accounts" element={<AccountsPage />} />
              <Route path="/budgets" element={<BudgetsPage />} />
              <Route path="/debts" element={<DebtsPage />} />
              <Route path="/recurring" element={<RecurringPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        )}
      </TxFormProvider>
    </HashRouter>
  )
}

import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom'
import { Spinner } from '../../components/feedback/States'
import { ForgotPage, LoginPage, ResetPage, SignupPage, VerifyEmailPage } from '../../features/auth/AuthPages'
import { LandingPage } from '../../features/landing/LandingPage'
import { useMe } from '../../hooks/useData'
import { AppShell } from '../layouts/AppShell'

const Dashboard = lazy(() => import('../../features/dashboard/DashboardPage'))
const NewAnalysis = lazy(() => import('../../features/analysis/NewAnalysisPage'))
const AnalysisResult = lazy(() => import('../../features/analysis/AnalysisResultPage'))
const Cases = lazy(() => import('../../features/cases/CasesPage'))
const CaseDetail = lazy(() => import('../../features/cases/CaseDetailPage'))
const Journey = lazy(() => import('../../features/gallery/JourneyPage'))
const Progression = lazy(() => import('../../features/progression/ProgressionPage'))
const Settings = lazy(() => import('../../features/profile/SettingsPage'))

function Protected() {
  const { data, isLoading } = useMe()
  if (isLoading) return <Spinner label="Checking your session" />
  if (!data) return <Navigate to="/login" replace />
  return <AppShell user={data}><Suspense fallback={<Spinner />}><Outlet /></Suspense></AppShell>
}

export const router = createBrowserRouter([
  { path: '/', element: <LandingPage /> },
  { path: '/signup', element: <SignupPage /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/forgot-password', element: <ForgotPage /> },
  { path: '/reset-password', element: <ResetPage /> },
  { path: '/verify-email', element: <VerifyEmailPage /> },
  {
    element: <Protected />,
    children: [
      { path: '/dashboard', element: <Dashboard /> },
      { path: '/analysis/new', element: <NewAnalysis /> },
      { path: '/analysis/:analysisId', element: <AnalysisResult /> },
      { path: '/cases', element: <Cases /> },
      { path: '/cases/:caseId', element: <CaseDetail /> },
      { path: '/journey', element: <Journey /> },
      { path: '/progression', element: <Progression /> },
      { path: '/progression/:caseId', element: <Progression /> },
      { path: '/profile', element: <Settings /> },
      { path: '/settings', element: <Settings /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])

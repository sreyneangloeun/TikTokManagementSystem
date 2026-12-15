import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import AppLayout from './layouts/AppLayout'
import Protected from './routes/Protected'
import AuthPage from './pages/auth/AuthPage'
import HomePage from './pages/home/HomePage'
import ExplorePage from './pages/explore/ExplorePage'
import UploadPage from './pages/upload/UploadPage'
import MyVideosPage from './pages/videos/MyVideosPage'
import ProfilePage from './pages/profile/ProfilePage'
import EditProfilePage from './pages/profile/EditProfilePage'
import SettingsPage from './pages/settings/SettingsPage'
import DashboardPage from './pages/dashboard/DashboardPage'
const AdminPage = lazy(() => import('./pages/admin/AdminPage'))
import { Empty, Loading } from './components/common/UI'
const secure = page => <Protected>{page}</Protected>
const adminSecure = page => <Protected admin><Suspense fallback={<Loading/>}>{page}</Suspense></Protected>
function RoleDashboard() { const { user } = useAuth(); return <Suspense fallback={<Loading/>}>{user?.role === 'ADMIN' ? <AdminPage/> : <DashboardPage/>}</Suspense> }
export default function App() {
  return <BrowserRouter><AuthProvider><a className="skip-link" href="#main-content">Skip to content</a><Routes><Route path="/login" element={<AuthPage/>}/><Route path="/register" element={<AuthPage register/>}/><Route element={<AppLayout/>}><Route index element={<HomePage/>}/><Route path="following" element={secure(<HomePage following/>)}/><Route path="watch/:id" element={<HomePage/>}/><Route path="explore" element={<ExplorePage/>}/><Route path="upload" element={secure(<UploadPage/>)}/><Route path="edit-video/:id" element={secure(<UploadPage/>)}/><Route path="my-videos" element={secure(<MyVideosPage/>)}/><Route path="profile" element={secure(<ProfilePage/>)}/><Route path="profile/:id" element={<ProfilePage/>}/><Route path="edit-profile" element={secure(<EditProfilePage/>)}/><Route path="settings" element={secure(<SettingsPage/>)}/><Route path="admin" element={secure(<RoleDashboard/>)}/><Route path="admin/:module" element={adminSecure(<AdminPage/>)}/><Route path="*" element={<Empty title="This page wandered off" text="Head home to find your next favorite reel." action={false}/>}/></Route></Routes></AuthProvider></BrowserRouter>
}

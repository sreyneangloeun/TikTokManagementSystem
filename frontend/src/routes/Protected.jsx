import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Empty, Loading } from '../components/common/UI'
import { LockKeyhole } from 'lucide-react'
import SEO from '../components/common/SEO'
export default function Protected({ children, admin = false }) {
  const { user, loading } = useAuth(), location = useLocation()
  if (loading) return <Loading/>
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace/>
  if (admin && user.role !== 'ADMIN') return <Empty title="Administrator access required" text="Your account has a creator role. A database administrator must grant admin access." action={false} icon={LockKeyhole}/>
  return <><SEO title="Your creative workspace" description="Your private ReelLab workspace." path={location.pathname} noindex />{children}</>
}

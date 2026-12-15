import { Activity, ArrowUpRight, Eye, Film, HardDrive, Heart, MessageCircle, UserRound, Users } from 'lucide-react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Link } from 'react-router-dom'
import { useResource } from '../../hooks/useResource'
import { bytes, count } from '../../utils/format'
import { PageHeader, Loading, ErrorState } from '../../components/common/UI'

const palette = ['#ff335f', '#25e6d3', '#8b82f6']
const tip = { contentStyle: { background: '#1c1c24', color: '#fff', border: '1px solid #2a2a35', borderRadius: 10 } }

export default function DashboardPage() {
  const stats = useResource('/dashboard/stats')
  if (stats.loading) return <div className="page-content"><Loading/></div>
  if (stats.error) return <div className="page-content"><ErrorState error={stats.error} retry={stats.reload}/></div>

  const data = stats.data
  const cards = [
    [Film, 'Published reels', data.videos],
    [Eye, 'Total views', data.views],
    [Heart, 'Likes received', data.videoLikes],
    [MessageCircle, 'Comments received', data.comments],
    [Users, 'Followers', data.followers],
    [UserRound, 'Following', data.following],
    [HardDrive, 'Media storage', bytes(data.storageBytes)]
  ]

  return <div className="page-content dashboard-page">
    <PageHeader eyebrow="YOUR CREATIVE SPACE" title="Your dashboard." text="Track your reels, audience, and engagement in one private report." action={<button className="btn-secondary" onClick={stats.reload}><Activity size={16}/> Refresh data</button>}/>
    <div className="stats-grid">{cards.map(([Icon, label, value], i) => <div className="stat-card" key={label}><span className={`stat-icon color-${i % 3}`}><Icon size={20}/></span><p>{label}</p><strong>{typeof value === 'number' ? count(value) : value}</strong><small>Your account · Live</small></div>)}</div>
    <div className="chart-grid">
      <Chart title="Your publishing rhythm" subtitle="Your video uploads over time" empty={!data.uploads?.length}><ResponsiveContainer width="100%" height={240}><AreaChart data={data.uploads}><defs><linearGradient id="creatorUploadFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff335f" stopOpacity={.25}/><stop offset="1" stopColor="#ff335f" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#2a2a35" vertical={false}/><XAxis dataKey="day" stroke="#a1a1aa" fontSize={11}/><YAxis allowDecimals={false} stroke="#a1a1aa" fontSize={11}/><Tooltip {...tip}/><Area type="monotone" dataKey="count" stroke="#ff335f" strokeWidth={3} fill="url(#creatorUploadFill)"/></AreaChart></ResponsiveContainer></Chart>
      <Chart title="Audience engagement" subtitle="Likes and comments on your reels" empty={!data.engagement?.length}><ResponsiveContainer width="100%" height={240}><BarChart data={data.engagement}><CartesianGrid stroke="#2a2a35" vertical={false}/><XAxis dataKey="day" stroke="#a1a1aa" fontSize={11}/><YAxis allowDecimals={false} stroke="#a1a1aa" fontSize={11}/><Tooltip {...tip}/><Bar dataKey="likes" fill="#ff335f" radius={[5, 5, 0, 0]}/><Bar dataKey="comments" fill="#25e6d3" radius={[5, 5, 0, 0]}/></BarChart></ResponsiveContainer></Chart>
      <Chart title="Your most-liked reels" subtitle="Content with the strongest response" empty={!data.popular?.length}><ResponsiveContainer width="100%" height={240}><BarChart data={data.popular} layout="vertical" margin={{ left: 10 }}><XAxis type="number" allowDecimals={false} stroke="#a1a1aa" fontSize={11}/><YAxis type="category" dataKey="title" width={100} stroke="#a1a1aa" fontSize={11}/><Tooltip {...tip}/><Bar dataKey="likeCount" fill="#ff335f" radius={[0, 5, 5, 0]}/></BarChart></ResponsiveContainer></Chart>
      <Chart title="Your storage" subtitle="Media used by your account" empty={!data.storageBytes}><ResponsiveContainer width="100%" height={220}><PieChart><Pie data={data.storage} dataKey="bytes" nameKey="name" innerRadius={60} outerRadius={85} paddingAngle={5}>{data.storage.map((item, i) => <Cell fill={palette[i % palette.length]} key={item.name}/>)}</Pie><Tooltip {...tip} formatter={bytes}/></PieChart></ResponsiveContainer><div className="chart-legend">{data.storage.map((item, i) => <span key={item.name}><i style={{ background: palette[i % palette.length] }}/>{item.name} · {bytes(item.bytes)}</span>)}</div></Chart>
      <Chart title="Your most-viewed reels" subtitle="Reach across your published videos" empty={!data.mostViewed?.length}><ResponsiveContainer width="100%" height={240}><BarChart data={data.mostViewed} layout="vertical"><XAxis type="number" allowDecimals={false} stroke="#a1a1aa" fontSize={11}/><YAxis type="category" dataKey="title" width={100} stroke="#a1a1aa" fontSize={11}/><Tooltip {...tip}/><Bar dataKey="viewCount" fill="#8b82f6" radius={[0, 5, 5, 0]}/></BarChart></ResponsiveContainer></Chart>
      <section className="panel dashboard-next-step"><div className="section-heading"><h2>Keep creating</h2><span className="status-badge up"><span className="tiny-dot"/> PRIVATE</span></div><p className="muted">Your dashboard is visible only to you. Publish another reel to grow your audience report.</p><Link to="/upload" className="text-button">Upload a new reel <ArrowUpRight size={15}/></Link></section>
    </div>
  </div>
}

function Chart({ title, subtitle, empty, children }) {
  return <section className="panel chart-panel"><h2>{title}</h2><p className="muted">{subtitle}</p>{empty ? <div className="chart-empty">No activity yet. Publish a reel to start your report.</div> : children}</section>
}

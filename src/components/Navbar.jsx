import {NavLink} from 'react-router-dom'
import CurrencyPicker from './CurrencyPicker'
import Icon from './Icon'
const links=[['/','Overview','home'],['/history','Transactions','history'],['/totalexpense','Insights','chart']]
export default function Navbar(){
  return <aside className="app-sidebar"><div className="sidebar-inner">
    <NavLink to="/" className="brand"><span className="brand-icon"><Icon name="logo" size={25}/></span><span>Expense<span className="brand-secondary">Tracker</span><small>Personal finance</small></span></NavLink>
    <div className="sidebar-nav"><p className="sidebar-label">WORKSPACE</p><nav aria-label="Main navigation">{links.map(([to,label,icon])=><NavLink key={to} to={to} end={to==='/'} className={({isActive})=>'nav-link '+(isActive?'active':'')}><Icon name={icon} size={20}/><span>{label}</span></NavLink>)}</nav></div>
    <div className="sidebar-footer"><div className="local-badge"><Icon name="lock" size={18}/><span>Private by design<small>Stored on this browser</small></span></div><div className="sidebar-currency"><span>Currency</span><CurrencyPicker label="Navbar currency"/></div></div>
  </div></aside>
}

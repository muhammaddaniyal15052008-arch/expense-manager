import {useContext} from 'react'
import {ExpenseData} from './context/expenseData'
import {Routes,Route,Navigate} from 'react-router-dom'
import Dashboard from './pages/Dashboard'
import History from './pages/History'
import TotalExpense from './components/TotalExpense'
import Navbar from './components/Navbar'
import {useCurrency} from './context/currencyData'

export default function App(){
  const {storageError}=useContext(ExpenseData)
  const {currencyNotice,selectedCurrency,setSelectedCurrency,loading}=useCurrency()
  return <div className="app-shell"><Navbar/><main className="app-main">
    {storageError&&<p role="alert" className="notice warning">{storageError}</p>}
    {currencyNotice&&<div role="status" className="notice">{currencyNotice}{!loading&&<button type="button" className="text-button" onClick={()=>setSelectedCurrency(selectedCurrency)}>Retry rate</button>}</div>}
    <Routes><Route path="/" element={<Dashboard/>}/><Route path="/history" element={<History/>}/><Route path="/totalexpense" element={<TotalExpense/>}/><Route path="*" element={<Navigate to="/" replace/>}/></Routes>
  </main></div>
}

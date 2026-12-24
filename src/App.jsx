import React, { useContext } from 'react'
import { ExpenseData } from './context/expenseData'
import { Routes, Route, Navigate } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import History from './pages/History';
import TotalExpense from './components/TotalExpense';  // CHANGE YAHAN - 'components' se 'pages' kar do
import Navbar from './components/Navbar';
import { useCurrency } from './context/currencyData';

const App = () => {

    const { storageError } = useContext(ExpenseData)
    const { currencyNotice } = useCurrency()
    
    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
            <Navbar />
            <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
                {storageError && <p role="alert" className="bg-amber-50 text-amber-900 px-4 py-3 rounded-lg mb-4">{storageError}</p>}
                {currencyNotice && <p role="status" className="bg-blue-50 text-blue-900 px-4 py-3 rounded-lg mb-4">{currencyNotice}</p>}
                <Routes>
                    <Route path='/' element={<Dashboard />} /> 
                    <Route path='/history' element={<History />} />
                    <Route path='/totalexpense' element={<TotalExpense />} />
                    <Route path='*' element={<Navigate to='/' replace />} />
                </Routes>
            </main>
        </div>
    )
}

export default App

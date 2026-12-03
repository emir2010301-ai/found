import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Guard from './components/Guard'
import Home from './pages/Home'
import Catalog from './pages/Catalog'
import ItemDetails from './pages/ItemDetails'
import ItemForm from './pages/ItemForm'
import AuthPage from './pages/AuthPage'
import Reset from './pages/Reset'
import Dashboard from './pages/Dashboard'
import Admin from './pages/Admin'
import { Contacts, Faq, How, NotFound } from './pages/Info'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="catalog" element={<Catalog />} />
        <Route path="items/:id" element={<ItemDetails />} />
        <Route path="items/:id/edit" element={<Guard><ItemForm /></Guard>} />
        <Route path="new/:type" element={<Guard><ItemForm /></Guard>} />
        <Route path="auth" element={<AuthPage />} />
        <Route path="reset" element={<Guard><Reset /></Guard>} />
        <Route path="dashboard" element={<Guard><Dashboard /></Guard>} />
        <Route path="admin" element={<Guard admin><Admin /></Guard>} />
        <Route path="how" element={<How />} />
        <Route path="faq" element={<Faq />} />
        <Route path="contacts" element={<Contacts />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

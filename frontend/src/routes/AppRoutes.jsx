import React from 'react'
import { BrowserRouter as Router, Link, Route, Routes } from 'react-router-dom';
import UserRegister from '../pages/auth/UserRegister';
import ChooseRegister from '../pages/auth/ChooseRegister';
import UserLogin from '../pages/auth/UserLogin';
import FoodPartnerRegister from '../pages/auth/FoodPartnerRegister';
import FoodPartnerLogin from '../pages/auth/FoodPartnerLogin';
import Home from '../pages/general/Home';
import Saved from '../pages/general/Saved';
import BottomNav from '../components/BottomNav';
import CreateFood from '../pages/food-partner/CreateFood';
import PartnerDashboard from '../pages/food-partner/PartnerDashboard';
import Profile from '../pages/food-partner/Profile';
import Reels from '../pages/general/Reels';
import Restaurant from '../pages/general/Restaurant';
import Cart from '../pages/general/Cart';
import Orders from '../pages/general/Orders';
import Lucknow from '../pages/general/Lucknow';
import DinerProfile from '../pages/general/DinerProfile';

const NotFound = () => (
    <main className="app-shell not-found-page">
        <span className="eyebrow">404 · OFF THE MENU</span>
        <h1>We could not find<br /><em>that plate.</em></h1>
        <p>The page you asked for is not on today&apos;s menu.</p>
        <Link to="/" className="primary-button" style={{ textDecoration: 'none' }}>Back to discovery <span>→</span></Link>
    </main>
);

const AppRoutes = () => {
    return (
        <Router>
            <Routes>
                <Route path="/register" element={<ChooseRegister />} />
                <Route path="/user/register" element={<UserRegister />} />
                <Route path="/user/login" element={<UserLogin />} />
                <Route path="/food-partner/register" element={<FoodPartnerRegister />} />
                <Route path="/food-partner/login" element={<FoodPartnerLogin />} />
                <Route path="/" element={<><Home /><BottomNav /></>} />
                <Route path="/lucknow" element={<><Lucknow /><BottomNav /></>} />
                <Route path="/reels" element={<><Reels /><BottomNav /></>} />
                <Route path="/restaurant/:id" element={<><Restaurant /><BottomNav /></>} />
                <Route path="/cart" element={<><Cart /><BottomNav /></>} />
                <Route path="/orders" element={<><Orders /><BottomNav /></>} />
                <Route path="/saved" element={<><Saved /><BottomNav /></>} />
                <Route path="/profile" element={<><DinerProfile /><BottomNav /></>} />
                <Route path="/partner" element={<><PartnerDashboard /><BottomNav /></>} />
                <Route path="/create-food" element={<CreateFood />} />
                <Route path="/food-partner/:id" element={<Profile />} />
                <Route path="*" element={<><NotFound /><BottomNav /></>} />
            </Routes>
        </Router>
    )
}

export default AppRoutes

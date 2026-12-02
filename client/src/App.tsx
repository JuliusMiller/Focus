import { BrowserRouter, Routes, Route, NavLink, Navigate } from "react-router";
import FocusProvider from "./components/FocusProvider";
import { FocusIcon, GoalsIcon, HomeIcon, PlanIcon, ReviewIcon } from "./components/Icons";
import Logo from "./components/Logo";
import NavTimer from "./components/NavTimer";
import HomePage from "./pages/HomePage";
import PlanPage from "./pages/PlanPage";
import FocusPage from "./pages/FocusPage";
import GoalsPage from "./pages/GoalsPage";
import ReviewPage from "./pages/ReviewPage";
import "./App.css";

export default function App() {
  return (
    <BrowserRouter>
      <FocusProvider>
        <nav className="nav">
          <span className="nav-brand" aria-label="Focus"><Logo size={23} /></span>
          {/* A row of links on a computer, a tab bar at the bottom on a phone */}
          <div className="nav-links">
            <NavLink to="/" end className="nav-link"><HomeIcon size={21} aria-hidden="true" /><span>Home</span></NavLink>
            <NavLink to="/plan" className="nav-link"><PlanIcon size={21} aria-hidden="true" /><span>Plan</span></NavLink>
            <NavLink to="/focus" className="nav-link"><FocusIcon size={21} aria-hidden="true" /><span>Focus</span></NavLink>
            <NavLink to="/goals" className="nav-link"><GoalsIcon size={21} aria-hidden="true" /><span>Goals</span></NavLink>
            <NavLink to="/review" className="nav-link"><ReviewIcon size={21} aria-hidden="true" /><span>Review</span></NavLink>
          </div>
          <NavTimer />
        </nav>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/plan" element={<PlanPage />} />
          <Route path="/focus" element={<FocusPage />} />
          <Route path="/goals" element={<GoalsPage />} />
          <Route path="/review" element={<ReviewPage />} />
          {/* Addresses from before the redesign */}
          <Route path="/notes" element={<Navigate to="/" replace />} />
          <Route path="/dashboard" element={<Navigate to="/review" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </FocusProvider>
    </BrowserRouter>
  );
}

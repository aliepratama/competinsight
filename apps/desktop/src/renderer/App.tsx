import React from 'react';
import { Routes, Route } from 'react-router-dom';
import AppLayout from './layouts/AppLayout';
import ProjectList from './pages/ProjectList';
import SettingsPage from './pages/SettingsPage';
import DashboardPage from './pages/DashboardPage';
import ReviewAnalysisPage from './pages/ReviewAnalysisPage';

function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<ProjectList />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/analysis" element={<ReviewAnalysisPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
    </Routes>
  );
}

export default App;

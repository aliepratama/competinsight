import React from 'react';
import { Routes, Route } from 'react-router-dom';
import ProjectLayout from './layouts/ProjectLayout';
import ProjectList from './pages/ProjectList';
import SettingsPage from './pages/SettingsPage';
import DashboardPage from './pages/DashboardPage';
import ReviewAnalysisPage from './pages/ReviewAnalysisPage';
import ReviewsPage from './pages/ReviewsPage';
import ExportPage from './pages/ExportPage';
import TrainingLabPage from './pages/TrainingLabPage';

import GlobalLayout from './layouts/GlobalLayout';

function App() {
  return (
    <Routes>
      <Route path="/" element={<ProjectList />} />
      <Route element={<GlobalLayout />}>
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
      <Route element={<ProjectLayout />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/analysis" element={<ReviewAnalysisPage />} />
        <Route path="/reviews" element={<ReviewsPage />} />
        <Route path="/training" element={<TrainingLabPage />} />
        <Route path="/export" element={<ExportPage />} />
      </Route>
    </Routes>
  );
}

export default App;

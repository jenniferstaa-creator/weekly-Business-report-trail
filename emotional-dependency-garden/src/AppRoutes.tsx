import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { DependencyProvider } from './state/DependencyContext'
import Home from './pages/Home'
import Detect from './pages/Detect'
import Calm from './pages/Calm'
import Me from './pages/Me'
import ExerciseTimer from './pages/ExerciseTimer'
import Support from './pages/Support'

export default function AppRoutes() {
  return (
    <DependencyProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/detect" element={<Detect />} />
          <Route path="/calm" element={<Calm />} />
          <Route path="/me" element={<Me />} />
          <Route path="/exercise" element={<ExerciseTimer />} />
          <Route path="/support" element={<Support />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </DependencyProvider>
  )
}


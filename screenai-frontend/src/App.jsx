import React, { useState, useEffect } from 'react';
import RecruiterAuth from './components/RecruiterAuth';
import RecruiterDashboard from './components/RecruiterDashboard';
import CandidatePortal from './components/CandidatePortal';
import { authService } from './services/api';

function App() {
  const [currentHash, setCurrentHash] = useState(window.location.hash);
  const [recruiterName, setRecruiterName] = useState(localStorage.getItem('recruiter_name') || '');
  const [isLoggedIn, setIsLoggedIn] = useState(!!localStorage.getItem('recruiter_token'));

  // Listen to hash changes for simple routing
  useEffect(() => {
    const handleHashChange = () => {
      setCurrentHash(window.location.hash);
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleAuthSuccess = (name) => {
    setRecruiterName(name);
    setIsLoggedIn(true);
    window.location.hash = '#dashboard';
  };

  const handleLogout = () => {
    authService.logout();
    setRecruiterName('');
    setIsLoggedIn(false);
    window.location.hash = '';
  };

  // Determine what view to render based on URL hash routing
  // E.g. #test/abcdef123456 -> Candidate Exam Portal
  const isCandidateRoute = currentHash.startsWith('#test/');

  if (isCandidateRoute) {
    const token = currentHash.split('#test/')[1];
    return <CandidatePortal token={token} />;
  }

  // Otherwise, load Recruiter views
  return isLoggedIn ? (
    <RecruiterDashboard recruiterName={recruiterName} onLogout={handleLogout} />
  ) : (
    <RecruiterAuth onAuthSuccess={handleAuthSuccess} />
  );
}

export default App;

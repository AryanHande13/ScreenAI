import React, { useState, useEffect, useRef } from 'react';
import { jobService, candidateService } from '../services/api';
import io from 'socket.io-client';
import { 
  Briefcase, Plus, Users, Award, ShieldAlert, 
  Search, Upload, Send, FileText, CheckCircle, 
  AlertTriangle, Clock, RefreshCw, LogOut, ChevronRight
} from 'lucide-react';

export default function RecruiterDashboard({ recruiterName, onLogout }) {
  const [jobs, setJobs] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [proctorAlerts, setProctorAlerts] = useState([]);
  const [activeTab, setActiveTab] = useState('pipeline'); // 'pipeline' | 'proctor'
  
  // Forms state
  const [showCreateJob, setShowCreateJob] = useState(false);
  const [newJobTitle, setNewJobTitle] = useState('');
  const [newJobDesc, setNewJobDesc] = useState('');
  
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [uploadFile, setUploadFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState(false);
  
  // Detail views
  const [activeCandidateReport, setActiveCandidateReport] = useState(null);

  const fileInputRef = useRef(null);

  // Fetch all jobs on load
  useEffect(() => {
    fetchJobs();
  }, []);

  // Fetch candidates and set up Socket connection when job changes
  useEffect(() => {
    if (selectedJob) {
      fetchCandidates(selectedJob._id);
      setProctorAlerts([]); // Reset alerts for new job monitor

      const socket = io('http://localhost:5000');
      socket.emit('join-recruiter', { jobId: selectedJob._id });
      
      socket.on('proctor-alert', (alert) => {
        setProctorAlerts(prev => [alert, ...prev]);
        // Also refresh candidates to update logs in background
        fetchCandidates(selectedJob._id);
      });

      return () => {
        socket.disconnect();
      };
    }
  }, [selectedJob]);

  const fetchJobs = async () => {
    try {
      const data = await jobService.getAll();
      setJobs(data);
      if (data.length > 0 && !selectedJob) {
        setSelectedJob(data[0]);
      }
    } catch (err) {
      console.error("Error fetching jobs:", err);
    }
  };

  const fetchCandidates = async (jobId) => {
    try {
      const data = await candidateService.getByJobId(jobId);
      setCandidates(data);
    } catch (err) {
      console.error("Error fetching candidates:", err);
    }
  };

  const handleCreateJob = async (e) => {
    e.preventDefault();
    if (!newJobTitle.trim() || !newJobDesc.trim()) return;

    try {
      const newJob = await jobService.create(newJobTitle, newJobDesc);
      setJobs([newJob, ...jobs]);
      setSelectedJob(newJob);
      setNewJobTitle('');
      setNewJobDesc('');
      setShowCreateJob(false);
    } catch (err) {
      console.error("Error creating job:", err);
    }
  };

  const handleInviteCandidate = async (e) => {
    e.preventDefault();
    if (!inviteName.trim() || !inviteEmail.trim() || !selectedJob) return;

    try {
      await candidateService.invite(inviteName, inviteEmail, selectedJob._id);
      setInviteName('');
      setInviteEmail('');
      fetchCandidates(selectedJob._id);
    } catch (err) {
      alert(err.response?.data?.message || 'Error inviting candidate');
    }
  };

  const handleResumeUpload = async (e) => {
    e.preventDefault();
    if (!uploadFile || !inviteName.trim() || !inviteEmail.trim() || !selectedJob) {
      setUploadError('All fields including resume PDF are required');
      return;
    }
    
    setUploadError('');
    setUploadSuccess(false);
    setIsUploading(true);

    const formData = new FormData();
    formData.append('resume', uploadFile);
    formData.append('name', inviteName);
    formData.append('email', inviteEmail);
    formData.append('jobId', selectedJob._id);

    try {
      await candidateService.uploadResume(formData);
      setInviteName('');
      setInviteEmail('');
      setUploadFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setUploadSuccess(true);
      fetchCandidates(selectedJob._id);
    } catch (err) {
      setUploadError(err.response?.data?.message || 'Error uploading and screening resume');
    } finally {
      setIsUploading(false);
    }
  };

  // Helper to determine status badge classes
  const getStatusBadge = (status) => {
    switch (status) {
      case 'invited': return <span className="badge badge-info">Invited</span>;
      case 'started': return <span className="badge badge-warning">Started</span>;
      case 'completed': return <span className="badge badge-success">Completed</span>;
      case 'graded': return <span className="badge badge-success">Graded</span>;
      default: return <span className="badge">{status}</span>;
    }
  };

  return (
    <div style={styles.dashboardContainer}>
      {/* Top Navbar */}
      <header style={styles.navbar}>
        <div style={styles.navBrand}>
          <span style={styles.brandText}>Screen</span>
          <span style={styles.brandHighlight}>AI</span>
          <span style={styles.badgeRecruiter}>Recruiter Portal</span>
        </div>
        <div style={styles.navUser}>
          <span style={styles.userName}>Welcome, <strong>{recruiterName}</strong></span>
          <button className="btn btn-secondary" onClick={onLogout} style={styles.logoutBtn}>
            <LogOut size={16} /> Logout
          </button>
        </div>
      </header>

      <div style={styles.mainLayout}>
        {/* Left Sidebar - Job listings */}
        <aside style={styles.sidebar}>
          <div style={styles.sidebarHeader}>
            <h3>Job Postings</h3>
            <button className="btn btn-primary" onClick={() => setShowCreateJob(true)} style={styles.addJobBtn}>
              <Plus size={16} /> New Job
            </button>
          </div>

          {showCreateJob ? (
            <form onSubmit={handleCreateJob} className="glass-panel" style={styles.jobForm}>
              <h4>Create Screening Job</h4>
              <div className="form-group" style={{ marginTop: '12px' }}>
                <label>Job Title</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Senior Frontend Dev"
                  value={newJobTitle}
                  onChange={(e) => setNewJobTitle(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>Job Description</label>
                <textarea
                  className="form-control"
                  style={{ minHeight: '120px', resize: 'vertical' }}
                  placeholder="Paste JD. We will auto-generate questions and vector indexing..."
                  value={newJobDesc}
                  onChange={(e) => setNewJobDesc(e.target.value)}
                  required
                />
              </div>
              <div style={styles.formActions}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreateJob(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Create</button>
              </div>
            </form>
          ) : null}

          <div style={styles.jobList}>
            {jobs.length === 0 ? (
              <p style={styles.emptyText}>No job postings created yet.</p>
            ) : (
              jobs.map((job) => (
                <div
                  key={job._id}
                  style={{
                    ...styles.jobCard,
                    borderLeft: selectedJob?._id === job._id ? '4px solid var(--primary)' : '4px solid transparent',
                    background: selectedJob?._id === job._id ? 'rgba(255, 255, 255, 0.05)' : 'transparent',
                  }}
                  onClick={() => setSelectedJob(job)}
                >
                  <div style={styles.jobCardHeader}>
                    <h4>{job.title}</h4>
                    <ChevronRight size={16} style={{ color: selectedJob?._id === job._id ? '#FFFFFF' : 'var(--text-secondary)' }} />
                  </div>
                  <p style={styles.jobCardSub}>Created {new Date(job.createdAt).toLocaleDateString()}</p>
                </div>
              ))
            )}
          </div>
        </aside>

        {/* Right Content Area */}
        <main style={styles.content}>
          {selectedJob ? (
            <div style={styles.contentWrapper}>
              <div style={styles.jobHeading}>
                <h2>{selectedJob.title}</h2>
                <div style={styles.quickSpecs}>
                  <span><strong>AI Challenges:</strong> {selectedJob.questions.length} JS Coding Tasks</span>
                </div>
              </div>

              {/* Stats Bar */}
              <div style={styles.statsBar}>
                <div className="glass-panel" style={styles.statBox}>
                  <Users size={24} style={{ color: 'var(--primary)' }} />
                  <div>
                    <h5>{candidates.length}</h5>
                    <p>Total Applied</p>
                  </div>
                </div>
                <div className="glass-panel" style={styles.statBox}>
                  <Award size={24} style={{ color: 'var(--accent-neon)' }} />
                  <div>
                    <h5>{candidates.filter(c => c.matchScore >= 70).length}</h5>
                    <p>Highly Matched (Score &gt;= 70%)</p>
                  </div>
                </div>
                <div className="glass-panel" style={styles.statBox}>
                  <Clock size={24} style={{ color: 'var(--warning)' }} />
                  <div>
                    <h5>{candidates.filter(c => c.status === 'started').length}</h5>
                    <p>Active Tests</p>
                  </div>
                </div>
                <div className="glass-panel" style={styles.statBox}>
                  <ShieldAlert size={24} style={{ color: 'var(--danger)' }} />
                  <div>
                    <h5>{candidates.filter(c => c.proctorLogs.length > 5).length}</h5>
                    <p>Cheating Alerts</p>
                  </div>
                </div>
              </div>

              {/* Toggle Tabs */}
              <div style={styles.tabsContainer}>
                <button
                  style={{ ...styles.tab, borderBottom: activeTab === 'pipeline' ? '2px solid var(--primary)' : '2px solid transparent', color: activeTab === 'pipeline' ? '#FFFFFF' : 'var(--text-secondary)' }}
                  onClick={() => setActiveTab('pipeline')}
                >
                  <Users size={16} /> Candidate Pipeline
                </button>
                <button
                  style={{ ...styles.tab, borderBottom: activeTab === 'proctor' ? '2px solid var(--primary)' : '2px solid transparent', color: activeTab === 'proctor' ? '#FFFFFF' : 'var(--text-secondary)' }}
                  onClick={() => setActiveTab('proctor')}
                >
                  <ShieldAlert size={16} /> Proctor Monitor {proctorAlerts.length > 0 && <span style={styles.badgeAlertCount}>{proctorAlerts.length}</span>}
                </button>
              </div>

              {activeTab === 'pipeline' ? (
                <div style={styles.tabContent}>
                  {/* Uploader forms */}
                  <div style={styles.uploaderSplit}>
                    {/* Add Candidate Form */}
                    <div className="glass-panel" style={styles.uploadCard}>
                      <h4>Screen Resume (PDF Auto-Embeddings Match)</h4>
                      <form onSubmit={handleResumeUpload} style={{ marginTop: '12px' }}>
                        <div className="form-group">
                          <label>Name</label>
                          <input
                            type="text"
                            className="form-control"
                            placeholder="Candidate Name"
                            value={inviteName}
                            onChange={(e) => setInviteName(e.target.value)}
                            required
                          />
                        </div>
                        <div className="form-group">
                          <label>Email</label>
                          <input
                            type="email"
                            className="form-control"
                            placeholder="candidate@gmail.com"
                            value={inviteEmail}
                            onChange={(e) => setInviteEmail(e.target.value)}
                            required
                          />
                        </div>
                        <div className="form-group">
                          <label>Upload PDF Resume</label>
                          <input
                            type="file"
                            ref={fileInputRef}
                            accept=".pdf"
                            onChange={(e) => setUploadFile(e.target.files[0])}
                            required
                          />
                        </div>
                        {uploadError && <p style={{ color: 'var(--danger)', fontSize: '13px', margin: '10px 0' }}>{uploadError}</p>}
                        {uploadSuccess && <p style={{ color: 'var(--accent-neon)', fontSize: '13px', margin: '10px 0' }}>✓ Resume matched & candidate invited successfully!</p>}
                        
                        <button type="submit" className="btn btn-success" disabled={isUploading} style={{ width: '100%' }}>
                          {isUploading ? <RefreshCw size={16} className="shake-element" /> : <Upload size={16} />} 
                          {isUploading ? 'Parsing Resume & Matching...' : 'Screen & Match Resume'}
                        </button>
                      </form>
                    </div>

                    {/* Invite Link Generator */}
                    <div className="glass-panel" style={styles.uploadCard}>
                      <h4>Quick Invite (Generate Exam Link)</h4>
                      <form onSubmit={handleInviteCandidate} style={{ marginTop: '12px' }}>
                        <div className="form-group">
                          <label>Name</label>
                          <input
                            type="text"
                            className="form-control"
                            placeholder="Candidate Name"
                            value={inviteName}
                            onChange={(e) => setInviteName(e.target.value)}
                            required
                          />
                        </div>
                        <div className="form-group">
                          <label>Email</label>
                          <input
                            type="email"
                            className="form-control"
                            placeholder="candidate@gmail.com"
                            value={inviteEmail}
                            onChange={(e) => setInviteEmail(e.target.value)}
                            required
                          />
                        </div>
                        <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '38px' }}>
                          <Send size={16} /> Send Invitation Link
                        </button>
                      </form>
                    </div>
                  </div>

                  {/* Candidate List Table */}
                  <div className="glass-panel" style={{ marginTop: '24px', overflowX: 'auto' }}>
                    <table style={styles.table}>
                      <thead>
                        <tr>
                          <th>Candidate</th>
                          <th>Status</th>
                          <th>Semantic Match Score</th>
                          <th>Exam Output</th>
                          <th>Logs</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {candidates.length === 0 ? (
                          <tr>
                            <td colSpan="6" style={{ textAlign: 'center', padding: '30px', color: 'var(--text-secondary)' }}>
                              No candidates invited yet. Try screening a resume or generating a quick invite.
                            </td>
                          </tr>
                        ) : (
                          candidates.map((c) => (
                            <tr key={c._id}>
                              <td>
                                <div style={{ fontWeight: '500' }}>{c.name}</div>
                                <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{c.email}</div>
                              </td>
                              <td>{getStatusBadge(c.status)}</td>
                              <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <div style={styles.matchBarContainer}>
                                    <div style={{ ...styles.matchBar, width: `${c.matchScore || 0}%`, background: (c.matchScore || 0) >= 70 ? 'var(--accent-neon)' : 'var(--primary)' }} />
                                  </div>
                                  <span style={{ fontSize: '13px', fontWeight: '600' }}>{c.matchScore || 0}%</span>
                                </div>
                              </td>
                              <td style={{ fontWeight: '600' }}>
                                {c.status === 'graded' || c.status === 'completed' ? (
                                  <span style={{ color: (c.aiReport?.score || 0) >= 75 ? 'var(--accent-neon)' : '#FFFFFF' }}>
                                    {c.aiReport?.score || 0}/100
                                  </span>
                                ) : 'N/A'}
                              </td>
                              <td>
                                <span style={{ color: c.proctorLogs.length > 5 ? 'var(--danger)' : c.proctorLogs.length > 0 ? 'var(--warning)' : 'var(--text-secondary)' }}>
                                  {c.proctorLogs.length} events
                                </span>
                              </td>
                              <td>
                                {c.status === 'invited' && (
                                  <button 
                                    className="btn btn-secondary"
                                    onClick={() => {
                                      navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}#test/${c.testToken}`);
                                      alert("Copied test URL to clipboard!");
                                    }}
                                    style={{ fontSize: '11px', padding: '6px 10px' }}
                                  >
                                    Copy Link
                                  </button>
                                )}
                                {(c.status === 'completed' || c.status === 'graded') && (
                                  <button 
                                    className="btn btn-primary"
                                    onClick={() => setActiveCandidateReport(c)}
                                    style={{ fontSize: '11px', padding: '6px 10px' }}
                                  >
                                    View Report
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                /* PROCTOR TAB */
                <div style={styles.tabContent}>
                  <div className="glass-panel">
                    <h3 style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <ShieldAlert style={{ color: 'var(--danger)' }} /> 
                      Live Exam Proctoring Log Stream
                    </h3>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '16px' }}>
                      Candidates currently attempting their exams broadcast activity signals. Integrity violations trigger real-time logs below.
                    </p>

                    <div style={styles.logList}>
                      {proctorAlerts.length === 0 ? (
                        <div style={styles.emptyLogBox}>
                          <CheckCircle size={32} style={{ color: 'var(--accent-neon)', marginBottom: '8px' }} />
                          <p>Listening for exam sessions... No cheating alerts triggered in this session.</p>
                        </div>
                      ) : (
                        proctorAlerts.map((alert, index) => (
                          <div key={index} style={styles.logCard}>
                            <AlertTriangle size={18} style={{ color: 'var(--danger)', marginTop: '2px' }} />
                            <div style={{ flexGrow: 1 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <strong>{alert.candidateName}</strong>
                                <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                                  {new Date(alert.timestamp).toLocaleTimeString()}
                                </span>
                              </div>
                              <p style={{ fontSize: '13px', color: '#FFFFFF', marginTop: '4px' }}>
                                Triggered: <span style={{ color: 'var(--warning)', fontWeight: '600' }}>{alert.eventType}</span>
                              </p>
                              <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                                Details: {alert.details}
                              </p>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div style={styles.emptyDashboard}>
              <Briefcase size={64} style={{ color: 'var(--text-secondary)', marginBottom: '16px' }} />
              <h3>No Selected Job</h3>
              <p style={{ color: 'var(--text-secondary)', marginTop: '8px' }}>
                Select an existing job description on the left panel or create a new job to start matching candidate profiles.
              </p>
            </div>
          )}
        </main>
      </div>

      {/* Candidate Evaluation Report Modal */}
      {activeCandidateReport && (
        <div style={styles.modalOverlay}>
          <div className="glass-panel" style={styles.modalCard}>
            <div style={styles.modalHeader}>
              <div>
                <h3>AI Candidate Screening Report</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>
                  Applicant: <strong>{activeCandidateReport.name}</strong> ({activeCandidateReport.email})
                </p>
              </div>
              <button className="btn btn-secondary" onClick={() => setActiveCandidateReport(null)}>Close</button>
            </div>

            <div style={styles.modalGrid}>
              {/* Left Column: Scores & Logs */}
              <div>
                <div style={styles.modalMetrics}>
                  <div style={styles.modalMetricBox}>
                    <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>RESUME MATCH SCORE</span>
                    <h3 style={{ fontSize: '28px', color: 'var(--primary)' }}>{activeCandidateReport.matchScore}%</h3>
                  </div>
                  <div style={styles.modalMetricBox}>
                    <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>AI GRADE SCORE</span>
                    <h3 style={{ fontSize: '28px', color: 'var(--accent-neon)' }}>
                      {activeCandidateReport.aiReport?.score || 0}/100
                    </h3>
                  </div>
                  <div style={styles.modalMetricBox}>
                    <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>PROCTOR LOGS</span>
                    <h3 style={{ fontSize: '28px', color: activeCandidateReport.proctorLogs.length > 5 ? 'var(--danger)' : 'var(--text-primary)' }}>
                      {activeCandidateReport.proctorLogs.length}
                    </h3>
                  </div>
                </div>

                <div style={{ marginTop: '20px' }}>
                  <h4>AI Execution Insights</h4>
                  <div style={styles.aiBreakdownContainer}>
                    <div style={styles.aiBreakdownRow}>
                      <strong>Big O Complexity:</strong>
                      <span>{activeCandidateReport.aiReport?.analysis?.complexity || 'Analyzing...'}</span>
                    </div>
                    <div style={styles.aiBreakdownRow}>
                      <strong>Test Edge Cases:</strong>
                      <span>{activeCandidateReport.aiReport?.analysis?.accuracy || 'Analyzing...'}</span>
                    </div>
                    <div style={styles.aiBreakdownRow}>
                      <strong>Syntax & Styling:</strong>
                      <span>{activeCandidateReport.aiReport?.analysis?.styling || 'Analyzing...'}</span>
                    </div>
                  </div>
                </div>

                <div style={{ marginTop: '20px' }}>
                  <h4>Proctoring Warnings Timeline</h4>
                  <div style={styles.modalLogsTimeline}>
                    {activeCandidateReport.proctorLogs.length === 0 ? (
                      <p style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>No security violations flagged.</p>
                    ) : (
                      activeCandidateReport.proctorLogs.map((log, index) => (
                        <div key={index} style={styles.timelineItem}>
                          <span style={styles.timelineDot} />
                          <div>
                            <span style={{ fontWeight: '600', fontSize: '13px', color: 'var(--warning)' }}>{log.eventType}</span>
                            <span style={{ fontSize: '11px', color: 'var(--text-secondary)', marginLeft: '10px' }}>
                              {new Date(log.timestamp).toLocaleTimeString()}
                            </span>
                            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>{log.details}</p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column: AI Feedback & Code Submissions */}
              <div style={styles.reportRightCol}>
                <div style={{ background: 'rgba(255,255,255,0.02)', padding: '16px', borderRadius: '8px', border: '1px solid var(--bg-card-border)' }}>
                  <h4>Gemini Evaluation Feedback</h4>
                  <p style={{ fontSize: '14px', color: '#E5E7EB', lineHeight: '1.6', marginTop: '8px', whiteSpace: 'pre-wrap' }}>
                    {activeCandidateReport.aiReport?.feedback || 'Generating report feedback...'}
                  </p>
                </div>

                <div style={{ marginTop: '20px' }}>
                  <h4>Candidate Submissions</h4>
                  {activeCandidateReport.codeSubmissions?.map((sub, index) => (
                    <div key={index} style={styles.codeSubBox}>
                      <div style={styles.codeSubHeader}>
                        <strong>Task {index + 1} ({sub.language})</strong>
                        <span style={styles.badgeSuccess}>
                          {sub.passedCases} / {sub.totalCases} Tests Passed
                        </span>
                      </div>
                      <pre style={styles.codeView}>{sub.code}</pre>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  dashboardContainer: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    background: 'var(--bg-main)'
  },
  navbar: {
    height: '64px',
    background: 'rgba(17, 24, 39, 0.9)',
    borderBottom: '1px solid var(--bg-card-border)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 24px',
    zIndex: 10,
  },
  navBrand: {
    fontSize: '20px',
    fontWeight: '700',
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
  },
  brandText: { color: '#FFFFFF' },
  brandHighlight: { color: 'var(--primary)' },
  badgeRecruiter: {
    fontSize: '11px',
    background: 'var(--primary)',
    color: '#FFFFFF',
    padding: '2px 8px',
    borderRadius: '4px',
    marginLeft: '10px',
    fontWeight: '500',
  },
  navUser: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
  },
  userName: {
    fontSize: '14px',
    color: 'var(--text-secondary)',
  },
  logoutBtn: {
    fontSize: '12px',
    padding: '8px 12px',
  },
  mainLayout: {
    display: 'flex',
    flexGrow: 1,
    height: 'calc(100vh - 64px)',
    overflow: 'hidden',
  },
  sidebar: {
    width: '320px',
    background: 'rgba(17, 24, 39, 0.5)',
    borderRight: '1px solid var(--bg-card-border)',
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
    overflowY: 'auto',
  },
  sidebarHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '20px',
  },
  addJobBtn: {
    padding: '6px 12px',
    fontSize: '12px',
  },
  jobForm: {
    marginBottom: '20px',
    padding: '16px',
  },
  formActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '10px',
    marginTop: '12px',
  },
  jobList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  jobCard: {
    padding: '16px',
    borderRadius: '8px',
    cursor: 'pointer',
    transition: 'all 0.2s',
    border: '1px solid var(--bg-card-border)'
  },
  jobCardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  jobCardSub: {
    fontSize: '12px',
    color: 'var(--text-secondary)',
    marginTop: '4px',
  },
  emptyText: {
    color: 'var(--text-secondary)',
    fontSize: '13px',
    textAlign: 'center',
    marginTop: '20px',
  },
  content: {
    flexGrow: 1,
    background: 'var(--bg-main)',
    padding: '24px',
    overflowY: 'auto',
  },
  contentWrapper: {
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
  },
  jobHeading: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '1px solid var(--bg-card-border)',
    paddingBottom: '16px',
  },
  quickSpecs: {
    fontSize: '13px',
    color: 'var(--text-secondary)',
  },
  statsBar: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '16px',
  },
  statBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    padding: '20px',
  },
  tabsContainer: {
    display: 'flex',
    borderBottom: '1px solid var(--bg-card-border)',
    gap: '24px',
  },
  tab: {
    background: 'none',
    border: 'none',
    padding: '12px 4px',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: '500',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    transition: 'all 0.2s',
  },
  badgeAlertCount: {
    background: 'var(--danger)',
    color: '#FFFFFF',
    fontSize: '10px',
    fontWeight: '700',
    borderRadius: '99px',
    padding: '2px 6px',
  },
  tabContent: {
    marginTop: '10px',
  },
  uploaderSplit: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
    gap: '20px',
  },
  uploadCard: {
    padding: '20px',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left',
    fontSize: '14px',
  },
  matchBarContainer: {
    width: '100px',
    height: '8px',
    background: 'rgba(255,255,255,0.05)',
    borderRadius: '4px',
    overflow: 'hidden',
  },
  matchBar: {
    height: '100%',
  },
  logList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    maxHeight: '400px',
    overflowY: 'auto',
    marginTop: '16px',
  },
  emptyLogBox: {
    textAlign: 'center',
    padding: '40px',
    color: 'var(--text-secondary)',
  },
  logCard: {
    display: 'flex',
    gap: '14px',
    padding: '14px',
    background: 'rgba(239, 68, 68, 0.03)',
    border: '1px solid rgba(239, 68, 68, 0.1)',
    borderRadius: '8px',
  },
  emptyDashboard: {
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0, 0, 0, 0.75)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
    padding: '20px',
  },
  modalCard: {
    width: '100%',
    maxWidth: '960px',
    maxHeight: '90vh',
    overflowY: 'auto',
  },
  modalHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '1px solid var(--bg-card-border)',
    paddingBottom: '16px',
    marginBottom: '20px',
  },
  modalGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1.2fr',
    gap: '24px',
  },
  modalMetrics: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '12px',
  },
  modalMetricBox: {
    background: 'rgba(255, 255, 255, 0.02)',
    padding: '12px',
    borderRadius: '8px',
    border: '1px solid var(--bg-card-border)',
    textAlign: 'center',
  },
  aiBreakdownContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    background: 'rgba(255, 255, 255, 0.01)',
    padding: '14px',
    borderRadius: '8px',
    border: '1px solid var(--bg-card-border)',
    marginTop: '8px',
  },
  aiBreakdownRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '13px',
  },
  modalLogsTimeline: {
    maxHeight: '200px',
    overflowY: 'auto',
    marginTop: '8px',
    paddingLeft: '10px',
  },
  timelineItem: {
    position: 'relative',
    paddingLeft: '20px',
    paddingBottom: '16px',
    borderLeft: '1px solid var(--bg-card-border)',
  },
  timelineDot: {
    position: 'absolute',
    left: '-5px',
    top: '4px',
    width: '9px',
    height: '9px',
    background: 'var(--warning)',
    borderRadius: '50%',
  },
  reportRightCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  codeSubBox: {
    background: '#0B0F19',
    borderRadius: '8px',
    border: '1px solid var(--bg-card-border)',
    padding: '14px',
    marginBottom: '12px',
  },
  codeSubHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '8px',
    fontSize: '13px',
  },
  codeView: {
    fontFamily: 'var(--font-mono)',
    fontSize: '12px',
    color: '#D1D5DB',
    padding: '10px',
    background: '#070A13',
    borderRadius: '6px',
    overflowX: 'auto',
    border: '1px solid rgba(255,255,255,0.03)',
  },
};
// Add table styles to tr/td in component
const tableStyle = {
  th: {
    padding: '12px',
    borderBottom: '2px solid var(--bg-card-border)',
    color: 'var(--text-secondary)',
    fontWeight: '600',
  },
  td: {
    padding: '16px 12px',
    borderBottom: '1px solid var(--bg-card-border)',
  }
};
// Modify styles in compile
styles.table = {
  width: '100%',
  borderCollapse: 'collapse',
  textAlign: 'left',
  fontSize: '14px',
};

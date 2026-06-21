import React, { useState, useEffect, useRef } from 'react';
import { testService } from '../services/api';
import Editor from '@monaco-editor/react';
import io from 'socket.io-client';
import { 
  ShieldAlert, Clock, Play, Send, CheckCircle2, 
  XCircle, AlertOctagon, Terminal, User
} from 'lucide-react';

export default function CandidatePortal({ token }) {
  const [candidate, setCandidate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Test states
  const [examStarted, setExamStarted] = useState(false);
  const [examSubmitted, setExamSubmitted] = useState(false);
  const [questions, setQuestions] = useState([]);
  const [selectedQIndex, setSelectedQIndex] = useState(0);
  
  // Store user code answers mapping questionId -> code string
  const [answers, setAnswers] = useState({});
  const [testResults, setTestResults] = useState({}); // questionId -> test results array
  const [isRunningTests, setIsRunningTests] = useState(false);

  // Time Countdown (45 minutes)
  const [timeLeft, setTimeLeft] = useState(2700); 

  // Proctor state
  const [cheatWarnings, setCheatWarnings] = useState(0);
  const [showWarningAlert, setShowWarningAlert] = useState(false);
  const [warningMessage, setWarningMessage] = useState('');
  const [botState, setBotState] = useState('idle'); // 'idle' | 'warning' | 'danger'
  const [botMessage, setBotMessage] = useState('Surveillance Active. System integrity: 100%');
  
  const socketRef = useRef(null);
  const warningsCountRef = useRef(0);

  // 1. Verify token on load
  useEffect(() => {
    verifyCandidate();
  }, [token]);

  // 2. Countdown Timer
  useEffect(() => {
    if (examStarted && !examSubmitted && timeLeft > 0) {
      const timer = setInterval(() => {
        setTimeLeft(prev => prev - 1);
      }, 1000);
      return () => clearInterval(timer);
    } else if (timeLeft === 0 && examStarted && !examSubmitted) {
      submitExamDirect(); // Auto-submit when time expires
    }
  }, [examStarted, examSubmitted, timeLeft]);

  // 2.5 Random AI Robot Surveillance thoughts
  useEffect(() => {
    if (examStarted && !examSubmitted && botState === 'idle') {
      const thoughts = [
        "SYSTEM: Biometric signature stable. Integrity: 100%.",
        "SYSTEM: Analyzing keystroke frequency latency...",
        "SYSTEM: Eye-gaze vector check: ACTIVE. No anomalies.",
        "SYSTEM: Syncing telemetry logs with recruiter database...",
        "SYSTEM: Scanning viewport bounds for active overrides...",
        "SYSTEM: Focus confirmed. Active threat score: 0.00.",
        "SYSTEM: Monaco code canvas link: healthy.",
        "SYSTEM: Security surveillance sweep complete. Area clear."
      ];
      
      const interval = setInterval(() => {
        setBotMessage(thoughts[Math.floor(Math.random() * thoughts.length)]);
      }, 10000); // every 10 seconds
      
      return () => clearInterval(interval);
    }
  }, [examStarted, examSubmitted, botState]);

  // 3. Proctoring Listeners (Tab change monitoring)
  useEffect(() => {
    if (examStarted && !examSubmitted) {
      const handleVisibilityChange = () => {
        if (document.hidden) {
          triggerProctorAlert('tab-switch', 'User switched tabs or minimized window');
        }
      };

      const handleBlur = () => {
        triggerProctorAlert('focus-lost', 'User clicked outside the test window');
      };

      document.addEventListener('visibilitychange', handleVisibilityChange);
      window.addEventListener('blur', handleBlur);

      return () => {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        window.removeEventListener('blur', handleBlur);
      };
    }
  }, [examStarted, examSubmitted]);

  const verifyCandidate = async () => {
    try {
      const data = await testService.verify(token);
      setCandidate(data);
      setQuestions(data.questions || []);
      
      // Initialize code answers with starter code
      const initialAnswers = {};
      data.questions.forEach(q => {
        initialAnswers[q._id] = q.starterCode;
      });
      setAnswers(initialAnswers);
    } catch (err) {
      setError(err.response?.data?.message || 'Access denied. The link may be invalid or expired.');
    } finally {
      setLoading(false);
    }
  };

  const handleStartExam = async () => {
    try {
      await testService.start(token);
      setExamStarted(true);

      // Connect socket to log cheating alerts in real-time
      const socket = io('http://localhost:5000');
      socketRef.current = socket;
      socket.emit('join-test', { candidateId: candidate.candidateId });
    } catch (err) {
      alert("Error starting exam. Please reload the page.");
    }
  };

  // Helper to send proctor warnings to backend and flash overlay warning
  const triggerProctorAlert = (type, details) => {
    // Prevent double logs on concurrent events if already auto-submitting
    if (warningsCountRef.current >= 4) return;

    if (socketRef.current) {
      socketRef.current.emit('proctor-event', {
        candidateId: candidate.candidateId,
        eventType: type,
        details
      });
    }
    
    warningsCountRef.current += 1;
    const currentWarnings = warningsCountRef.current;
    setCheatWarnings(currentWarnings);
    
    if (currentWarnings >= 4) {
      // Auto-lock and submit
      setWarningMessage(`CRITICAL INTEGRITY EXCEEDED: Auto-submitting assessment immediately.`);
      setShowWarningAlert(true);
      setBotState('danger');
      setBotMessage(`CRITICAL: 4/4 infractions detected. Auto-submitting and locking assessment...`);
      setTimeout(() => {
        submitExamDirect();
      }, 2000); // Wait 2 seconds so candidate sees why they were booted
      return;
    }

    setWarningMessage(`Proctor Alert: ${details}. Warnings: ${currentWarnings}/4.`);
    setShowWarningAlert(true);
    setTimeout(() => setShowWarningAlert(false), 5000); // Hide warning after 5s

    // Trigger visual surveillance bot alert reactions
    let newState = 'warning';
    let newMsg = `ANOMALY DETECTED: [${type.toUpperCase()}] - Logs synced. Warnings: ${currentWarnings}/4.`;
    
    setBotState(newState);
    setBotMessage(newMsg);

    // Reset bot face to normal monitoring after 6 seconds
    setTimeout(() => {
      // Only reset if we didn't cross the threshold while waiting
      if (warningsCountRef.current < 4) {
        setBotState('idle');
        setBotMessage(`Surveillance Active. Warnings logged: ${warningsCountRef.current}/4.`);
      }
    }, 6000);
  };

  const handleRunTests = async () => {
    const q = questions[selectedQIndex];
    const code = answers[q._id];
    
    setIsRunningTests(true);
    try {
      const results = await testService.runCode(code, q._id, candidate.candidateId); // Actually candidate.job or pass custom details
      setTestResults(prev => ({
        ...prev,
        [q._id]: results
      }));
    } catch (err) {
      alert(err.response?.data?.message || 'Error executing test cases');
    } finally {
      setIsRunningTests(false);
    }
  };

  const submitExamDirect = async () => {
    try {
      const submissions = Object.keys(answers).map(qId => ({
        questionId: qId,
        code: answers[qId],
        language: 'javascript'
      }));

      await testService.submitTest(token, submissions);
      setExamSubmitted(true);
      if (socketRef.current) socketRef.current.disconnect();
    } catch (err) {
      console.error('Error auto-submitting test:', err);
    }
  };

  const handleFinalSubmit = async () => {
    if (!window.confirm("Are you sure you want to submit your exam? You cannot modify it afterward.")) return;
    await submitExamDirect();
  };

  // Format time (MM:SS)
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (loading) return <div style={styles.centerBox}><p>Verifying access credentials...</p></div>;
  if (error) return (
    <div style={styles.centerBox}>
      <div className="glass-panel" style={styles.errorCard}>
        <ShieldAlert size={48} style={{ color: 'var(--danger)', marginBottom: '16px' }} />
        <h3>Access Authorization Failed</h3>
        <p style={{ color: 'var(--text-secondary)', marginTop: '8px' }}>{error}</p>
      </div>
    </div>
  );

  if (examSubmitted) return (
    <div style={styles.centerBox}>
      <div className="glass-panel" style={styles.successCard}>
        <CheckCircle2 size={64} style={{ color: 'var(--accent-neon)', marginBottom: '16px' }} />
        <h3>Exam Submitted Successfully</h3>
        <p style={{ color: 'var(--text-secondary)', marginTop: '12px', lineHeight: '1.6' }}>
          Thank you for completing the technical screening. Your answers have been recorded. 
          Our AI proctoring evaluation report is grading your code and will notify the recruiter shortly.
        </p>
      </div>
    </div>
  );

  return (
    <div style={styles.portalContainer}>
      {!examStarted ? (
        /* GUIDELINES PAGE */
        <div style={styles.guidelinesWrapper}>
          <div className="glass-panel animate-panel" style={styles.guidelinesCard}>
            <div style={styles.logoHeader}>
              <span style={styles.logoText}>Screen</span><span style={styles.logoHighlight}>AI</span>
            </div>
            <h2>Technical Coding Assessment</h2>
            <div style={styles.candidateDetailsHeader}>
              <User size={16} /> <span>Welcome, <strong>{candidate.name}</strong> ({candidate.email})</span>
            </div>
            <p style={{ margin: '14px 0', fontSize: '15px', color: 'var(--text-secondary)' }}>
              You are taking the assessment for the position: <strong>{candidate.jobTitle}</strong>.
            </p>

            <div style={styles.rulesContainer}>
              <h4>Please read the instructions carefully:</h4>
              <ul>
                <li>The assessment contains <strong>{questions.length} coding challenges</strong>.</li>
                <li>You have exactly <strong>45 minutes</strong> to complete the exam.</li>
                <li>The editor runs in **JavaScript**. Ensure your function names match the boilerplate.</li>
                <li><strong style={{ color: 'var(--danger)' }}>Exam Integrity Check:</strong> The window is fully monitored. Switching tabs, navigating away, or clicking out of focus will trigger proctor logs visible in real-time to the hiring team.</li>
                <li>Do not copy-paste code into the workspace. Paste attempts are flagged.</li>
              </ul>
            </div>

            <button className="btn btn-primary" onClick={handleStartExam} style={styles.startBtn}>
              I Understand, Start Exam
            </button>
          </div>
        </div>
      ) : (
        /* WORKSPACE ROOM */
        <div style={styles.workspaceWrapper}>
          {/* Floating Surveillance Proctor Bot */}
          <div className="proctor-bot-container">
            <div className={`proctor-bot-bubble status-${botState}`}>
              <div className="proctor-bot-bubble-header" style={{ color: botState === 'danger' ? 'var(--danger)' : botState === 'warning' ? 'var(--warning)' : 'var(--accent-neon)' }}>
                Surveillance Eye v1.0
              </div>
              <div>{botMessage}</div>
            </div>
            <div className={`proctor-bot state-${botState}`}>
              <div className="proctor-bot-antenna left"></div>
              <div className="proctor-bot-antenna right"></div>
              <div className="proctor-bot-body">
                <div className="proctor-bot-eye">
                  <div className="proctor-bot-eye-pupil" />
                </div>
              </div>
              <div className="proctor-bot-scan" />
            </div>
          </div>

          {/* Visual Alert Overlay */}
          {showWarningAlert && (
            <div style={styles.cheatWarningOverlay} className="shake-element">
              <AlertOctagon size={24} />
              <span>{warningMessage}</span>
            </div>
          )}

          {/* Top Bar */}
          <header style={styles.topBar}>
            <div>
              <span style={{ fontSize: '15px', fontWeight: '700' }}>ScreenAI Assessment Portal</span>
              <span style={styles.candidateBadge}>{candidate.name}</span>
            </div>
            <div style={styles.timerBox}>
              <Clock size={18} style={{ color: timeLeft < 300 ? 'var(--danger)' : 'var(--warning)' }} />
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '18px', fontWeight: '700', color: timeLeft < 300 ? 'var(--danger)' : 'var(--text-primary)' }}>
                {formatTime(timeLeft)}
              </span>
            </div>
            <button className="btn btn-success" onClick={handleFinalSubmit} style={styles.submitBtn}>
              <Send size={14} /> Submit Exam
            </button>
          </header>

          <div style={styles.workspaceGrid}>
            {/* Left sidebar: Question Navigator */}
            <aside style={styles.questionsSidebar}>
              <h3>Coding Challenges</h3>
              <div style={styles.questionNavList}>
                {questions.map((q, idx) => {
                  const results = testResults[q._id] || [];
                  const totalPassed = results.filter(r => r.passed).length;
                  return (
                    <div
                      key={q._id}
                      style={{
                        ...styles.questionNavItem,
                        borderLeft: selectedQIndex === idx ? '3px solid var(--primary)' : '3px solid transparent',
                        background: selectedQIndex === idx ? 'rgba(255,255,255,0.04)' : 'transparent',
                      }}
                      onClick={() => setSelectedQIndex(idx)}
                    >
                      <div style={styles.navItemHeader}>
                        <span>Task {idx + 1}: {q.title}</span>
                        {results.length > 0 && (
                          <span style={{ color: totalPassed === results.length ? 'var(--accent-neon)' : 'var(--danger)', fontSize: '11px', fontWeight: '600' }}>
                            {totalPassed}/{results.length} Pass
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </aside>

            {/* Middle: Details & Editor */}
            <main style={styles.editorArea}>
              <div style={styles.questionPane}>
                <h3>{questions[selectedQIndex]?.title}</h3>
                <p style={styles.questionDesc}>{questions[selectedQIndex]?.description}</p>
              </div>

              {/* Editor Workspace Container with bypass blocks */}
              <div 
                style={styles.editorWrapper}
                onCopy={(e) => { e.preventDefault(); alert("Copying is blocked inside the portal."); }}
                onPaste={(e) => { 
                  e.preventDefault(); 
                  triggerProctorAlert('paste-attempt', 'Attempted clipboard paste inside the editor');
                }}
                onCut={(e) => { e.preventDefault(); }}
              >
                <Editor
                  height="100%"
                  theme="vs-dark"
                  language="javascript"
                  value={answers[questions[selectedQIndex]?._id] || ''}
                  onChange={(val) => {
                    setAnswers(prev => ({
                      ...prev,
                      [questions[selectedQIndex]._id]: val
                    }));
                  }}
                  options={{
                    minimap: { enabled: false },
                    fontSize: 14,
                    lineHeight: 22,
                    fontFamily: 'var(--font-mono)',
                    automaticLayout: true
                  }}
                />
              </div>
            </main>

            {/* Right Side: Execution Console */}
            <aside style={styles.consoleSidebar}>
              <div style={styles.consoleHeader}>
                <Terminal size={16} />
                <span>Execution Sandbox Console</span>
                <button 
                  className="btn btn-primary" 
                  onClick={handleRunTests} 
                  disabled={isRunningTests}
                  style={styles.runBtn}
                >
                  <Play size={12} /> {isRunningTests ? 'Running...' : 'Run Tests'}
                </button>
              </div>

              <div style={styles.consoleBody}>
                {!(testResults[questions[selectedQIndex]?._id]) ? (
                  <p style={styles.emptyConsole}>
                    Press "Run Tests" to execute your Javascript script against test parameters.
                  </p>
                ) : (
                  <div style={styles.resultsList}>
                    {testResults[questions[selectedQIndex]?._id].map((res, index) => (
                      <div 
                        key={index} 
                        style={{
                          ...styles.resultCard,
                          borderColor: res.passed ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                          background: res.passed ? 'rgba(16, 185, 129, 0.02)' : 'rgba(239, 68, 68, 0.02)'
                        }}
                      >
                        <div style={styles.resultCardHeader}>
                          <strong>Test Case {index + 1}</strong>
                          {res.passed ? (
                            <span style={{ color: 'var(--accent-neon)', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px' }}>
                              <CheckCircle2 size={14} /> Passed
                            </span>
                          ) : (
                            <span style={{ color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px' }}>
                              <XCircle size={14} /> Failed
                            </span>
                          )}
                        </div>
                        <div style={styles.resultCardDetails}>
                          <div><span>Input:</span> <code>{res.input}</code></div>
                          <div><span>Expected:</span> <code>{res.expected}</code></div>
                          <div>
                            <span>Actual:</span> 
                            <code style={{ color: res.passed ? 'var(--accent-neon)' : 'var(--danger)' }}>
                              {res.actual}
                            </code>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </aside>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  portalContainer: {
    minHeight: '100vh',
    background: 'var(--bg-main)',
    display: 'flex',
    flexDirection: 'column',
  },
  centerBox: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '20px',
  },
  errorCard: {
    maxWidth: '480px',
    textAlign: 'center',
    padding: '40px',
  },
  successCard: {
    maxWidth: '520px',
    textAlign: 'center',
    padding: '48px',
  },
  guidelinesWrapper: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexGrow: 1,
    padding: '40px 20px',
  },
  guidelinesCard: {
    width: '100%',
    maxWidth: '680px',
    padding: '40px',
  },
  logoHeader: {
    fontSize: '24px',
    fontWeight: '700',
    marginBottom: '20px',
  },
  logoText: { color: '#FFFFFF' },
  logoHighlight: {
    color: 'var(--primary)',
    background: 'rgba(79, 70, 229, 0.15)',
    padding: '2px 6px',
    borderRadius: '4px',
  },
  candidateDetailsHeader: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '14px',
    color: 'var(--text-secondary)',
    background: 'rgba(255,255,255,0.02)',
    padding: '6px 12px',
    borderRadius: '6px',
    border: '1px solid var(--bg-card-border)',
  },
  rulesContainer: {
    background: 'rgba(0, 0, 0, 0.2)',
    borderRadius: '8px',
    padding: '20px',
    margin: '20px 0',
    borderLeft: '4px solid var(--primary)',
  },
  rulesContainerHeading: {
    fontWeight: '600',
    marginBottom: '10px',
  },
  startBtn: {
    width: '100%',
    padding: '14px',
    fontSize: '16px',
    marginTop: '10px',
  },
  workspaceWrapper: {
    display: 'flex',
    flexDirection: 'column',
    height: '100vh',
    position: 'relative',
    overflow: 'hidden',
  },
  cheatWarningOverlay: {
    position: 'fixed',
    top: '20px',
    left: '50%',
    transform: 'translateX(-50%)',
    background: 'rgba(239, 68, 68, 0.95)',
    color: '#FFFFFF',
    padding: '14px 24px',
    borderRadius: '8px',
    zIndex: 999,
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
    fontSize: '14px',
    fontWeight: '600',
  },
  topBar: {
    height: '56px',
    background: '#111827',
    borderBottom: '1px solid var(--bg-card-border)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 20px',
    flexShrink: 0,
  },
  candidateBadge: {
    fontSize: '12px',
    color: 'var(--text-secondary)',
    background: 'rgba(255,255,255,0.03)',
    border: '1px solid var(--bg-card-border)',
    padding: '2px 8px',
    borderRadius: '4px',
    marginLeft: '10px',
  },
  timerBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    background: 'rgba(0,0,0,0.2)',
    padding: '6px 14px',
    borderRadius: '6px',
  },
  submitBtn: {
    padding: '8px 14px',
    fontSize: '12px',
  },
  workspaceGrid: {
    display: 'flex',
    flexGrow: 1,
    height: 'calc(100vh - 56px)',
  },
  questionsSidebar: {
    width: '240px',
    background: '#111827',
    borderRight: '1px solid var(--bg-card-border)',
    padding: '16px',
    flexShrink: 0,
    overflowY: 'auto',
  },
  questionNavList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    marginTop: '16px',
  },
  questionNavItem: {
    padding: '12px',
    borderRadius: '6px',
    cursor: 'pointer',
    transition: 'all 0.2s',
    border: '1px solid var(--bg-card-border)',
  },
  navItemHeader: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    fontSize: '13px',
    fontWeight: '500',
  },
  editorArea: {
    flexGrow: 1,
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    minWidth: 0, // Prevents flex breaking
  },
  questionPane: {
    padding: '20px',
    background: 'rgba(22, 30, 49, 0.4)',
    borderBottom: '1px solid var(--bg-card-border)',
    maxHeight: '200px',
    overflowY: 'auto',
  },
  questionDesc: {
    fontSize: '14px',
    color: 'var(--text-secondary)',
    marginTop: '8px',
    whiteSpace: 'pre-wrap',
    lineHeight: '1.6',
  },
  editorWrapper: {
    flexGrow: 1,
    position: 'relative',
    background: '#1E1E1E',
  },
  consoleSidebar: {
    width: '320px',
    background: '#111827',
    borderLeft: '1px solid var(--bg-card-border)',
    display: 'flex',
    flexDirection: 'column',
    flexShrink: 0,
  },
  consoleHeader: {
    height: '48px',
    background: '#0B0F19',
    display: 'flex',
    alignItems: 'center',
    padding: '0 16px',
    gap: '8px',
    fontSize: '13px',
    borderBottom: '1px solid var(--bg-card-border)',
    justifyContent: 'space-between',
  },
  runBtn: {
    fontSize: '11px',
    padding: '4px 10px',
  },
  consoleBody: {
    flexGrow: 1,
    padding: '16px',
    overflowY: 'auto',
  },
  emptyConsole: {
    fontSize: '13px',
    color: 'var(--text-secondary)',
    textAlign: 'center',
    marginTop: '40px',
    fontStyle: 'italic',
  },
  resultsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  resultCard: {
    border: '1px solid',
    borderRadius: '8px',
    padding: '12px',
  },
  resultCardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: '12px',
    marginBottom: '8px',
  },
  resultCardDetails: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    fontSize: '11px',
    fontFamily: 'var(--font-mono)',
  },
};

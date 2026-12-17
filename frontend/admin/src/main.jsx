import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/theme.css';

function App() {
  const [loggedIn, setLoggedIn] = useState(false);
  if (!loggedIn) return <main className="login-shell"><section className="login-card"><div className="brand">EXAM<span>GURU</span></div><p>Offline Examination Management Platform</p><input placeholder="Username"/><input type="password" placeholder="Password"/><button onClick={() => setLoggedIn(true)}>SIGN IN</button><small>Server status: Ready</small></section></main>;
  return <div className="app-shell"><aside><div className="brand small">EXAM<span>GURU</span></div>{['Dashboard','Candidates','Institutions','Programmes','Subjects','Question Bank','Examinations','CA-OSCE','Results','Reports','Audit Logs','Settings'].map(x => <button key={x}>{x}</button>)}</aside><main className="content"><header><h1>Dashboard</h1><span>ExamGuru 0.1.0</span></header><section className="cards">{[['Candidates','0'],['Institutions','0'],['Programmes','0'],['Subjects','0']].map(([a,b]) => <article key={a}><span>{a}</span><strong>{b}</strong></article>)}</section><section className="panel"><h2>Recent activity</h2><p>No activity found.</p></section></main></div>;
}
createRoot(document.getElementById('root')).render(<App/>);

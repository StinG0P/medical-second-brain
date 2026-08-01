"use client";

import { useState, useEffect } from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Calendar, Activity, AlertCircle, FileText, Pill, Stethoscope, ChevronRight, Bot, Send, X, Moon, Sun, UserRound, UploadCloud } from 'lucide-react';
import { format } from 'date-fns';
import { useTheme } from 'next-themes';
import ReactMarkdown from 'react-markdown';

export default function Home() {
  const [status, setStatus] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [latestExtraction, setLatestExtraction] = useState<any | null>(null);
  const [uploading, setUploading] = useState(false);
  const [timelineData, setTimelineData] = useState<any[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [dynamicTrends, setDynamicTrends] = useState<any[]>([]);
  const [riskCheckResult, setRiskCheckResult] = useState<any | null>(null);
  const [chatQuery, setChatQuery] = useState("");
  const [chatResponse, setChatResponse] = useState<string | null>(null);
  const [chatLoading, setChatLoading] = useState(false);
  const [opdSummary, setOpdSummary] = useState<string | null>(null);
  const [isSummaryModalOpen, setIsSummaryModalOpen] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<string | null>(null);
  const [patientsList, setPatientsList] = useState<string[]>([]);

  useEffect(() => {
    setMounted(true);
    fetch("http://localhost:8000/patients")
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) setPatientsList(data);
      })
      .catch(console.error);
  }, []);

  const checkConnection = async () => {
    try {
      const res = await fetch("http://localhost:8000/");
      const data = await res.json();
      setStatus(data.message);
    } catch (error) {
      console.error("Connection failed:", error);
      setStatus("Connection failed");
    }
  };

  const fetchTimeline = async (patient: string) => {
    if (!patient) return;
    try {
      const res = await fetch(`http://localhost:8000/timeline?patient_name=${encodeURIComponent(patient)}`);
      if (res.ok) {
        const data = await res.json();
        const events = Array.isArray(data) ? data : data.events || [];
        setTimelineData(events);
        
        if (events.length > 0) {
          // Find the most recent event with vitals
          const eventWithVitals = [...events].reverse().find(e => e.analysis?.vitals && e.analysis.vitals.length > 0);
          if (eventWithVitals) {
            setLatestExtraction(eventWithVitals);
          } else {
             setLatestExtraction(events[events.length - 1]);
          }
        }
      }
    } catch (error) {
      console.error("Failed to fetch timeline:", error);
    }
  };

  useEffect(() => {
    checkConnection();
  }, []);

  useEffect(() => {
    if (!selectedPatient) {
      setTimelineData([]);
      setDynamicTrends([]);
      setLatestExtraction(null);
      setRiskCheckResult(null);
      return;
    }
    setTimelineData([]);
    setDynamicTrends([]);
    setLatestExtraction(null);
    setExpandedId(null);
    setRiskCheckResult(null);
    fetchTimeline(selectedPatient);
  }, [selectedPatient]);


  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
      setUploadStatus(null);
      setPreviewText(null);
    }
  };

  const uploadFile = async () => {
    if (!selectedFile) return;

    setUploading(true);
    setUploadStatus("Extracting Medical Entities...");
    const formData = new FormData();
    formData.append("file", selectedFile);
    formData.append("patient_name", selectedPatient ?? '');

    try {
      const res = await fetch("http://localhost:8000/analyze", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) throw new Error("Upload failed");

      const data = await res.json();

      if (data.status === "completed") {
        setUploadStatus("Analysis Complete");
        if (data.preview) setPreviewText(data.preview);
        setLatestExtraction(data);
        setExpandedId(null);
        setSelectedFile(null);

        const extractedName: string = data.analysis?.name || selectedPatient || '';
        if (extractedName) {
          setPatientsList(prev => prev.includes(extractedName) ? prev : [...prev, extractedName]);
          setSelectedPatient(extractedName);
          fetchTimeline(extractedName);
        }
      } else if (data.status === "failed") {
        setUploadStatus("Processing Failed: " + data.error);
      }
    } catch (error: any) {
      console.error("Upload error:", error);
      setUploadStatus("Upload Failed: " + error.message);
    } finally {
      setUploading(false);
    }
  };


  const runRiskCheck = async () => {
    try {
      const url = selectedPatient 
        ? `http://localhost:8000/risk-check?patient_name=${encodeURIComponent(selectedPatient)}` 
        : `http://localhost:8000/risk-check`;
      const res = await fetch(url, { method: "POST" });
      const data = await res.json();
      setRiskCheckResult(data);
    } catch (error) {
      console.error("Risk check failed:", error);
    }
  };

  const generateSummary = async () => {
    setSummaryLoading(true);
    try {
      const url = selectedPatient 
        ? `http://localhost:8000/summary?patient_name=${encodeURIComponent(selectedPatient)}` 
        : `http://localhost:8000/summary`;
      const res = await fetch(url);
      const data = await res.json();
      setOpdSummary(data.summary || data.error);
      setIsSummaryModalOpen(true);
    } catch (error) {
      console.error("Summary generation failed:", error);
      setOpdSummary("Failed to generate summary.");
      setIsSummaryModalOpen(true);
    } finally {
      setSummaryLoading(false);
    }
  };

  const submitChat = async () => {
    if (!chatQuery.trim()) return;
    setChatLoading(true);
    setChatResponse(null);
    try {
      const res = await fetch("http://localhost:8000/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: chatQuery }),
      });
      const data = await res.json();
      if (data.answer) setChatResponse(data.answer);
      else setChatResponse("Error: " + (data.error || "Unknown error"));
    } catch (error: any) {
      setChatResponse("Error: " + error.message);
    } finally {
      setChatLoading(false);
    }
  };


  const calculateCrucialTrends = (data: any[]) => {
    if (!data || data.length === 0) {
      setDynamicTrends([]);
      return;
    }

    const metricsMap = new Map<string, any[]>();

    data.forEach(item => {
      const rawDate = item.report_date || item.analysis?.date;
      const isDateValid = rawDate && rawDate !== "Unknown" && rawDate !== "Unknown Date";
      if (!isDateValid || !item.analysis?.vitals?.length) return;

      let dateStr: string;
      try {
        const d = new Date(rawDate);
        dateStr = isNaN(d.getTime()) ? rawDate.split(' ')[0] : format(d, 'MMM dd');
      } catch {
        dateStr = rawDate;
      }

      item.analysis.vitals.forEach((vital: any) => {
        if (!vital.value) return;
        const numValue = parseFloat(vital.value.toString().replace(/[^0-9.]/g, ''));
        if (isNaN(numValue)) return;
        if (!metricsMap.has(vital.name)) metricsMap.set(vital.name, []);
        metricsMap.get(vital.name)!.push({ date: dateStr, value: numValue, unit: vital.unit });
      });
    });

    const trends: { name: string; data: any[]; unit: string }[] = [];
    metricsMap.forEach((points, metricName) => {
      if (points.length >= 2) trends.push({ name: metricName, data: points, unit: points[0].unit });
    });

    setDynamicTrends(trends);
  };

  useEffect(() => {
    calculateCrucialTrends(timelineData);
  }, [timelineData]);

  return (
    <main className="flex h-screen bg-slate-100 dark:bg-[#0a0f1c] text-slate-900 dark:text-slate-100 font-sans overflow-hidden transition-colors duration-300">
      
      {/* Sidebar */}
      <aside className="w-72 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl border-r border-slate-200 dark:border-slate-800/50 flex flex-col shrink-0 z-10 shadow-lg">
        <div className="p-6 border-b border-slate-200 dark:border-slate-800/50">
          <h2 className="font-extrabold text-2xl bg-gradient-to-r from-blue-600 to-teal-400 bg-clip-text text-transparent flex items-center gap-2">
            <Activity className="text-teal-500" strokeWidth={3} />
            MediBrain
          </h2>
        </div>
        <div className="p-4 flex-1 overflow-y-auto custom-scrollbar">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4 px-2">Registered Patients</h3>
          <ul className="space-y-2">
            {patientsList.map((patient) => {
              const isActive = patient === selectedPatient;
              return (
                <li key={patient}>
                  <button
                    onClick={() => setSelectedPatient(patient)}
                    className={`w-full text-left px-4 py-3 rounded-xl flex items-center gap-3 transition-all duration-300 ${isActive
                        ? 'bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-md shadow-blue-500/20 transform scale-[1.02]'
                        : 'hover:bg-white dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 hover:shadow-sm'
                      }`}
                  >
                    <UserRound size={18} className={isActive ? 'text-white' : 'text-slate-400'} />
                    <span className="font-medium truncate">{patient}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="p-6 border-t border-slate-200 dark:border-slate-800/50 text-xs text-slate-400 font-medium tracking-wide">
          &copy; 2026 Medical Intelligence
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col bg-transparent overflow-y-auto custom-scrollbar relative">
        {/* Subtle background glow */}
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-blue-500/10 blur-[120px] pointer-events-none" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-teal-500/10 blur-[120px] pointer-events-none" />

        <div className="max-w-7xl w-full mx-auto p-8 flex flex-col gap-8 relative z-10">

          {/* Header */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-slate-200/50 dark:border-slate-800/50 pb-8 gap-4">
            <div>
              <h1 className="text-4xl md:text-5xl font-black tracking-tight text-slate-900 dark:text-white mb-2">
                Medical Second Brain
              </h1>
              <div className="flex items-center gap-3">
                <span className="px-3 py-1 bg-slate-200/50 dark:bg-slate-800/80 backdrop-blur-md rounded-full text-sm font-semibold text-slate-700 dark:text-slate-300 border border-slate-300/50 dark:border-slate-700">
                  Patient: <span className="text-blue-600 dark:text-blue-400 ml-1">{selectedPatient || 'None Selected'}</span>
                </span>
                <span className={`px-3 py-1 rounded-full text-xs font-bold tracking-wide uppercase shadow-sm ${status?.includes("Active") ? "bg-green-100 text-green-700 dark:bg-emerald-900/40 dark:text-emerald-400 border border-green-200 dark:border-emerald-800" : "bg-red-100 text-red-700 border border-red-200"}`}>
                  {status || "Connecting..."}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={generateSummary}
                disabled={summaryLoading || !selectedPatient}
                className="flex items-center gap-2 bg-white/80 dark:bg-slate-800/80 hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold rounded-xl px-5 py-2.5 shadow-sm border border-slate-200 dark:border-slate-700 backdrop-blur-md transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {summaryLoading ? <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> : <Bot size={18} />}
                Generate Summary
              </button>
              <button
                onClick={runRiskCheck}
                disabled={!selectedPatient}
                className="flex items-center gap-2 bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 text-white font-semibold rounded-xl px-5 py-2.5 shadow-md shadow-rose-500/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed transform hover:-translate-y-0.5"
              >
                <Activity size={18} />
                Risk Check
              </button>
              {mounted && (
                <button
                  onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                  className="p-3 rounded-xl bg-white/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-all shadow-sm border border-slate-200 dark:border-slate-700 backdrop-blur-md"
                  aria-label="Toggle Dark Mode"
                >
                  {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
                </button>
              )}
            </div>
          </div>

          {/* Risk Alert */}
          {riskCheckResult && (
            <div className={`p-5 rounded-2xl flex items-start gap-4 animate-in fade-in slide-in-from-top-4 duration-500 shadow-lg backdrop-blur-xl border ${riskCheckResult.risk_level === 'High' ? 'bg-rose-50/90 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/50' : riskCheckResult.risk_level === 'Moderate' ? 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/50' : 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/50'}`}>
              <AlertCircle className={`shrink-0 mt-1 ${riskCheckResult.risk_level === 'High' ? 'text-rose-600' : riskCheckResult.risk_level === 'Moderate' ? 'text-amber-600' : 'text-emerald-600'}`} size={24} />
              <div>
                <h3 className={`font-bold text-lg ${riskCheckResult.risk_level === 'High' ? 'text-rose-900 dark:text-rose-100' : riskCheckResult.risk_level === 'Moderate' ? 'text-amber-900 dark:text-amber-100' : 'text-emerald-900 dark:text-emerald-100'}`}>
                  AI Risk Assessment: {riskCheckResult.risk_level} Risk
                </h3>
                <p className={`mt-2 leading-relaxed ${riskCheckResult.risk_level === 'High' ? 'text-rose-800 dark:text-rose-200/90' : riskCheckResult.risk_level === 'Moderate' ? 'text-amber-800 dark:text-amber-200/90' : 'text-emerald-800 dark:text-emerald-200/90'}`}>
                  {riskCheckResult.message}
                </p>
                <p className={`text-xs mt-3 font-medium uppercase tracking-wider ${riskCheckResult.risk_level === 'High' ? 'text-rose-500/80' : riskCheckResult.risk_level === 'Moderate' ? 'text-amber-500/80' : 'text-emerald-500/80'}`}>
                  Model: {riskCheckResult.model_version}
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
            {/* Left Column */}
            <div className="xl:col-span-1 flex flex-col gap-8">
              
              {/* Upload Card */}
              <div className="bg-white/70 dark:bg-slate-900/60 backdrop-blur-xl rounded-3xl shadow-sm border border-slate-200/60 dark:border-slate-800 p-7 hover:shadow-md transition-all duration-300">
                <h2 className="text-xl font-bold mb-5 flex items-center gap-3 text-slate-900 dark:text-white">
                  <UploadCloud size={24} className="text-blue-500" />
                  Process Report
                </h2>
                <div className="flex flex-col gap-5">
                  <div className="relative group">
                    <input
                      type="file"
                      onChange={handleFileChange}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                    />
                    <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 group-hover:border-blue-500 dark:group-hover:border-blue-500 transition-colors rounded-2xl p-6 flex flex-col items-center justify-center text-center bg-slate-50/50 dark:bg-slate-950/30">
                      <FileText className="text-slate-400 mb-2" size={32} />
                      <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                        {selectedFile ? selectedFile.name : "Drag & drop or click to upload"}
                      </span>
                      {!selectedFile && <span className="text-xs text-slate-500 mt-1">PDF, JPG, PNG supported</span>}
                    </div>
                  </div>
                  <button
                    onClick={uploadFile}
                    disabled={!selectedFile || uploading}
                    className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold rounded-xl px-5 py-3.5 shadow-md shadow-blue-500/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed transform hover:-translate-y-0.5"
                  >
                    {uploading && (
                      <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                    )}
                    {uploading ? "Extracting Data..." : "Analyze Document"}
                  </button>
                  {uploadStatus && (
                    <p className={`text-sm font-medium text-center animate-in fade-in ${uploadStatus.includes("Failed") ? "text-red-500" : "text-emerald-500"}`}>
                      {uploadStatus}
                    </p>
                  )}
                </div>
              </div>

              {/* Vitals Card */}
              {latestExtraction && (() => {
                const displayVitals = latestExtraction?.analysis?.events?.[0]?.vitals
                  || latestExtraction?.analysis?.vitals
                  || latestExtraction?.events?.[0]?.vitals
                  || latestExtraction?.vitals
                  || [];
                return (
                  <div className="bg-white/70 dark:bg-slate-900/60 backdrop-blur-xl rounded-3xl shadow-sm border border-slate-200/60 dark:border-slate-800 p-7 hover:shadow-md transition-all duration-300 animate-in slide-in-from-bottom-4 fade-in">
                    <h3 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest mb-5 flex items-center gap-2">
                      <Stethoscope size={16} />
                      Recent Vitals
                    </h3>
                    <div className="space-y-4">
                      {displayVitals.length > 0 ? displayVitals.map((vital: any, i: number) => (
                        <div key={i} className="flex justify-between items-center p-4 bg-slate-50 dark:bg-slate-950/50 rounded-2xl border border-slate-100 dark:border-slate-800/80">
                          <span className="text-slate-700 dark:text-slate-200 font-semibold">{vital.name}</span>
                          <div className="text-right flex flex-col items-end">
                            <div className="text-slate-900 dark:text-white font-black text-lg leading-none">{vital.value} <span className="text-xs text-slate-500 font-medium ml-0.5">{vital.unit}</span></div>
                            <div className={`text-[10px] uppercase font-bold tracking-widest mt-1 px-2 py-0.5 rounded-full ${vital.status === 'High' ? 'bg-rose-100 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400' : vital.status === 'Low' ? 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400' : 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400'}`}>
                              {vital.status}
                            </div>
                          </div>
                        </div>
                      )) : <p className="text-sm text-slate-500 text-center py-4">No vitals found in recent reports.</p>}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Right Column */}
            <div className="xl:col-span-2 flex flex-col gap-8">
              {selectedPatient ? (
                <>
                  {/* Trends Chart */}
                  {dynamicTrends.length > 0 && (
                    <div className="bg-white/70 dark:bg-slate-900/60 backdrop-blur-xl rounded-3xl shadow-sm border border-slate-200/60 dark:border-slate-800 p-8 hover:shadow-md transition-all duration-300 animate-in slide-in-from-bottom-6 fade-in">
                      <h2 className="text-xl font-bold mb-8 flex items-center gap-3 text-slate-900 dark:text-white">
                        <Activity size={24} className="text-indigo-500" />
                        Crucial Health Trends
                      </h2>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        {dynamicTrends.map((trend, i) => (
                          <div key={i} className="flex flex-col bg-slate-50 dark:bg-slate-950/30 p-5 rounded-2xl border border-slate-100 dark:border-slate-800">
                            <h3 className="text-sm font-bold mb-4 text-slate-700 dark:text-slate-300 flex items-center justify-between">
                              {trend.name}
                              <span className="text-xs font-medium text-slate-400 bg-slate-200 dark:bg-slate-800 px-2 py-1 rounded-md">{trend.unit}</span>
                            </h3>
                            <div className="h-[180px] w-full">
                              <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={trend.data}>
                                  <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#334155' : '#e2e8f0'} vertical={false} />
                                  <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11, fontWeight: 600 }} dy={10} />
                                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11, fontWeight: 600 }} width={40} />
                                  <Tooltip
                                    contentStyle={{ borderRadius: '12px', border: '1px solid rgba(255,255,255,0.1)', background: theme === 'dark' ? 'rgba(15,23,42,0.9)' : 'rgba(255,255,255,0.9)', backdropFilter: 'blur(8px)', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)', color: theme === 'dark' ? '#fff' : '#000', fontWeight: 600 }}
                                    cursor={{ stroke: '#6366f1', strokeWidth: 1, strokeDasharray: '4 4' }}
                                  />
                                  <Line
                                    type="monotone"
                                    dataKey="value"
                                    stroke="#6366f1"
                                    strokeWidth={4}
                                    dot={{ fill: '#0f172a', strokeWidth: 2, r: 4, stroke: '#6366f1' }}
                                    activeDot={{ r: 7, fill: '#6366f1', stroke: '#fff', strokeWidth: 2 }}
                                    animationDuration={1500}
                                  />
                                </LineChart>
                              </ResponsiveContainer>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Timeline */}
                  <div className="bg-white/70 dark:bg-slate-900/60 backdrop-blur-xl rounded-3xl shadow-sm border border-slate-200/60 dark:border-slate-800 p-8 hover:shadow-md transition-all duration-300 min-h-[400px] animate-in slide-in-from-bottom-8 fade-in delay-100">
                    <h2 className="text-xl font-bold mb-8 flex items-center gap-3 text-slate-900 dark:text-white">
                      <Calendar size={24} className="text-teal-500" />
                      Medical History
                    </h2>
                    {timelineData.length > 0 ? (
                      <div className="relative pl-8 space-y-8 before:absolute before:inset-0 before:ml-3.5 before:h-full before:w-0.5 before:-translate-x-1/2 before:bg-gradient-to-b before:from-teal-500/50 before:via-blue-500/50 before:to-transparent">
                        {timelineData.map((item) => {
                          const date = item.analysis?.date || item.report_date;
                          const summary = item.analysis?.clinical_summary;
                          const conditions: string[] = item.analysis?.conditions || [];
                          return (
                            <div key={item.id} className="relative group">
                              <div className="absolute left-0 -ml-[33px] flex h-6 w-6 items-center justify-center rounded-full border-4 border-white dark:border-[#0a0f1c] bg-teal-500 shadow-md group-hover:scale-125 group-hover:bg-blue-500 transition-all duration-300"></div>
                              <div
                                className="flex flex-col gap-3 p-5 bg-white dark:bg-slate-950/50 rounded-2xl border border-slate-100 dark:border-slate-800/80 hover:border-teal-300 dark:hover:border-teal-700 shadow-sm hover:shadow-md transition-all cursor-pointer transform hover:-translate-y-1"
                                onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}
                              >
                                <div className="flex justify-between items-start">
                                  <div>
                                    <span className="text-xs font-black text-teal-600 dark:text-teal-400 uppercase tracking-widest">{date}</span>
                                    <h3 className="font-bold text-lg text-slate-900 dark:text-white mt-1">Clinical Report</h3>
                                  </div>
                                  <div className={`p-2 rounded-full bg-slate-50 dark:bg-slate-900 transition-transform duration-300 ${expandedId === item.id ? 'rotate-90 bg-teal-50 dark:bg-teal-900/30' : ''}`}>
                                    <ChevronRight size={18} className="text-slate-400" />
                                  </div>
                                </div>
                                {conditions.length > 0 && (
                                  <div className="flex flex-wrap gap-2 mt-2">
                                    {conditions.map((c, i) => (
                                      <span key={i} className="px-3 py-1 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-full text-xs font-bold border border-rose-200 dark:border-rose-900/50">{c}</span>
                                    ))}
                                  </div>
                                )}
                                {expandedId === item.id && summary && (
                                  <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 animate-in slide-in-from-top-4 fade-in duration-300">
                                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-medium">{summary}</p>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="p-10 text-center text-slate-500 bg-slate-50 dark:bg-slate-950/30 rounded-3xl border border-slate-200 dark:border-slate-800">
                        <FileText size={48} className="mx-auto mb-4 opacity-20" />
                        <p className="font-medium text-lg">No medical history found</p>
                        <p className="text-sm mt-1">Upload a report to build the timeline.</p>
                      </div>
                    )}
                  </div>

                  {/* Chat Assistant */}
                  <div className="bg-white/70 dark:bg-slate-900/60 backdrop-blur-xl rounded-3xl shadow-sm border border-slate-200/60 dark:border-slate-800 p-8 hover:shadow-md transition-all duration-300 animate-in slide-in-from-bottom-10 fade-in delay-200">
                    <h2 className="text-xl font-bold mb-6 flex items-center gap-3 text-slate-900 dark:text-white">
                      <Bot size={24} className="text-blue-500" />
                      AI Assistant
                    </h2>
                    <div className="flex gap-3 mb-6 relative">
                      <input
                        type="text"
                        value={chatQuery}
                        onChange={(e) => setChatQuery(e.target.value)}
                        placeholder="Ask about this patient's history..."
                        className="flex-1 px-5 py-4 border border-slate-200 dark:border-slate-700 rounded-2xl bg-white dark:bg-slate-950/50 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/50 dark:text-white shadow-inner transition-all"
                        onKeyDown={(e) => e.key === 'Enter' && submitChat()}
                      />
                      <button
                        onClick={submitChat}
                        disabled={chatLoading || !chatQuery.trim()}
                        className="bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-2xl px-6 shadow-md shadow-blue-500/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center transform hover:scale-105"
                      >
                        {chatLoading ? <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> : <Send size={20} />}
                      </button>
                    </div>
                    {chatResponse && (
                      <div className="p-6 bg-gradient-to-br from-indigo-50 to-blue-50 dark:from-indigo-950/40 dark:to-blue-900/20 text-slate-800 dark:text-slate-200 rounded-2xl text-sm leading-relaxed border border-indigo-100 dark:border-indigo-800/50 animate-in fade-in zoom-in-95 duration-300 shadow-inner prose prose-sm dark:prose-invert max-w-none">
                        <ReactMarkdown>{chatResponse}</ReactMarkdown>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-slate-400 mt-20 animate-in fade-in zoom-in duration-700 delay-300">
                  <div className="w-24 h-24 bg-slate-200 dark:bg-slate-800 rounded-full flex items-center justify-center mb-6 shadow-inner">
                    <Activity size={48} className="text-slate-400 dark:text-slate-600" />
                  </div>
                  <h2 className="text-3xl font-black text-slate-800 dark:text-slate-200 mb-3 tracking-tight">Select a Patient</h2>
                  <p className="text-slate-500 dark:text-slate-400 text-center max-w-md font-medium">
                    Choose a patient from the sidebar or upload a new medical report to unlock intelligent insights.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Doctor Summary Modal */}
        {isSummaryModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 dark:bg-black/60 backdrop-blur-md p-4 animate-in fade-in duration-300">
            <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col border border-slate-200 dark:border-slate-800 transform animate-in zoom-in-95 duration-300">
              <div className="flex items-center justify-between p-7 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50 dark:bg-slate-950/50 rounded-t-3xl">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-blue-100 dark:bg-blue-900/40 rounded-xl">
                    <FileText className="text-blue-600 dark:text-blue-400" size={28} />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                      OPD Doctor Summary
                    </h2>
                    <p className="text-sm text-slate-500 font-medium">Patient: {selectedPatient}</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsSummaryModalOpen(false)}
                  className="p-3 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-full transition-all focus:outline-none"
                >
                  <X size={24} className="text-slate-500 dark:text-slate-400" />
                </button>
              </div>
              <div className="p-8 overflow-y-auto custom-scrollbar text-[15px] leading-relaxed text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 prose prose-slate dark:prose-invert max-w-none">
                <ReactMarkdown>{opdSummary}</ReactMarkdown>
              </div>
              <div className="p-6 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50 dark:bg-slate-950/50 rounded-b-3xl flex justify-end gap-3">
                <button
                  onClick={() => setIsSummaryModalOpen(false)}
                  className="px-6 py-2.5 font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl transition-all"
                >
                  Close
                </button>
                <button
                  onClick={() => window.print()}
                  className="px-6 py-2.5 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-all shadow-md shadow-blue-500/20"
                >
                  Print Document
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

"use client";

import { useState, useEffect } from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Calendar, Activity, AlertCircle, FileText, Pill, Stethoscope, ChevronRight, Bot, Send, X, Moon, Sun, UserRound } from 'lucide-react';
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
        setTimelineData(Array.isArray(data) ? data : data.events || []);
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
      return;
    }
    setTimelineData([]);
    setDynamicTrends([]);
    setLatestExtraction(null);
    setExpandedId(null);
    fetchTimeline(selectedPatient);
  }, [selectedPatient]);


  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
      setUploadStatus(null);
      setPreviewText(null);
      setLatestExtraction(null);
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
      const res = await fetch("http://localhost:8000/risk-check", { method: "POST" });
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
        ? `http://localhost:8000/summary?patient_name=${selectedPatient}` 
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
      const rawDate = item.report_date;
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
    <main className="flex h-screen bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-sans overflow-hidden transition-colors duration-200">


      <aside className="w-64 bg-slate-900 dark:bg-slate-950 text-slate-300 flex flex-col border-r border-slate-800 shrink-0">
        <div className="p-6 border-b border-slate-800">
          <h2 className="font-bold text-lg text-white flex items-center gap-2">
            <Activity className="text-teal-400" />
            MediBrain
          </h2>
        </div>
        <div className="p-4 flex-1 overflow-y-auto">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3 px-2">Patients</h3>
          <ul className="space-y-1">
            {patientsList.map((patient) => {
              const isActive = patient === selectedPatient;
              return (
                <li key={patient}>
                  <button
                    onClick={() => setSelectedPatient(patient)}
                    className={`w-full text-left px-3 py-2 rounded-lg flex items-center gap-3 transition-colors ${isActive
                        ? 'bg-blue-600 text-white font-medium'
                        : 'hover:bg-slate-800 hover:text-white text-slate-300'
                      }`}
                  >
                    <UserRound size={16} className={isActive ? 'text-white' : 'text-slate-500'} />
                    {patient}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="p-4 border-t border-slate-800 text-xs text-slate-500">
          &copy; 2026 Medical Intelligence
        </div>
      </aside>


      <div className="flex-1 flex flex-col bg-slate-50 dark:bg-slate-900 overflow-y-auto">
        <div className="max-w-6xl w-full mx-auto p-8 flex flex-col gap-8">


          <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-800 pb-6">
            <div>
              <h1 className="text-4xl font-extrabold bg-gradient-to-r from-blue-600 to-teal-500 bg-clip-text text-transparent">
                Medical Second Brain
              </h1>
              <p className="text-slate-500 dark:text-slate-400 mt-1">Patient: {latestExtraction?.analysis?.name || selectedPatient || '—'}</p>
            </div>
            <div className="flex items-center gap-3">
              <div className={`px-3 py-1 rounded-full text-xs font-medium ${status?.includes("Active") ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-red-100 text-red-700"}`}>
                {status || "Connecting..."}
              </div>
              <button
                onClick={generateSummary}
                disabled={summaryLoading}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg px-4 py-2 shadow-sm transition-colors disabled:bg-slate-400 disabled:cursor-not-allowed"
              >
                {summaryLoading ? <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> : <Bot size={18} />}
                Generate Doctor Summary
              </button>
              <button
                onClick={runRiskCheck}
                className="flex items-center gap-2 bg-rose-500 hover:bg-rose-600 text-white font-medium rounded-lg px-4 py-2 shadow-sm transition-colors"
              >
                <Activity size={16} />
                Run Oncology Risk Check
              </button>
              {mounted && (
                <button
                  onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                  className="p-2 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors ml-2 shadow-sm border border-slate-300 dark:border-slate-700"
                  aria-label="Toggle Dark Mode"
                >
                  {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
                </button>
              )}
            </div>
          </div>

          {riskCheckResult && (
            <div className="p-4 bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 rounded-xl flex items-start gap-4 animate-in fade-in slide-in-from-top-4 duration-500">
              <AlertCircle className="text-rose-600 shrink-0 mt-1" />
              <div>
                <h3 className="font-semibold text-rose-900 dark:text-rose-100">Oncology Risk Assessment</h3>
                <p className="text-rose-700 dark:text-rose-300 mt-1">{riskCheckResult.message}</p>
                <p className="text-xs text-rose-500 mt-2">Model: {riskCheckResult.model_version} • Risk Level: {riskCheckResult.risk_level}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">


            <div className="lg:col-span-1 flex flex-col gap-6">


              <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 p-6 hover:shadow-md transition-shadow duration-200">
                <h2 className="text-lg font-semibold mb-4 flex items-center gap-2 text-slate-900 dark:text-gray-100">
                  <FileText size={20} className="text-blue-500" />
                  Upload New Report
                </h2>
                <div className="flex flex-col gap-4">
                  <input
                    type="file"
                    onChange={handleFileChange}
                    className="block w-full text-sm text-slate-500 dark:text-slate-400
                    file:mr-4 file:py-2.5 file:px-4
                    file:rounded-full file:border-0
                    file:text-sm file:font-semibold
                    file:bg-blue-50 file:text-blue-700
                    hover:file:bg-blue-100
                    dark:file:bg-blue-900/30 dark:file:text-blue-300
                    transition-all"
                  />
                  <button
                    onClick={uploadFile}
                    disabled={!selectedFile || uploading}
                    className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg px-4 py-2 shadow-sm transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                  >
                    {uploading && (
                      <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                    )}
                    {uploading ? "Extracting Medical Entities..." : "Upload & Analyze"}
                  </button>
                  {uploadStatus && (
                    <p className={`text-sm text-center ${uploadStatus.includes("Failed") ? "text-red-500" : "text-green-500"}`}>
                      {uploadStatus}
                    </p>
                  )}
                </div>
              </div>


              {latestExtraction && (() => {
                const displayVitals = latestExtraction?.analysis?.events?.[0]?.vitals
                  || latestExtraction?.analysis?.vitals
                  || latestExtraction?.events?.[0]?.vitals
                  || [];
                return (
                  <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 p-6 hover:shadow-md transition-shadow duration-200 animate-in zoom-in-95 overflow-hidden">
                    <h3 className="text-md font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-4">Latest Extraction</h3>
                    <div className="space-y-3">
                      {displayVitals.length > 0 ? displayVitals.map((vital: any, i: number) => (
                        <div key={i} className="flex justify-between items-center p-3 bg-slate-900 rounded-lg shadow-inner">
                          <span className="text-slate-200 font-medium">{vital.name}</span>
                          <div className="text-right">
                            <div className="text-slate-100 font-bold">{vital.value} <span className="text-xs text-slate-400 font-normal">{vital.unit}</span></div>
                            <div className={`text-[10px] uppercase font-bold tracking-wider mt-0.5 ${vital.status === 'High' ? 'text-red-400' : vital.status === 'Low' ? 'text-blue-400' : 'text-green-400'}`}>{vital.status}</div>
                          </div>
                        </div>
                      )) : <p className="text-sm text-slate-400 italic">No vitals extracted.</p>}
                    </div>
                  </div>
                );
              })()}
            </div>


            <div className="lg:col-span-2 flex flex-col gap-6">

              {selectedPatient ? (
                <>
                  {dynamicTrends.length > 0 ? (
                    <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 p-6 hover:shadow-md transition-shadow duration-200">
                      <h2 className="text-lg font-semibold mb-6 flex items-center gap-2 text-slate-900 dark:text-gray-100">
                        <Activity size={20} className="text-teal-500" />
                        Crucial Health Trends
                      </h2>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {dynamicTrends.map((trend, i) => (
                          <div key={i} className="flex flex-col">
                            <h3 className="text-sm font-medium mb-2 text-slate-600 dark:text-slate-300 text-center">{trend.name} ({trend.unit})</h3>
                            <div className="h-[200px] w-full">
                              <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={trend.data}>
                                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                                  <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: '#9ca3af', fontSize: 12 }} dy={10} />
                                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#9ca3af', fontSize: 12 }} />
                                  <Tooltip
                                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                                    cursor={{ stroke: '#ddd', strokeWidth: 1 }}
                                  />
                                  <Line
                                    type="monotone"
                                    dataKey="value"
                                    stroke="#8b5cf6"
                                    strokeWidth={3}
                                    dot={{ fill: '#8b5cf6', strokeWidth: 2, r: 4, stroke: '#fff' }}
                                    activeDot={{ r: 6 }}
                                  />
                                </LineChart>
                              </ResponsiveContainer>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="p-8 text-center text-slate-400 bg-slate-800/50 rounded-xl border border-slate-700">
                      No health trends available yet. Upload a lab report to track metrics.
                    </div>
                  )}

                  <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 p-6 hover:shadow-md transition-shadow duration-200 min-h-[400px]">
                    <h2 className="text-lg font-semibold mb-6 flex items-center gap-2 text-slate-900 dark:text-gray-100">
                      <Activity size={20} className="text-blue-500" />
                      Health Timeline
                    </h2>
                    {timelineData.length > 0 ? (
                      <div className="relative pl-8 space-y-8 before:absolute before:inset-0 before:ml-3.5 before:h-full before:w-0.5 before:-translate-x-1/2 before:bg-gradient-to-b before:from-slate-200 before:via-slate-200 before:to-transparent dark:before:from-slate-700 dark:before:via-slate-800">
                        {timelineData.map((item) => {
                          const date = item.analysis?.date || item.report_date;
                          const summary = item.analysis?.clinical_summary;
                          const conditions: string[] = item.analysis?.conditions || [];
                          return (
                            <div key={item.id} className="relative group">
                              <div className="absolute left-0 -ml-[33px] flex h-6 w-6 items-center justify-center rounded-full border-2 border-white dark:border-slate-800 bg-blue-500 shadow-md group-hover:scale-110 transition-transform"></div>
                              <div
                                className="flex flex-col gap-2 p-4 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-700 hover:border-blue-200 dark:hover:border-blue-800 transition-colors cursor-pointer"
                                onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}
                              >
                                <div className="flex justify-between items-start">
                                  <div>
                                    <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wide">{date}</span>
                                    <h3 className="font-semibold text-slate-900 dark:text-slate-100 mt-1">Medical Report Analysis</h3>
                                  </div>
                                  <ChevronRight size={16} className={`text-slate-400 mt-1 transition-transform duration-200 ${expandedId === item.id ? 'rotate-90' : ''}`} />
                                </div>
                                {conditions.length > 0 && (
                                  <div className="flex flex-wrap gap-2 mt-1">
                                    {conditions.map((c, i) => (
                                      <span key={i} className="px-3 py-1 bg-slate-900 dark:bg-slate-950 text-red-400 rounded-full text-xs font-medium border border-red-900/30 shadow-sm">{c}</span>
                                    ))}
                                  </div>
                                )}
                                {expandedId === item.id && summary && (
                                  <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700 animate-in slide-in-from-top-2 fade-in duration-200">
                                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{summary}</p>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="p-8 text-center text-slate-400 bg-slate-800/50 rounded-xl border border-slate-700">
                        No medical history found. Upload a report to start this patient&apos;s timeline.
                      </div>
                    )}
                  </div>

                  <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 p-6 hover:shadow-md transition-shadow duration-200">
                    <h2 className="text-lg font-semibold mb-4 flex items-center gap-2 text-slate-900 dark:text-gray-100">
                      <Bot size={20} className="text-blue-500" />
                      Medical Chat Assistant
                    </h2>
                    <div className="flex gap-3 mb-4">
                      <input
                        type="text"
                        value={chatQuery}
                        onChange={(e) => setChatQuery(e.target.value)}
                        placeholder="Ask a question about the patient's history..."
                        className="flex-1 px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-slate-100"
                        onKeyDown={(e) => e.key === 'Enter' && submitChat()}
                      />
                      <button
                        onClick={submitChat}
                        disabled={chatLoading || !chatQuery.trim()}
                        className="bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg px-4 py-2 shadow-sm transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center gap-2"
                      >
                        {chatLoading ? <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> : <Send size={16} />}
                      </button>
                    </div>
                    {chatResponse && (
                      <div className="p-4 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-900 dark:text-indigo-100 rounded-lg text-sm leading-relaxed border border-indigo-100 dark:border-indigo-800 animate-in fade-in duration-300 [&>p]:mb-2 [&>ul]:list-disc [&>ul]:pl-5 [&>ol]:list-decimal [&>ol]:pl-5 [&_strong]:font-bold">
                        <ReactMarkdown>{chatResponse}</ReactMarkdown>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-slate-400 mt-20">
                  <p className="text-xl font-semibold mb-2">Welcome to Medical Second Brain</p>
                  <p>Select a patient from the sidebar or upload a new report to begin.</p>
                </div>
              )}

            </div>

          </div>
        </div>


        {isSummaryModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl w-full max-w-2xl max-h-[80vh] flex flex-col border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between p-6 border-b border-slate-100 dark:border-slate-800">
                <h2 className="text-xl font-bold flex items-center gap-2 text-slate-900 dark:text-slate-100">
                  <FileText className="text-blue-600" />
                  OPD Doctor Summary
                </h2>
                <button
                  onClick={() => setIsSummaryModalOpen(false)}
                  className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors"
                >
                  <X size={20} className="text-slate-500 dark:text-slate-400" />
                </button>
              </div>
              <div className="p-6 overflow-y-auto text-sm leading-relaxed text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-950/50 m-6 rounded-lg border border-slate-100 dark:border-slate-800 [&>p]:mb-2 [&>ul]:list-disc [&>ul]:pl-5 [&>ol]:list-decimal [&>ol]:pl-5 [&_strong]:font-bold">
                <ReactMarkdown>{opdSummary}</ReactMarkdown>
              </div>
              <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                <button
                  onClick={() => window.print()}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Print Summary
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
